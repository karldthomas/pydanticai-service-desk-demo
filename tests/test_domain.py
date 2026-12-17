"""Focused checks for Pydantic contracts, SQLModel behavior, and agent helpers."""

from sqlmodel import SQLModel, Session, create_engine, select
from app.models import Employee, Ticket, KnowledgeArticle
from app.repositories import TicketRepository, search_articles, get_articles_by_titles
from app.schemas import InvocationRequest, SupportResponse
from app.integrations.memory import redact, _keys
from app.integrations import memory
from app.approvals import create_approval, decide_approval, consume_approval
from app.agents.tools import _tool_results, create_ticket, prepare_create_ticket
from app.agents.dependencies import AgentDependencies
from types import SimpleNamespace
from pydantic_ai.tools import ToolDefinition
from datetime import datetime, timedelta, timezone
import json
import pytest


def test_knowledge_search_matches_individual_terms_in_content_and_returns_requested_order():
    """Article search matches stored fields; title-key lookup preserves requested order."""
    engine = create_engine('sqlite://')
    SQLModel.metadata.create_all(engine)
    with Session(engine) as session:
        session.add_all([
            KnowledgeArticle(title='VPN gateway', category='network', content='Error 809 troubleshooting steps', keywords='remote access'),
            KnowledgeArticle(title='Email security', category='security', content='Report phishing', keywords='mail'),
        ])
        session.commit()
        assert [a.title for a in search_articles(session, 'VPN error 809')]== ['VPN gateway']
        assert [a.title for a in get_articles_by_titles(session, ['Email security','VPN gateway'])] == ['Email security','VPN gateway']


def test_s3_vectors_query_uses_bedrock_embedding_and_returns_ranked_keys(monkeypatch):
    """The vector adapter embeds the query and returns keys in service ranking order."""
    from app import vector_search

    class Body:
        def read(self): return json.dumps({'embedding': [0.25, 0.75]}).encode()
    class Bedrock:
        def invoke_model(self, **kwargs):
            assert kwargs['modelId'] == 'amazon.titan-embed-text-v2:0'
            assert json.loads(kwargs['body'])['inputText'] == 'Laptop battery help'
            return {'body': Body()}
    class Vectors:
        def query_vectors(self, **kwargs):
            assert kwargs['vectorBucketName'] == 'demo-vectors'
            assert kwargs['indexName'] == 'support-articles'
            assert kwargs['queryVector'] == {'float32': [0.25, 0.75]}
            assert kwargs['topK'] == 5
            return {'vectors': [{'key': 'Laptop battery drains quickly', 'distance': 0.08}]}

    monkeypatch.setenv('VECTOR_BUCKET_NAME', 'demo-vectors')
    monkeypatch.setenv('VECTOR_INDEX_NAME', 'support-articles')
    monkeypatch.setattr(vector_search, '_clients', lambda: (Bedrock(), Vectors()))
    assert vector_search.query_article_titles('Laptop battery help') == [
        {'title': 'Laptop battery drains quickly', 'distance': 0.08}]


def test_ticket_creation_is_idempotent_for_employee_request():
    """A duplicate request returns the original ticket instead of inserting another."""
    engine = create_engine('sqlite://')
    SQLModel.metadata.create_all(engine)
    with Session(engine) as session:
        employee = Employee(name='Alex', email='alex@example.test', department='IT')
        session.add(employee)
        session.commit()
        session.refresh(employee)
        repository = TicketRepository(session)
        first = repository.create(Ticket(employee_id=employee.id, request_id='req-1',
            title='VPN', description='Error 809', category='network', priority='high'))
        second = repository.create(Ticket(employee_id=employee.id, request_id='req-1',
            title='Retry', description='duplicate', category='network', priority='high'))
        assert first.id == second.id
        assert len(session.exec(select(Ticket)).all()) == 1


def test_request_requires_explicit_ticket_authorization_by_default():
    """Pydantic applies the safe false default when the trusted flag is omitted."""
    request = InvocationRequest(employee_id=3, request_id='r-1', prompt='VPN is down')
    assert request.ticket_creation_authorized is False


def test_unconfirmed_ticket_tool_returns_refusal_without_creating_ticket():
    """The PydanticAI prepare hook hides writes and the tool refuses an unauthorized call."""
    deps = AgentDependencies(employee_id=3, request_id='r-2',
        ticket_creation_authorized=False, conversation_id='conversation-1',
        session_factory=lambda: pytest.fail('unauthorized request must not access the database'))
    result = create_ticket(SimpleNamespace(deps=deps), 'VPN issue', 'Error 809', 'network', 'high')
    assert result['created'] is False
    assert result['status'] == 'not_authorized'
    assert prepare_create_ticket(SimpleNamespace(deps=deps), ToolDefinition(name='create_ticket')) is None


def test_confirmed_ticket_tool_is_available_to_agent():
    """The PydanticAI prepare hook exposes ticket creation for a confirmed run."""
    deps = AgentDependencies(employee_id=3, request_id='r-3',
        ticket_creation_authorized=True, conversation_id='conversation-1', session_factory=lambda: None)
    definition = ToolDefinition(name='create_ticket')
    assert prepare_create_ticket(SimpleNamespace(deps=deps), definition) is definition


def test_response_contract_accepts_supported_priority_and_category():
    """Supported Literal values construct a valid Pydantic output model."""
    response = SupportResponse(summary='Checking VPN connectivity', category='network',
        priority='high', troubleshooting_steps=['Check gateway'], requires_escalation=False)
    assert response.ticket_id is None


def test_empty_read_tool_result_retains_a_bedrock_content_item():
    """Empty lists stay wrapped in an object shape accepted by Bedrock tool results."""
    assert _tool_results('tickets', []) == {'tickets': []}
    assert _tool_results('articles', []) == {'articles': []}


def test_saved_memory_turn_includes_required_utc_event_timestamp(monkeypatch):
    """AgentCore Memory receives UTC timestamps and redacted user text."""
    captured = {}

    class Client:
        def create_event(self, **kwargs):
            captured.update(kwargs)

    monkeypatch.setenv('MEMORY_ID', 'memory-id')
    monkeypatch.setattr(memory, '_client', lambda: Client())
    memory.save_turn(7, 'conversation-1', 'email alex@example.test', 'Help is available')
    assert captured['eventTimestamp'].tzinfo is not None
    assert captured['payload'][0]['conversational']['content']['text'] == 'email [redacted-email]'


def test_memory_redacts_sensitive_strings_and_scopes_sessions():
    """Memory uses separate actor IDs while deriving stable conversation sessions."""
    assert redact('email alex@example.test password=secret123') == 'email [redacted-email] password=[redacted]'
    actor_a, session_a = _keys(1, 'conversation')
    actor_b, session_b = _keys(2, 'conversation')
    assert actor_a != actor_b
    assert session_a == session_b


def test_approval_requires_authorized_reviewer_and_is_single_use():
    """Approval state requires reviewer authority and can be consumed only once."""
    engine = create_engine('sqlite://')
    SQLModel.metadata.create_all(engine)
    now = datetime.now(timezone.utc)
    with Session(engine) as session:
        employee = Employee(name='Alex', email='alex@example.test', department='IT')
        session.add(employee); session.commit(); session.refresh(employee)
        approval = create_approval(session, employee.id, 'tool-call-1',
            'simulated_account_restriction', {'reason':'synthetic test'}, now=now)
        with pytest.raises(PermissionError):
            decide_approval(session, approval.id, 9, False, True, now=now)
        decide_approval(session, approval.id, 9, True, True, now=now)
        assert consume_approval(session, employee.id, 'tool-call-1', now=now) == {'reason':'synthetic test'}
        with pytest.raises(ValueError):
            consume_approval(session, employee.id, 'tool-call-1', now=now)


def test_expired_approval_cannot_be_approved():
    """An expired approval transitions to expired instead of being approved."""
    engine = create_engine('sqlite://')
    SQLModel.metadata.create_all(engine)
    now = datetime.now(timezone.utc)
    with Session(engine) as session:
        employee = Employee(name='Alex', email='alex@example.test', department='IT')
        session.add(employee); session.commit(); session.refresh(employee)
        approval = create_approval(session, employee.id, 'tool-call-expired',
            'simulated_account_restriction', {'reason':'synthetic'},
            ttl=timedelta(seconds=1), now=now)
        with pytest.raises(TimeoutError):
            decide_approval(session, approval.id, 9, True, True, now=now+timedelta(seconds=2))
        assert session.get(type(approval), approval.id).status == 'expired'
