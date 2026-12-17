"""Persist employee conversations and notification preferences for the web API."""
from alembic import op
import sqlalchemy as sa

revision = '0005_web_api_data'
down_revision = '0004'
branch_labels = None
depends_on = None

def upgrade():
    op.add_column('conversation', sa.Column('title', sa.String(), nullable=True))
    op.add_column('conversation', sa.Column('created_at', sa.DateTime(timezone=True), nullable=True))
    op.add_column('conversation', sa.Column('updated_at', sa.DateTime(timezone=True), nullable=True))
    op.execute("UPDATE conversation SET title = conversation_id WHERE title IS NULL")
    op.execute("UPDATE conversation SET created_at = CURRENT_TIMESTAMP WHERE created_at IS NULL")
    op.execute("UPDATE conversation SET updated_at = created_at WHERE updated_at IS NULL")
    op.alter_column('conversation', 'title', nullable=False)
    op.alter_column('conversation', 'created_at', nullable=False)
    op.alter_column('conversation', 'updated_at', nullable=False)
    op.create_table('conversationmessage',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('employee_id', sa.Integer(), sa.ForeignKey('employee.id'), nullable=False),
        sa.Column('conversation_id', sa.String(), nullable=False),
        sa.Column('request_id', sa.String(), nullable=False),
        sa.Column('role', sa.String(), nullable=False),
        sa.Column('content', sa.String(), nullable=False),
        sa.Column('response_json', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(['employee_id', 'conversation_id'],
            ['conversation.employee_id', 'conversation.conversation_id']),
        sa.UniqueConstraint('employee_id', 'request_id', 'role', name='uq_conversation_message_request_role'))
    op.create_index('ix_conversationmessage_employee_id', 'conversationmessage', ['employee_id'])
    op.create_index('ix_conversationmessage_conversation_id', 'conversationmessage', ['conversation_id'])
    op.create_index('ix_conversationmessage_request_id', 'conversationmessage', ['request_id'])
    op.create_table('notificationpreference',
        sa.Column('employee_id', sa.Integer(), sa.ForeignKey('employee.id'), primary_key=True),
        sa.Column('email_updates', sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column('resolved_digest', sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column('outage_alerts', sa.Boolean(), nullable=False, server_default=sa.true()))

def downgrade():
    op.drop_table('notificationpreference')
    op.drop_index('ix_conversationmessage_request_id', table_name='conversationmessage')
    op.drop_index('ix_conversationmessage_conversation_id', table_name='conversationmessage')
    op.drop_index('ix_conversationmessage_employee_id', table_name='conversationmessage')
    op.drop_table('conversationmessage')
    op.drop_column('conversation', 'updated_at')
    op.drop_column('conversation', 'created_at')
    op.drop_column('conversation', 'title')
