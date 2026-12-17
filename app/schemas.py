"""Pydantic models that define the trusted runtime request and agent response shapes.

Pydantic turns Python type declarations into runtime checks. FastAPI uses these
models to validate incoming JSON and serialize declared responses; PydanticAI uses
``SupportResponse`` as the shape it asks the model to produce. ``Field`` adds
constraints beyond a basic type, while ``Literal`` restricts a string to choices.
"""

from typing import Literal
from pydantic import BaseModel, Field

# Literal narrows a Python string to an allowed set; invalid model output fails validation.
Category = Literal['network', 'hardware', 'software', 'security', 'access', 'other']
Priority = Literal['low', 'medium', 'high', 'critical']

class ToolActivity(BaseModel):
    """One visible tool call and a safe summary of what it returned."""
    tool: str
    label: str
    input: dict = Field(default_factory=dict)
    result: dict = Field(default_factory=dict)

class SupportResponse(BaseModel):
    """Agent output contract: invalid field types or unsupported choices are rejected."""
    summary: str
    category: Category
    priority: Priority
    troubleshooting_steps: list[str]
    requires_escalation: bool
    ticket_id: int | None = None
    tool_activity: list[ToolActivity] = Field(default_factory=list)

class InvocationRequest(BaseModel):
    """Runtime input model; FastAPI parses JSON into this object before the route runs."""
    # Field constraints are executable validation rules, not just documentation.
    employee_id: int = Field(gt=0)
    request_id: str = Field(min_length=1, max_length=100)
    prompt: str = Field(min_length=1, max_length=5000)
    ticket_creation_authorized: bool = False
    conversation_id: str | None = Field(default=None, min_length=1, max_length=100)
