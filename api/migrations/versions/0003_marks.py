"""marks"""

import sqlalchemy as sa
from alembic import op

revision = "0003_marks"
down_revision = "0002_academics"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "mark_components",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("enrollment_id", sa.Integer(), nullable=False),
        sa.Column("name", sa.String(length=100), nullable=False),
        sa.Column("maximum", sa.Numeric(precision=12, scale=4), nullable=False),
        sa.Column("earned", sa.Numeric(precision=12, scale=4), nullable=True),
        sa.Column("state", sa.String(), nullable=False),
        sa.Column("step", sa.Numeric(precision=12, scale=4), nullable=False),
        sa.Column("minimum", sa.Numeric(precision=12, scale=4), nullable=False),
        sa.Column("is_final", sa.Boolean(), nullable=False),
        sa.CheckConstraint(
            "(state = 'graded' AND earned IS NOT NULL AND earned BETWEEN 0 AND maximum AND mod(earned, step) = 0) OR (state IN ('pending', 'exempt') AND earned IS NULL)"
        ),
        sa.CheckConstraint("maximum > 0 AND step > 0 AND mod(maximum, step) = 0"),
        sa.CheckConstraint("minimum BETWEEN 0 AND maximum"),
        sa.ForeignKeyConstraint(
            ["enrollment_id"],
            ["enrollments.id"],
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        op.f("ix_mark_components_enrollment_id"), "mark_components", ["enrollment_id"], unique=False
    )
    op.create_index(
        "one_final",
        "mark_components",
        ["enrollment_id"],
        unique=True,
        postgresql_where=sa.text("is_final"),
    )


def downgrade():
    op.drop_index("one_final", table_name="mark_components", postgresql_where=sa.text("is_final"))
    op.drop_index(op.f("ix_mark_components_enrollment_id"), table_name="mark_components")
    op.drop_table("mark_components")
