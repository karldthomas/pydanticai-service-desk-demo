"""Database query helpers kept separate from FastAPI routes and agent tools.

SQLModel's ``select`` builds a typed SQL query, and ``Session.exec`` sends it to
the database. Repository functions keep that persistence logic out of HTTP and
agent code so both can reuse the same operations.
"""

from sqlalchemy import or_
from sqlalchemy.exc import IntegrityError
from sqlmodel import Session, select
from app.models import KnowledgeArticle, Ticket

class TicketRepository:
    """Collect common ticket queries and writes behind a small database interface."""
    def __init__(self, session: Session):
        self.session = session

    def get_open(self, employee_id: int):
        return self.session.exec(select(Ticket).where(
            Ticket.employee_id == employee_id, Ticket.status == 'open')).all()

    def create(self, ticket: Ticket):
        self.session.add(ticket)
        try:
            self.session.commit()
        except IntegrityError:
            self.session.rollback()
            existing = self.session.exec(select(Ticket).where(
                Ticket.employee_id == ticket.employee_id,
                Ticket.request_id == ticket.request_id)).first()
            if existing is None:
                raise
            return existing
        self.session.refresh(ticket)
        return ticket

def search_articles(session: Session, keyword: str):
    """Fallback text search used when the S3 Vectors index is not configured."""
    terms = [term for term in keyword.split() if len(term) > 1]
    if not terms:
        return []
    matches = [column.ilike(f'%{term}%') for term in terms
        for column in (KnowledgeArticle.title, KnowledgeArticle.keywords, KnowledgeArticle.content)]
    return session.exec(select(KnowledgeArticle).where(or_(*matches)).limit(5)).all()

def get_articles_by_titles(session: Session, titles: list[str]):
    """Load canonical article rows for titles returned by semantic vector search."""
    if not titles:
        return []
    articles = session.exec(select(KnowledgeArticle).where(
        KnowledgeArticle.title.in_(titles))).all()
    by_title = {article.title: article for article in articles}
    return [by_title[title] for title in titles if title in by_title]
