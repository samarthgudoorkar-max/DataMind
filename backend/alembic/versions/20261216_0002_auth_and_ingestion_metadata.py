"""Add auth password_hash and dataset metadata columns.

Revision ID: 20261216_0002
Revises: 20261216_0001
Create Date: 2026-12-16 02:20:00+00:00
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "20261216_0002"
down_revision: str | Sequence[str] | None = "20261216_0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("users", sa.Column("password_hash", sa.String(length=255), nullable=True))
    op.add_column(
        "datasets",
        sa.Column("last_analyzed_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.add_column(
        "dataset_versions",
        sa.Column("file_size_bytes", sa.Integer(), server_default="0", nullable=False),
    )


def downgrade() -> None:
    op.drop_column("dataset_versions", "file_size_bytes")
    op.drop_column("datasets", "last_analyzed_at")
    op.drop_column("users", "password_hash")
