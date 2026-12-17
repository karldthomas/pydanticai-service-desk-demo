"""Persist expiring approval decisions and one-time consumption."""
from alembic import op
import sqlalchemy as sa
revision = '0003_approvals'
down_revision = '0002_conversations'
branch_labels = None
depends_on = None

def upgrade():
    op.create_table('actionapproval',
        sa.Column('id',sa.Integer(),primary_key=True),
        sa.Column('employee_id',sa.Integer(),sa.ForeignKey('employee.id'),nullable=False),
        sa.Column('tool_call_id',sa.String(),nullable=False),
        sa.Column('action',sa.String(),nullable=False),
        sa.Column('arguments_json',sa.String(),nullable=False),
        sa.Column('status',sa.String(),nullable=False),
        sa.Column('reviewer_id',sa.Integer(),nullable=True),
        sa.Column('created_at',sa.DateTime(timezone=True),nullable=False),
        sa.Column('expires_at',sa.DateTime(timezone=True),nullable=False),
        sa.Column('decided_at',sa.DateTime(timezone=True),nullable=True),
        sa.Column('consumed_at',sa.DateTime(timezone=True),nullable=True),
        sa.UniqueConstraint('tool_call_id',name='uq_approval_tool_call_id'))
    op.create_index('ix_actionapproval_employee_id','actionapproval',['employee_id'])
    op.create_index('ix_actionapproval_tool_call_id','actionapproval',['tool_call_id'])
    op.create_index('ix_actionapproval_status','actionapproval',['status'])

def downgrade():
    op.drop_index('ix_actionapproval_status',table_name='actionapproval')
    op.drop_index('ix_actionapproval_tool_call_id',table_name='actionapproval')
    op.drop_index('ix_actionapproval_employee_id',table_name='actionapproval')
    op.drop_table('actionapproval')
