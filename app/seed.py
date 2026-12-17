"""Load the repository's synthetic employee and knowledge fixtures into Aurora."""

import json

from pathlib import Path

from sqlmodel import select

from app.db import session_factory
from app.models import Employee, KnowledgeArticle

DATA_DIR = Path(__file__).parent / 'data'

SYNTHETIC_EMPLOYEES = [
    ('Alex Employee', 'alex.employee@example.test', 'Engineering'),
    ('Morgan Rivera', 'morgan.rivera@example.test', 'People Operations'),
    ('Sam Patel', 'sam.patel@example.test', 'Finance'),
    ('Jordan Kim', 'jordan.kim@example.test', 'Customer Support'),
    ('Casey Brooks', 'casey.brooks@example.test', 'Research'),
    ('Taylor Morgan', 'taylor.morgan@example.test', 'Operations'),
]


def load_articles() -> list[dict]:
    """Read the JSON corpus used by both the relational and vector seed steps."""
    return json.loads((DATA_DIR / 'knowledge_articles.json').read_text())


def main():
    """Insert or refresh fixtures without creating duplicate employee/article rows."""
    with session_factory() as session:
        for name, email, department in SYNTHETIC_EMPLOYEES:
            employee = session.exec(select(Employee).where(Employee.email == email)).first()
            if employee is None:
                session.add(Employee(name=name, email=email, department=department))
            else:
                employee.name = name
                employee.department = department

        for item in load_articles():
            article = session.exec(select(KnowledgeArticle).where(
                KnowledgeArticle.title == item['title'])).first()
            keywords = ' '.join(item['keywords'])
            if article is None:
                session.add(KnowledgeArticle(title=item['title'], category=item['category'],
                    content=item['content'], keywords=keywords))
            else:
                article.category = item['category']
                article.content = item['content']
                article.keywords = keywords
        session.commit()


if __name__ == '__main__':
    main()
