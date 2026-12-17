"""Authenticated HTTP bridge from API Gateway to the AgentCore runtime.

FastAPI maps decorators to endpoints, binds URL/query/body values to function
arguments, and turns returned Python data into HTTP JSON. Pydantic ``BaseModel``
classes below define and validate the browser's JSON contract. Cognito token
verification happens in API Gateway before these route functions run.
"""
from __future__ import annotations

import hashlib
import json
import os
import uuid
from datetime import datetime, timezone
from typing import Literal

import boto3
from fastapi import FastAPI, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field
from sqlmodel import select
from starlette.concurrency import run_in_threadpool
from starlette.middleware.cors import CORSMiddleware

from app.db import session_factory
from app.integrations.gateway import get_vpn_status
from app.models import Conversation, ConversationMessage, KnowledgeArticle, NotificationPreference, Ticket
from app.prompts import support_prompt_settings

# Each decorator registers an HTTP method and path. FastAPI also uses the
# function signature: ``Request`` is request context, defaults become optional
# query parameters, and a Pydantic model parameter is parsed from JSON body data.
app = FastAPI(title="Service Desk API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.environ.get("CORS_ORIGIN", "*")],
    allow_methods=["GET", "POST", "PUT"],
    allow_headers=["Authorization", "Content-Type"],
)

TEAM_BY_CATEGORY = {
    "network": "Network Services", "hardware": "Workplace Hardware",
    "software": "Desktop Applications", "security": "Security Operations",
    "access": "Identity & Access", "other": "Service Desk",
}


def employee_claim(request: Request) -> int:
    """Read the employee ID from API Gateway's already-verified Cognito claims."""
    event = request.scope.get("aws.event", {})
    claims = (event.get("requestContext", {}).get("authorizer", {}) or {}).get("claims", {})
    employee_id = claims.get("custom:employee_id")
    if not employee_id or not str(employee_id).isdigit() or int(employee_id) <= 0:
        raise HTTPException(status_code=403, detail="Cognito identity has no employee binding")
    return int(employee_id)


def ticket_json(ticket: Ticket) -> dict:
    """Convert a database model into the JSON shape expected by the web app."""
    return {
        "id": ticket.id, "title": ticket.title, "description": ticket.description,
        "status": ticket.status, "category": ticket.category, "priority": ticket.priority,
        "createdAt": ticket.created_at.isoformat(), "updatedAt": ticket.updated_at.isoformat(),
        "assignedTeam": TEAM_BY_CATEGORY.get(ticket.category, "Service Desk"),
    }


def article_json(article: KnowledgeArticle) -> dict:
    """Format a SQLModel article row for the knowledge page UI."""
    paragraphs = [part.strip() for part in article.content.splitlines() if part.strip()]
    if not paragraphs:
        paragraphs = [article.content]
    words = len(article.content.split())
    return {
        "id": str(article.id), "title": article.title, "category": article.category,
        "excerpt": article.content[:220].strip(), "updatedAt": datetime.now(timezone.utc).isoformat(),
        "readMinutes": max(1, (words + 199) // 200),
        "body": [{"heading": "Troubleshooting guide", "paragraphs": paragraphs}],
    }


def _runtime_session_id(sub: str, conversation_id: str) -> str:
    """Make a stable AgentCore session ID without exposing the Cognito subject."""
    return "s" + hashlib.sha256(f"{sub}:{conversation_id}".encode("utf-8")).hexdigest()


def _invoke_runtime(employee_id: int, sub: str, request_id: str, prompt: str,
                    ticket_authorized: bool, conversation_id: str) -> dict:
    """Forward trusted identity and request data to the private agent runtime."""
    runtime_arn = os.environ.get("BEDROCK_AGENT_RUNTIME_ARN")
    if not runtime_arn:
        raise HTTPException(status_code=503, detail="Support runtime is unavailable")
    response = boto3.client("bedrock-agentcore", region_name=os.environ["AWS_REGION"]).invoke_agent_runtime(
        agentRuntimeArn=runtime_arn,
        runtimeSessionId=_runtime_session_id(sub, conversation_id),
        contentType="application/json", accept="application/json",
        payload=json.dumps({
            "employee_id": employee_id, "request_id": request_id, "prompt": prompt,
            "ticket_creation_authorized": ticket_authorized, "conversation_id": conversation_id,
        }).encode("utf-8"),
    )
    result = json.loads(response["response"].read())
    if response.get("statusCode", 500) >= 400:
        raise HTTPException(status_code=502, detail="Support runtime request failed")
    return result


def _conversation_json(session, conversation: Conversation) -> dict:
    """Join stored user/assistant rows into the conversation object used by the UI."""
    rows = session.exec(select(ConversationMessage).where(
        ConversationMessage.employee_id == conversation.employee_id,
        ConversationMessage.conversation_id == conversation.conversation_id
    ).order_by(ConversationMessage.created_at, ConversationMessage.id)).all()
    messages = []
    user_text_by_request = {row.request_id: row.content for row in rows if row.role == "user"}
    for row in rows:
        if row.role == "user":
            messages.append({"id": row.request_id + "-user", "role": "user",
                "content": row.content, "createdAt": row.created_at.isoformat()})
            continue
        try:
            stored = json.loads(row.response_json or "{}")
        except json.JSONDecodeError:
            stored = {}
        response = stored.get("response", stored)
        if not response:
            continue
        ticket_id = response.get("ticket_id")
        emphasis = "prominent" if response.get("requires_escalation") else "optional"
        messages.append({
            "id": row.request_id + "-assistant", "role": "assistant",
            "createdAt": row.created_at.isoformat(), "response": response, "articleIds": [],
            "ticketOffer": {
                "state": stored.get("ticket_offer_state", "created" if ticket_id else "offered"), "emphasis": emphasis,
                "reason": "This request needs human follow-up." if response.get("requires_escalation")
                    else "Create a ticket if you need follow-up from the service desk.",
                "suggestedTitle": user_text_by_request.get(row.request_id, conversation.title)[:70],
                **({"createdTicketId": ticket_id} if ticket_id else {}),
            },
        })
    return {"id": conversation.conversation_id, "title": conversation.title,
        "createdAt": conversation.created_at.isoformat(), "updatedAt": conversation.updated_at.isoformat(),
        "messages": messages}


@app.get("/tickets")
def list_tickets(request: Request, query: str = "", status: str = "all", category: str = "all"):
    """FastAPI maps query-string filters to these typed function arguments."""
    employee_id = employee_claim(request)
    with session_factory() as session:
        rows = session.exec(select(Ticket).where(Ticket.employee_id == employee_id)).all()
    q = query.strip().lower()
    return [ticket_json(row) for row in rows
        if (status == "all" or row.status == status)
        and (category == "all" or row.category == category)
        and (not q or q in f"{row.id} {row.title} {row.description}".lower())]


@app.get("/tickets/summary")
def ticket_summary(request: Request):
    """Return counts for dashboard cards, limited to the signed-in employee."""
    employee_id = employee_claim(request)
    month_start = datetime.now(timezone.utc).replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    with session_factory() as session:
        rows = session.exec(select(Ticket).where(Ticket.employee_id == employee_id)).all()
    return {
        "open": sum(row.status in ("open", "in_progress") for row in rows),
        "awaitingResponse": sum(row.status == "awaiting_response" for row in rows),
        "resolvedThisMonth": sum(row.status == "resolved" and row.updated_at >= month_start for row in rows),
    }


@app.get("/articles")
def list_articles(request: Request, query: str = "", category: str = "all"):
    """List article rows and filter them for the signed-in user."""
    employee_claim(request)
    with session_factory() as session:
        rows = session.exec(select(KnowledgeArticle)).all()
    q = query.strip().lower()
    return [article_json(article) for article in rows
        if (category == "all" or article.category == category)
        and (not q or q in f"{article.title} {article.content} {article.keywords}".lower())]


@app.get("/articles/{article_id}")
def get_article(request: Request, article_id: str):
    """Use a path parameter to fetch one article, returning HTTP 404 if absent."""
    employee_claim(request)
    if not article_id.isdigit():
        raise HTTPException(status_code=404, detail="Article not found")
    with session_factory() as session:
        article = session.get(KnowledgeArticle, int(article_id))
    if article is None:
        raise HTTPException(status_code=404, detail="Article not found")
    return article_json(article)


@app.get("/settings")
def get_settings(request: Request):
    """Read preferences, creating the default row the first time it is requested."""
    employee_id = employee_claim(request)
    with session_factory() as session:
        preferences = session.get(NotificationPreference, employee_id)
        if preferences is None:
            preferences = NotificationPreference(employee_id=employee_id)
            session.add(preferences)
            session.commit()
    return {"emailUpdates": preferences.email_updates,
        "resolvedDigest": preferences.resolved_digest, "outageAlerts": preferences.outage_alerts}


@app.get("/settings/prompt")
def get_current_support_prompt(request: Request):
    """Expose the active managed prompt to signed-in users as a read-only view."""
    employee_claim(request)
    try:
        return support_prompt_settings()
    except Exception as exc:
        raise HTTPException(status_code=503, detail="The current support prompt is unavailable") from exc


class NotificationSettingsBody(BaseModel):
    """Pydantic validates each setting as a boolean before the PUT handler runs."""
    emailUpdates: bool
    resolvedDigest: bool
    outageAlerts: bool


@app.put("/settings")
def save_settings(request: Request, body: NotificationSettingsBody):
    """FastAPI parses the JSON body into NotificationSettingsBody for this update."""
    employee_id = employee_claim(request)
    with session_factory() as session:
        preferences = session.get(NotificationPreference, employee_id)
        if preferences is None:
            preferences = NotificationPreference(employee_id=employee_id)
        preferences.email_updates = body.emailUpdates
        preferences.resolved_digest = body.resolvedDigest
        preferences.outage_alerts = body.outageAlerts
        session.add(preferences)
        session.commit()
    return {"emailUpdates": body.emailUpdates, "resolvedDigest": body.resolvedDigest,
        "outageAlerts": body.outageAlerts}


@app.get("/vpn-status")
async def vpn_status(request: Request):
    """Return live synthetic status from the gateway as a UI-friendly response."""
    employee_claim(request)
    gateway_result = await get_vpn_status()
    gateway_state = gateway_result.get("status", "unknown")
    state = "operational" if gateway_state == "healthy" else "degraded" if gateway_state == "degraded" else "outage"
    return {"service": "Corporate VPN", "state": state,
        "message": "Status returned by the VPN service gateway.", "gateways": [],
        "lastChecked": datetime.now(timezone.utc).isoformat(), "source": "synthetic"}


@app.get("/conversations")
def list_conversations(request: Request):
    """List this employee's saved conversations, newest activity first."""
    employee_id = employee_claim(request)
    with session_factory() as session:
        rows = session.exec(select(Conversation).where(
            Conversation.employee_id == employee_id).order_by(Conversation.updated_at.desc())).all()
        return [_conversation_json(session, row) for row in rows]


class SupportRequest(BaseModel):
    """Browser request contract. Pydantic checks it before ``invoke`` is called."""
    # Forbid extra JSON properties so clients cannot send server-owned fields such
    # as employee_id or ticket_creation_authorized and have them silently accepted.
    model_config = ConfigDict(extra="forbid")

    request_id: str = Field(default_factory=lambda: "web-" + uuid.uuid4().hex, min_length=1, max_length=100)
    prompt: str = Field(min_length=1, max_length=5000)
    conversation_id: str | None = Field(default=None, min_length=1, max_length=100)


@app.post("/invocations")
async def invoke(request: Request, payload: SupportRequest):
    """Accept one validated chat turn, invoke the agent, and persist both messages."""
    # Mangum exposes the original API Gateway event here. Cognito validates the
    # token before Lambda runs; derive employee identity from trusted claims and
    # never accept it from the Pydantic browser-body model.
    event = request.scope.get("aws.event", {})
    claims = (event.get("requestContext", {}).get("authorizer", {}) or {}).get("claims", {})
    employee_id = employee_claim(request)

    conversation_id = payload.conversation_id or payload.request_id
    try:
        now = datetime.now(timezone.utc)
        with session_factory() as session:
            conversation = session.exec(select(Conversation).where(
                Conversation.employee_id == employee_id,
                Conversation.conversation_id == conversation_id)).first()
            if conversation is None:
                conversation = Conversation(employee_id=employee_id, conversation_id=conversation_id,
                    title=payload.prompt[:70], created_at=now, updated_at=now)
                session.add(conversation)
                session.commit()
            existing_assistant = session.exec(select(ConversationMessage).where(
                ConversationMessage.employee_id == employee_id,
                ConversationMessage.request_id == payload.request_id,
                ConversationMessage.role == "assistant")).first()
            if existing_assistant and existing_assistant.response_json:
                saved = json.loads(existing_assistant.response_json)
                return saved.get("response", saved)
            existing_user = session.exec(select(ConversationMessage).where(
                ConversationMessage.employee_id == employee_id,
                ConversationMessage.request_id == payload.request_id,
                ConversationMessage.role == "user")).first()
            if existing_user is None:
                session.add(ConversationMessage(employee_id=employee_id,
                    conversation_id=conversation_id, request_id=payload.request_id,
                    role="user", content=payload.prompt, created_at=now))
                session.commit()
        result = await run_in_threadpool(_invoke_runtime, employee_id, claims.get("sub", ""),
            payload.request_id, payload.prompt, False, conversation_id)
        with session_factory() as session:
            session.add(ConversationMessage(employee_id=employee_id, conversation_id=conversation_id,
                request_id=payload.request_id, role="assistant", content=result.get("summary", ""),
                response_json=json.dumps({"response": result, "ticket_offer_state": "offered"}),
                created_at=datetime.now(timezone.utc)))
            conversation = session.exec(select(Conversation).where(
                Conversation.employee_id == employee_id,
                Conversation.conversation_id == conversation_id)).first()
            if conversation:
                conversation.updated_at = datetime.now(timezone.utc)
            session.commit()
        return result
    except HTTPException:
        raise
    except Exception as exc:
        # Keep AWS internals and user content out of the HTTP error response.
        raise HTTPException(status_code=502, detail="Support runtime request failed") from exc


class TicketConfirmation(BaseModel):
    """Pydantic restricts ticket confirmation to references from a stored offer."""
    model_config = ConfigDict(extra="forbid")

    conversation_id: str = Field(min_length=1, max_length=100)
    message_id: str = Field(min_length=1, max_length=140)


@app.post("/tickets")
async def confirm_ticket(request: Request, body: TicketConfirmation):
    """Turn the user's explicit confirmation into a server-authorized write."""
    employee_id = employee_claim(request)
    if not body.message_id.endswith("-assistant"):
        raise HTTPException(status_code=400, detail="Invalid assistant message reference")
    request_id = body.message_id[:-10]
    claims = (request.scope.get("aws.event", {}).get("requestContext", {}).get("authorizer", {}) or {}).get("claims", {})
    with session_factory() as session:
        assistant = session.exec(select(ConversationMessage).where(
            ConversationMessage.employee_id == employee_id,
            ConversationMessage.conversation_id == body.conversation_id,
            ConversationMessage.request_id == request_id,
            ConversationMessage.role == "assistant")).first()
        user_message = session.exec(select(ConversationMessage).where(
            ConversationMessage.employee_id == employee_id,
            ConversationMessage.conversation_id == body.conversation_id,
            ConversationMessage.request_id == request_id,
            ConversationMessage.role == "user")).first()
        if assistant is None or user_message is None or not assistant.response_json:
            raise HTTPException(status_code=404, detail="No pending support response was found")
        stored = json.loads(assistant.response_json)
        previous = stored.get("response", stored)
        if previous.get("ticket_id"):
            ticket = session.get(Ticket, previous["ticket_id"])
            if ticket is None or ticket.employee_id != employee_id:
                raise HTTPException(status_code=404, detail="Ticket not found")
            return ticket_json(ticket)
        if stored.get("ticket_offer_state") != "offered":
            raise HTTPException(status_code=409, detail="No pending ticket offer was found")
        prompt = "Create a support ticket based on this request. The employee explicitly confirmed.\n\n" + user_message.content
    stable_request_id = f"ticket-{request_id}"
    result = await run_in_threadpool(_invoke_runtime, employee_id, claims.get("sub", ""),
        stable_request_id, prompt, True, body.conversation_id)
    ticket_id = result.get("ticket_id")
    if not ticket_id:
        raise HTTPException(status_code=502, detail="The support runtime did not confirm ticket creation")
    with session_factory() as session:
        assistant = session.exec(select(ConversationMessage).where(
            ConversationMessage.employee_id == employee_id,
            ConversationMessage.conversation_id == body.conversation_id,
            ConversationMessage.request_id == request_id,
            ConversationMessage.role == "assistant")).first()
        if assistant:
            assistant.response_json = json.dumps({
                "response": {**previous, "ticket_id": ticket_id},
                "ticket_offer_state": "created",
            })
            session.add(assistant)
            session.commit()
        ticket = session.get(Ticket, ticket_id)
        if ticket is None or ticket.employee_id != employee_id:
            raise HTTPException(status_code=404, detail="Created ticket could not be found")
        return ticket_json(ticket)


class TicketOfferDismissal(BaseModel):
    """Validated reference to the assistant message whose ticket offer was dismissed."""
    conversation_id: str = Field(min_length=1, max_length=100)
    message_id: str = Field(min_length=1, max_length=140)


@app.post("/tickets/dismiss")
def dismiss_ticket_offer(request: Request, body: TicketOfferDismissal):
    """Mark a pending offer dismissed so it cannot later authorize ticket creation."""
    employee_id = employee_claim(request)
    if not body.message_id.endswith("-assistant"):
        raise HTTPException(status_code=400, detail="Invalid assistant message reference")
    request_id = body.message_id[:-10]
    with session_factory() as session:
        assistant = session.exec(select(ConversationMessage).where(
            ConversationMessage.employee_id == employee_id,
            ConversationMessage.conversation_id == body.conversation_id,
            ConversationMessage.request_id == request_id,
            ConversationMessage.role == "assistant")).first()
        if assistant is None or not assistant.response_json:
            raise HTTPException(status_code=404, detail="No ticket offer was found")
        stored = json.loads(assistant.response_json)
        if stored.get("ticket_offer_state") == "offered":
            stored["ticket_offer_state"] = "dismissed"
            assistant.response_json = json.dumps(stored)
            session.add(assistant)
            session.commit()
    return {"dismissed": True}
