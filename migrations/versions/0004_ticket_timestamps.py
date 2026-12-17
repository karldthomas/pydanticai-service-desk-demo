"""Add ticket creation and update timestamps for the authenticated API."""
from alembic import op
import sqlalchemy as sa

revision = '0004'
down_revision = '0003_approvals'
branch_labels = None
depends_on = None

def upgrade():
    op.add_column('ticket', sa.Column('created_at', sa.DateTime(timezone=True), nullable=True))
    op.add_column('ticket', sa.Column('updated_at', sa.DateTime(timezone=True), nullable=True))
    op.execute("UPDATE ticket SET created_at = CURRENT_TIMESTAMP WHERE created_at IS NULL")
    op.execute("UPDATE ticket SET updated_at = created_at WHERE updated_at IS NULL")
    op.alter_column('ticket', 'created_at', nullable=False)
    op.alter_column('ticket', 'updated_at', nullable=False)

def downgrade():
    op.drop_column('ticket', 'updated_at')
    op.drop_column('ticket', 'created_at')
