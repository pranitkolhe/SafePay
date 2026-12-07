"""Phase C — fraud labels table + features on risk assessments.

Revision ID: 23fe864aa2b4
Revises: 28e64f49663d
Create Date: 2026-12-06
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '23fe864aa2b4'
down_revision: Union[str, None] = '28e64f49663d'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('risk_assessments', sa.Column('features', sa.JSON(), nullable=True))
    op.create_table('fraud_labels',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('transaction_id', sa.Integer(), nullable=False),
    sa.Column('user_id', sa.Integer(), nullable=False),
    sa.Column('label', sa.Integer(), nullable=False),
    sa.Column('source', sa.String(length=20), nullable=False),
    sa.Column('features', sa.JSON(), nullable=True),
    sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('(CURRENT_TIMESTAMP)'), nullable=False),
    sa.ForeignKeyConstraint(['transaction_id'], ['transactions.id'], ),
    sa.ForeignKeyConstraint(['user_id'], ['users.id'], ),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_fraud_labels_id'), 'fraud_labels', ['id'], unique=False)
    op.create_index(op.f('ix_fraud_labels_transaction_id'), 'fraud_labels', ['transaction_id'], unique=False)


def downgrade() -> None:
    op.drop_index(op.f('ix_fraud_labels_transaction_id'), table_name='fraud_labels')
    op.drop_index(op.f('ix_fraud_labels_id'), table_name='fraud_labels')
    op.drop_table('fraud_labels')
    op.drop_column('risk_assessments', 'features')
