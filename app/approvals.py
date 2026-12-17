"""Durable, one-time approval state for synthetic protected actions."""
import json
from datetime import datetime, timedelta, timezone
from sqlalchemy import update
from sqlmodel import Session, select
from app.models import ActionApproval

SIMULATED_ACTIONS = {'simulated_account_restriction'}

def create_approval(session: Session, employee_id: int, tool_call_id: str,
                    action: str, arguments: dict, ttl: timedelta = timedelta(minutes=15),
                    now: datetime | None = None) -> ActionApproval:
    """Save a pending approval; the allow-list prevents approving real actions in this demo."""
    if action not in SIMULATED_ACTIONS:
        raise PermissionError('Only synthetic training actions may be approved')
    now = now or datetime.now(timezone.utc)
    record = ActionApproval(employee_id=employee_id, tool_call_id=tool_call_id,
        action=action, arguments_json=json.dumps(arguments,sort_keys=True),
        status='pending', created_at=now, expires_at=now + ttl)
    session.add(record)
    session.commit()
    session.refresh(record)
    return record

def decide_approval(session: Session, approval_id: int, reviewer_id: int,
                    reviewer_authorized: bool, approved: bool,
                    now: datetime | None = None) -> ActionApproval:
    """Use one conditional SQL update so expired or already-decided records cannot change."""
    if not reviewer_authorized:
        raise PermissionError('Reviewer is not authorized')
    now = now or datetime.now(timezone.utc)
    record = session.get(ActionApproval, approval_id)
    if record is None: raise LookupError('Approval not found')
    next_status = 'approved' if approved else 'denied'
    result = session.exec(update(ActionApproval).where(
        ActionApproval.id == approval_id, ActionApproval.status == 'pending',
        ActionApproval.expires_at > now).values(status=next_status,
            reviewer_id=reviewer_id, decided_at=now))
    if result.rowcount != 1:
        expiry = record.expires_at
        if expiry.tzinfo is None: expiry = expiry.replace(tzinfo=timezone.utc)
        if record.status == 'pending' and expiry <= now:
            session.exec(update(ActionApproval).where(ActionApproval.id == approval_id,
                ActionApproval.status == 'pending').values(status='expired'))
            session.commit()
            raise TimeoutError('Approval expired')
        raise ValueError(f'Approval cannot transition from {record.status}')
    session.commit()
    session.refresh(record)
    return record

def consume_approval(session: Session, employee_id: int, tool_call_id: str,
                     now: datetime | None = None) -> dict:
    """Atomically consume an approved action once, then return its saved arguments."""
    now = now or datetime.now(timezone.utc)
    record = session.exec(select(ActionApproval).where(
        ActionApproval.employee_id == employee_id,
        ActionApproval.tool_call_id == tool_call_id)).first()
    if record is None: raise LookupError('Approval not found')
    result = session.exec(update(ActionApproval).where(
        ActionApproval.id == record.id, ActionApproval.status == 'approved',
        ActionApproval.consumed_at.is_(None), ActionApproval.expires_at > now
    ).values(status='consumed',consumed_at=now))
    if result.rowcount != 1:
        raise ValueError('Approval is denied, expired, or already consumed')
    session.commit()
    return json.loads(record.arguments_json)
