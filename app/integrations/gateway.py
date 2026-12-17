"""SigV4-authenticated Streamable HTTP client for the AgentCore Gateway."""
import os
import boto3
import httpx
from botocore.auth import SigV4Auth
from botocore.awsrequest import AWSRequest
from mcp import ClientSession
from mcp.client.streamable_http import streamablehttp_client
import json

class AgentCoreGatewayAuth(httpx.Auth):
    """httpx auth adapter that signs each Gateway HTTP request with AWS SigV4."""
    requires_request_body = True

    def __init__(self, region: str):
        self.region = region
        self.session = boto3.Session()

    def auth_flow(self, request: httpx.Request):
        """Add the AWS signature header that allows this runtime role to call Gateway."""
        credentials = self.session.get_credentials().get_frozen_credentials()
        aws_request = AWSRequest(method=request.method, url=str(request.url),
            data=request.content, headers=dict(request.headers))
        SigV4Auth(credentials, 'bedrock-agentcore', self.region).add_auth(aws_request)
        request.headers.update(dict(aws_request.headers.items()))
        yield request

async def get_vpn_status() -> dict:
    """Use the MCP client to call the Gateway tool and normalize its result for the agent."""
    url = os.environ.get('GATEWAY_URL')
    if not url:
        return {'service':'corporate-vpn','status':'unavailable','source':'gateway-not-configured'}
    region = os.environ.get('AWS_REGION','us-east-1')
    try:
        async with streamablehttp_client(url=url, auth=AgentCoreGatewayAuth(region),
                timeout=30.0, sse_read_timeout=30.0) as (read_stream, write_stream, _):
            async with ClientSession(read_stream, write_stream) as session:
                await session.initialize()
                result = await session.call_tool('vpn-status-target___get_vpn_status', {})
        if getattr(result,'isError',False):
            return {'service':'corporate-vpn','status':'unknown','source':'gateway-error'}
        for item in getattr(result,'content',[]):
            raw = getattr(item,'text',None)
            if raw:
                parsed = json.loads(raw)
                if isinstance(parsed,dict) and parsed.get('status') in {'healthy','degraded','unknown'}:
                    return parsed
        return {'service':'corporate-vpn','status':'unknown','source':'gateway-invalid-response'}
    except Exception:
        # Keep the failure category only; gateway errors may contain sensitive request data.
        return {'service':'corporate-vpn','status':'unknown','source':'gateway-unavailable'}
