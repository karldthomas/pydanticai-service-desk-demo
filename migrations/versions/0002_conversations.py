"""Bind conversations to employee actors."""
from alembic import op
import sqlalchemy as sa
revision = '0002_conversations'
down_revision = '0001_initial'
branch_labels = None
depends_on = None

def upgrade():
    op.create_table('conversation', sa.Column('id',sa.Integer(),primary_key=True),
        sa.Column('employee_id',sa.Integer(),sa.ForeignKey('employee.id'),nullable=False),
        sa.Column('conversation_id',sa.String(),nullable=False),
        sa.UniqueConstraint('employee_id','conversation_id',name='uq_conversation_employee_id'))
    op.create_index('ix_conversation_employee_id','conversation',['employee_id'])

def downgrade():
    op.drop_index('ix_conversation_employee_id',table_name='conversation')
    op.drop_table('conversation')
