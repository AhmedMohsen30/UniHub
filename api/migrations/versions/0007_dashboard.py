"""private dashboard layouts and course targets"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision = "0007_dashboard"
down_revision = "0006_actions"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("student_profiles", sa.Column("dashboard_layout", JSONB(), nullable=True))
    op.add_column("enrollments", sa.Column("course_target", JSONB(), nullable=True))


def downgrade():
    op.drop_column("enrollments", "course_target")
    op.drop_column("student_profiles", "dashboard_layout")
