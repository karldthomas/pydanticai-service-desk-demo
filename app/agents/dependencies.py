"""Per-request services and trusted state shared with PydanticAI tools.

PydanticAI calls this object ``deps``. It is constructed by our route and injected
into a tool's ``RunContext`` when that tool runs. This is how tools get database
access and verified employee state without asking the model to invent those values.
"""

from dataclasses import dataclass, field
from typing import Callable
from sqlmodel import Session

@dataclass
class AgentDependencies:
    """PydanticAI injects this object into each tool through RunContext."""
    employee_id: int
    request_id: str
    ticket_creation_authorized: bool
    conversation_id: str
    session_factory: Callable[[], Session]
    tool_activity: list[dict] = field(default_factory=list)
