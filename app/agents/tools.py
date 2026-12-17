"""PydanticAI tools: ordinary typed Python functions the model may request.

The ``@support_agent.tool`` decorator registers a function with the Agent. Its
name, docstring, and parameter types become the tool description/schema sent to
Bedrock. The model can request a call, but the Python function—not the model—runs
the actual database or gateway operation. ``RunContext`` carries our per-run deps.
"""

import os
from pydantic_ai import RunContext
from pydantic_ai.tools import ToolDefinition
from sqlmodel import select
from app.agents.dependencies import AgentDependencies
from app.agents.support_agent import support_agent
from app.models import KnowledgeArticle, Ticket
from app.repositories import TicketRepository, get_articles_by_titles, search_articles
from app.vector_search import query_article_titles
from app.schemas import Category, Priority
from app.integrations.gateway import get_vpn_status

def _tool_results(key: str, values: list[dict]) -> dict[str, list[dict]]:
    """Keep empty query results inside a non-empty Bedrock tool payload."""
    return {key: values}

def _record(ctx: RunContext[AgentDependencies], tool: str, label: str,
            inputs: dict, result: dict) -> None:
    """Save a UI-safe trace; RunContext is PydanticAI's access to this run's dependencies."""
    ctx.deps.tool_activity.append({'tool': tool, 'label': label, 'input': inputs, 'result': result})

def prepare_create_ticket(ctx: RunContext[AgentDependencies], tool_def: ToolDefinition) -> ToolDefinition | None:
    """PydanticAI calls this hook before each run to include or hide this tool."""
    return tool_def if ctx.deps.ticket_creation_authorized else None

@support_agent.tool
def search_knowledge(ctx: RunContext[AgentDependencies], keyword: str) -> dict[str, list[dict]]:
    """Register a typed model-callable tool that retrieves articles for the agent."""
    with ctx.deps.session_factory() as session:
        if os.getenv('VECTOR_BUCKET_NAME') and os.getenv('VECTOR_INDEX_NAME'):
            matches = query_article_titles(keyword)
            rows = get_articles_by_titles(session, [item['title'] for item in matches])
            distances = {item['title']: item['distance'] for item in matches}
        else:
            rows = search_articles(session, keyword)
            distances = {}
        values = [row.model_dump(mode='json') for row in rows]
        _record(ctx, 'search_knowledge', 'Searched knowledge articles', {'keyword': keyword},
                {'count': len(values), 'articles': [{'id': row.get('id'), 'title': row.get('title'),
                    'category': row.get('category'), 'distance': distances.get(row.get('title'))}
                    for row in values]})
        return _tool_results('articles', values)

@support_agent.tool
def get_open_tickets(ctx: RunContext[AgentDependencies]) -> dict[str, list[dict]]:
    """Register a tool scoped to the employee ID in trusted run dependencies."""
    with ctx.deps.session_factory() as session:
        rows = TicketRepository(session).get_open(ctx.deps.employee_id)
        values = [row.model_dump(mode='json') for row in rows]
        _record(ctx, 'get_open_tickets', 'Checked your open tickets', {},
                {'count': len(values), 'tickets': [{'id': row.get('id'), 'title': row.get('title'),
                    'status': row.get('status'), 'priority': row.get('priority')} for row in values]})
        return _tool_results('tickets', values)

@support_agent.tool(prepare=prepare_create_ticket)
def create_ticket(ctx: RunContext[AgentDependencies], title: str, description: str,
                  category: Category, priority: Priority) -> dict:
    """Expose a typed write tool only when PydanticAI's prepare hook allows it."""
    if not ctx.deps.ticket_creation_authorized:
        result = {'created': False, 'status': 'not_authorized',
            'message': 'Ticket creation requires explicit employee confirmation. Continue troubleshooting without creating a ticket.'}
        _record(ctx, 'create_ticket', 'Attempted to create a ticket', {'title': title, 'category': category,
            'priority': priority}, result)
        return result
    with ctx.deps.session_factory() as session:
        ticket = Ticket(employee_id=ctx.deps.employee_id, request_id=ctx.deps.request_id,
            title=title, description=description, category=category, priority=priority)
        saved = TicketRepository(session).create(ticket)
        result = {'ticket_id': saved.id, 'status': saved.status}
        _record(ctx, 'create_ticket', 'Created a support ticket', {'title': title, 'category': category,
            'priority': priority}, result)
        return result

@support_agent.tool
async def check_vpn_service(ctx: RunContext[AgentDependencies]) -> dict:
    """Register an async tool that reads synthetic VPN status through AgentCore Gateway."""
    result = await get_vpn_status()
    _record(ctx, 'check_vpn_service', 'Checked corporate VPN service', {}, result)
    return result
