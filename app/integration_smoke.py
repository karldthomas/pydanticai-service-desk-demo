"""AWS-hosted integration smoke test; run only from the VPC Fargate task."""
import json
import os
import uuid
import boto3
from sqlmodel import select
from app.db import session_factory
from app.models import Employee, KnowledgeArticle, Ticket


def main():
    """Check the deployed database and invoke the agent's read-only article flow."""
    data_api = boto3.client('rds-data')
    response = data_api.execute_statement(resourceArn=os.environ['DB_CLUSTER_ARN'],
        secretArn=os.environ['DB_SECRET_ARN'], database=os.environ.get('DB_NAME', 'servicedesk'),
        sql='SELECT current_database() AS database_name')
    assert response['records'][0][0]['stringValue'] == os.environ.get('DB_NAME', 'servicedesk')
    with session_factory() as session:
        employee = session.exec(select(Employee).where(
            Employee.email == 'alex.employee@example.test')).first()
        article = session.exec(select(KnowledgeArticle).where(
            KnowledgeArticle.title == 'Corporate VPN error 809')).first()
        if employee is None or article is None:
            raise RuntimeError('Expected migration fixtures were not found')
        before = len(session.exec(select(Ticket).where(Ticket.employee_id == employee.id)).all())
        employee_id = employee.id
    client = boto3.client('bedrock-agentcore', region_name=os.environ['AWS_REGION'])
    response = client.invoke_agent_runtime(
        agentRuntimeArn=os.environ['BEDROCK_AGENT_RUNTIME_ARN'],
        runtimeSessionId='s' + uuid.uuid4().hex,
        contentType='application/json', accept='application/json',
        payload=json.dumps({'employee_id': employee_id,
            'request_id': 'smoke-' + uuid.uuid4().hex,
            'prompt': 'I have VPN error 809. Search the knowledge article and explain safe troubleshooting. Do not create a ticket.',
            'ticket_creation_authorized': False}).encode())
    body = response['response'].read()
    result = json.loads(body)
    if response.get('statusCode', 500) >= 300:
        raise RuntimeError(f"Runtime returned status {response.get('statusCode')}")
    if not result.get('summary') or result.get('ticket_id') is not None:
        raise RuntimeError('Runtime response did not satisfy the read-only support contract')
    traces = result.get('tool_activity', [])
    article_search = next((item for item in traces if item.get('tool') == 'search_knowledge'), None)
    if article_search is None or article_search.get('result', {}).get('count', 0) < 1:
        raise RuntimeError('Semantic knowledge search did not return any seeded articles')
    with session_factory() as session:
        after = len(session.exec(select(Ticket).where(Ticket.employee_id == employee_id)).all())
    if before != after:
        raise RuntimeError('Read-only smoke invocation changed ticket state')
    print(json.dumps({'status': 'passed', 'runtime_status': response.get('statusCode'),
        'category': result.get('category'), 'semantic_article_count': article_search['result']['count'],
        'data_api': 'passed', 'ticket_count_unchanged': True}))

if __name__ == '__main__': main()
