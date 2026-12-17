"""Create SQLModel sessions for the Aurora database used by the runtime and API.

An ``Engine`` owns the reusable connection pool. A ``Session`` is a short-lived
unit of work that runs SQLModel queries and commits changes. Routes/tools open a
session for their database work and close it afterward.
"""

import json
import os
from functools import lru_cache
import boto3
from sqlalchemy import URL
from sqlmodel import Session, create_engine

@lru_cache(maxsize=1)
def get_engine():
    """Build one reusable SQLAlchemy connection pool from Secrets Manager settings."""
    secret = json.loads(boto3.client('secretsmanager').get_secret_value(
        SecretId=os.environ['DB_SECRET_ARN'])['SecretString'])
    url = URL.create('postgresql+psycopg', username=secret['username'],
        password=secret['password'], host=os.environ['DB_HOST'], port=5432,
        database=os.environ.get('DB_NAME', 'servicedesk'))
    return create_engine(url, pool_pre_ping=True, pool_size=2, max_overflow=1,
        pool_recycle=300, connect_args={'sslmode': 'verify-full',
        'sslrootcert': os.environ.get('RDS_CA_BUNDLE', '/etc/ssl/certs/rds-global-bundle.pem')})

def session_factory():
    """Return a short-lived SQLModel Session, the unit used for database queries."""
    return Session(get_engine())
