"""Add recovery credentials and last sign-in routing without rewriting user data."""
from alembic import op
from app.db import ensure_contact_challenges

revision = '0010'
down_revision = '0009'


def upgrade():
    ensure_contact_challenges(op.get_bind())


def downgrade():
    # Retain additive fields and existing records on rollback.
    pass
