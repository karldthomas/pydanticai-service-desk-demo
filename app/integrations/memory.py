"""Actor-scoped AgentCore Memory adapter with redacted conversational text."""
import hashlib
import os
import re
import boto3
from datetime import datetime, timezone

_EMAIL = re.compile(r'\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b')
_SECRET = re.compile(r'(?i)\b(password|token|secret|api[_ -]?key)\s*[:=]\s*\S+')

def redact(text: str) -> str:
    """Remove common identifiers and credentials before storing conversational memory."""
    text = _EMAIL.sub('[redacted-email]', text)
    return _SECRET.sub(lambda match: f'{match.group(1)}=[redacted]', text)

def _client():
    """Create the AWS SDK client used for AgentCore Memory calls."""
    return boto3.client('bedrock-agentcore', region_name=os.environ.get('AWS_REGION','us-east-1'))

def _keys(employee_id: int, conversation_id: str):
    """Scope a memory stream to one employee and derive a non-readable session key."""
    actor_id = f'employee-{employee_id}'
    session_id = hashlib.sha256(conversation_id.encode()).hexdigest()
    return actor_id, session_id

def load_context(employee_id: int, conversation_id: str) -> str:
    """Read recent turns and present them as plain context for the next agent run."""
    memory_id = os.environ.get('MEMORY_ID')
    if not memory_id: return ''
    actor_id, session_id = _keys(employee_id, conversation_id)
    client = _client()
    response = client.list_events(memoryId=memory_id, actorId=actor_id,
        sessionId=session_id, maxResults=20)
    events = response.get('events', [])
    while response.get('nextToken') and len(events) < 100:
        response = client.list_events(memoryId=memory_id, actorId=actor_id,
            sessionId=session_id, maxResults=20, nextToken=response['nextToken'])
        events.extend(response.get('events', []))
    events.sort(key=lambda event: str(event.get('eventTimestamp', event.get('eventTime', ''))))
    messages = []
    for event in events:
        for item in event.get('payload', []):
            conversational = item.get('conversational', {})
            text = conversational.get('content', {}).get('text')
            role = conversational.get('role', 'UNKNOWN')
            if text: messages.append((role, text))
    return '\n'.join(f'{role}: {text}' for role,text in messages[-20:])

def save_turn(employee_id: int, conversation_id: str, user_text: str, assistant_text: str):
    """Persist a redacted user/assistant pair so later requests can use conversation context."""
    memory_id = os.environ.get('MEMORY_ID')
    if not memory_id: return
    actor_id, session_id = _keys(employee_id, conversation_id)
    _client().create_event(memoryId=memory_id, actorId=actor_id, sessionId=session_id,
        eventTimestamp=datetime.now(timezone.utc),
        payload=[
            {'conversational': {'content': {'text': redact(user_text)}, 'role': 'USER'}},
            {'conversational': {'content': {'text': redact(assistant_text)}, 'role': 'ASSISTANT'}}
        ])
