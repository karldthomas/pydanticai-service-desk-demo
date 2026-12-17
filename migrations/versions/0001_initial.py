"""Create service desk core tables."""
from alembic import op
import sqlalchemy as sa
revision = '0001_initial'
down_revision = None
branch_labels = None
depends_on = None

def upgrade():
    op.create_table('employee', sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('name', sa.String(), nullable=False), sa.Column('email', sa.String(), nullable=False),
        sa.Column('department', sa.String(), nullable=False), sa.UniqueConstraint('email'))
    op.create_index('ix_employee_email','employee',['email'],unique=True)
    op.create_table('ticket', sa.Column('id',sa.Integer(),primary_key=True),
        sa.Column('employee_id',sa.Integer(),sa.ForeignKey('employee.id'),nullable=False),
        sa.Column('request_id',sa.String(),nullable=False),sa.Column('title',sa.String(),nullable=False),
        sa.Column('description',sa.String(),nullable=False),sa.Column('category',sa.String(),nullable=False),
        sa.Column('priority',sa.String(),nullable=False),sa.Column('status',sa.String(),nullable=False),
        sa.UniqueConstraint('employee_id','request_id',name='uq_ticket_employee_request'))
    op.create_index('ix_ticket_employee_id','ticket',['employee_id'])
    op.create_index('ix_ticket_request_id','ticket',['request_id'])
    op.create_index('ix_ticket_status','ticket',['status'])
    op.create_table('knowledgearticle',sa.Column('id',sa.Integer(),primary_key=True),
        sa.Column('title',sa.String(),nullable=False),sa.Column('category',sa.String(),nullable=False),
        sa.Column('content',sa.String(),nullable=False),sa.Column('keywords',sa.String(),nullable=False))

def downgrade():
    op.drop_table('knowledgearticle')
    op.drop_index('ix_ticket_status',table_name='ticket')
    op.drop_index('ix_ticket_request_id',table_name='ticket')
    op.drop_index('ix_ticket_employee_id',table_name='ticket')
    op.drop_table('ticket')
    op.drop_index('ix_employee_email',table_name='employee')
    op.drop_table('employee')
