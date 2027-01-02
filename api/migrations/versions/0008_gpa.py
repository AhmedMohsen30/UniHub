"""Dated academic terms and private transcript history."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision = "0008_gpa"
down_revision = "0007_dashboard"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("terms", sa.Column("starts_on", sa.Date()))
    op.add_column("terms", sa.Column("ends_on", sa.Date()))
    op.add_column("academic_profiles", sa.Column("opening_cutoff", sa.Date()))
    op.add_column("enrollments", sa.Column("official_status", sa.String()))
    op.add_column(
        "enrollments",
        sa.Column("legacy_history", sa.Boolean(), server_default=sa.true(), nullable=False),
    )
    op.alter_column("enrollments", "legacy_history", server_default=None)
    op.create_unique_constraint("enrollment_owner_id", "enrollments", ["student_id", "id"])
    op.create_table(
        "academic_revisions",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("student_id", sa.Integer(), nullable=False),
        sa.Column("enrollment_id", sa.Integer(), nullable=False),
        sa.Column("revision", sa.Integer(), nullable=False),
        sa.Column(
            "replaced_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column("change", sa.String(), nullable=False),
        sa.Column("previous", JSONB(), nullable=False),
        sa.ForeignKeyConstraint(
            ["student_id", "enrollment_id"], ["enrollments.student_id", "enrollments.id"]
        ),
        sa.UniqueConstraint("enrollment_id", "revision"),
    )


def downgrade():
    op.drop_table("academic_revisions")
    op.drop_constraint("enrollment_owner_id", "enrollments")
    op.drop_column("enrollments", "legacy_history")
    op.drop_column("enrollments", "official_status")
    op.drop_column("academic_profiles", "opening_cutoff")
    op.drop_column("terms", "ends_on")
    op.drop_column("terms", "starts_on")
