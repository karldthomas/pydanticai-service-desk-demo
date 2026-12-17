"""SQLModel table definitions for records stored in Aurora.

SQLModel combines Pydantic-style typed fields with SQLAlchemy's ORM mapping.
With ``table=True``, a class describes a database table as well as a Python
model. This project keeps API/agent contracts in ``app/schemas.py`` so public
JSON rules are separate from how rows are stored.
"""

from datetime import datetime, timezone
from sqlmodel import SQLModel, Field
from sqlalchemy import UniqueConstraint, ForeignKeyConstraint

class Employee(SQLModel, table=True):
    """A demo employee bound to a Cognito identity."""
    # ``table=True`` makes this a database table; Field options become SQL constraints.
    id: int | None = Field(default=None, primary_key=True)
    name: str
    email: str = Field(unique=True, index=True)
    department: str

class Ticket(SQLModel, table=True):
    """A service request; SQLModel turns these typed fields into database columns."""
    # Database constraints protect data even if two requests race at the same time.
    __table_args__ = (UniqueConstraint('employee_id', 'request_id', name='uq_ticket_employee_request'),)
    id: int | None = Field(default=None, primary_key=True)
    employee_id: int = Field(foreign_key='employee.id', index=True)
    request_id: str = Field(index=True)
    title: str
    description: str
    category: str
    priority: str = 'medium'
    status: str = Field(default='open', index=True)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class KnowledgeArticle(SQLModel, table=True):
    """Full article text loaded after vector search returns matching titles."""
    id: int | None = Field(default=None, primary_key=True)
    title: str
    category: str
    content: str
    keywords: str

class Conversation(SQLModel, table=True):
    """One employee-owned chat thread, stored so the browser can reload it."""
    __table_args__ = (UniqueConstraint('employee_id', 'conversation_id', name='uq_conversation_employee_id'),)
    id: int | None = Field(default=None, primary_key=True)
    employee_id: int = Field(foreign_key='employee.id', index=True)
    conversation_id: str
    title: str = ''
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ConversationMessage(SQLModel, table=True):
    """A user or assistant turn linked to its employee-owned conversation."""
    __table_args__ = (
        ForeignKeyConstraint(['employee_id', 'conversation_id'],
            ['conversation.employee_id', 'conversation.conversation_id']),
        UniqueConstraint('employee_id', 'request_id', 'role', name='uq_conversation_message_request_role'),
    )
    id: int | None = Field(default=None, primary_key=True)
    employee_id: int = Field(foreign_key='employee.id', index=True)
    conversation_id: str = Field(index=True)
    request_id: str = Field(index=True)
    role: str
    content: str
    response_json: str | None = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class NotificationPreference(SQLModel, table=True):
    """Per-employee settings persisted by the public API."""
    employee_id: int = Field(foreign_key='employee.id', primary_key=True)
    email_updates: bool = True
    resolved_digest: bool = False
    outage_alerts: bool = True

class ActionApproval(SQLModel, table=True):
    """Durable state for a reviewed, expiring, one-time protected action."""
    __table_args__ = (UniqueConstraint('tool_call_id', name='uq_approval_tool_call_id'),)
    id: int | None = Field(default=None, primary_key=True)
    employee_id: int = Field(foreign_key='employee.id', index=True)
    tool_call_id: str = Field(index=True)
    action: str
    arguments_json: str
    status: str = Field(default='pending', index=True)
    reviewer_id: int | None = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    expires_at: datetime
    decided_at: datetime | None = None
    consumed_at: datetime | None = None
