"""Створити початкову схему"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = '0001'
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("CREATE EXTENSION IF NOT EXISTS btree_gist")
    op.create_table(
        'services',
        sa.Column('id', sa.BigInteger(), nullable=False),
        sa.Column('name', sa.String(length=120), nullable=False),
        sa.Column('description', sa.Text(), nullable=False),
        sa.Column('duration_minutes', sa.Integer(), nullable=False),
        sa.Column('price_minor', sa.BigInteger(), nullable=False),
        sa.Column('is_active', sa.Boolean(), server_default=sa.text('true'), nullable=False),
        sa.CheckConstraint('duration_minutes BETWEEN 1 AND 720', name='ck_services_duration'),
        sa.CheckConstraint('price_minor >= 0', name='ck_services_price'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_table(
        'users',
        sa.Column('id', sa.BigInteger(), nullable=False),
        sa.Column('email', sa.String(length=254), nullable=False),
        sa.Column('password_hash', sa.String(length=255), nullable=False),
        sa.Column('role', sa.String(length=12), nullable=False),
        sa.Column('full_name', sa.String(length=120), nullable=False),
        sa.Column('phone', sa.String(length=32), nullable=True),
        sa.Column('is_active', sa.Boolean(), server_default=sa.text('true'), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.CheckConstraint("email = lower(btrim(email)) AND email <> ''", name='ck_users_email'),
        sa.CheckConstraint("role IN ('client', 'barber', 'admin')", name='ck_users_role'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('email', name='uq_users_email'),
    )
    op.create_table(
        'barber_profiles',
        sa.Column('id', sa.BigInteger(), nullable=False),
        sa.Column('user_id', sa.BigInteger(), nullable=False),
        sa.Column('bio', sa.Text(), nullable=False),
        sa.Column('photo_path', sa.String(length=512), nullable=True),
        sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='RESTRICT'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('user_id'),
    )
    op.create_table(
        'appointments',
        sa.Column('id', sa.BigInteger(), nullable=False),
        sa.Column('client_id', sa.BigInteger(), nullable=False),
        sa.Column('barber_id', sa.BigInteger(), nullable=False),
        sa.Column('service_id', sa.BigInteger(), nullable=False),
        sa.Column('starts_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('ends_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('status', sa.String(length=12), nullable=False),
        sa.Column('service_name_snapshot', sa.String(length=120), nullable=False),
        sa.Column('duration_minutes_snapshot', sa.Integer(), nullable=False),
        sa.Column('price_minor_snapshot', sa.BigInteger(), nullable=False),
        sa.Column('created_by_user_id', sa.BigInteger(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        postgresql.ExcludeConstraint(
            (sa.column('barber_id'), '='),
            (sa.text("tstzrange(starts_at, ends_at, '[)')"), '&&'),
            where=sa.text("status IN ('booked', 'completed', 'no_show')"),
            using='gist',
            name='excl_appointments_barber_overlap',
        ),
        postgresql.ExcludeConstraint(
            (sa.column('client_id'), '='),
            (sa.text("tstzrange(starts_at, ends_at, '[)')"), '&&'),
            where=sa.text("status IN ('booked', 'completed', 'no_show')"),
            using='gist',
            name='excl_appointments_client_overlap',
        ),
        sa.CheckConstraint(
            "duration_minutes_snapshot BETWEEN 1 AND 720 AND "
            "ends_at = starts_at + duration_minutes_snapshot * INTERVAL '1 minute'",
            name='ck_appointments_duration',
        ),
        sa.CheckConstraint("status IN ('booked', 'cancelled', 'completed', 'no_show')", name='ck_appointments_status'),
        sa.CheckConstraint('price_minor_snapshot >= 0', name='ck_appointments_price'),
        sa.ForeignKeyConstraint(['barber_id'], ['barber_profiles.id'], ondelete='RESTRICT'),
        sa.ForeignKeyConstraint(['client_id'], ['users.id'], ondelete='RESTRICT'),
        sa.ForeignKeyConstraint(['created_by_user_id'], ['users.id'], ondelete='RESTRICT'),
        sa.ForeignKeyConstraint(['service_id'], ['services.id'], ondelete='RESTRICT'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_appointments_barber_start', 'appointments', ['barber_id', 'starts_at'], unique=False)
    op.create_index('ix_appointments_client_start', 'appointments', ['client_id', 'starts_at'], unique=False)
    op.create_index('ix_appointments_start', 'appointments', ['starts_at'], unique=False)
    op.create_table(
        'barber_services',
        sa.Column('barber_id', sa.BigInteger(), nullable=False),
        sa.Column('service_id', sa.BigInteger(), nullable=False),
        sa.ForeignKeyConstraint(['barber_id'], ['barber_profiles.id'], ondelete='RESTRICT'),
        sa.ForeignKeyConstraint(['service_id'], ['services.id'], ondelete='RESTRICT'),
        sa.PrimaryKeyConstraint('barber_id', 'service_id'),
    )
    op.create_index('ix_barber_services_service_id', 'barber_services', ['service_id'], unique=False)
    op.create_table(
        'work_intervals',
        sa.Column('id', sa.BigInteger(), nullable=False),
        sa.Column('barber_id', sa.BigInteger(), nullable=False),
        sa.Column('work_date', sa.Date(), nullable=False),
        sa.Column('starts_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('ends_at', sa.DateTime(timezone=True), nullable=False),
        postgresql.ExcludeConstraint(
            (sa.column('barber_id'), '='),
            (sa.text("tstzrange(starts_at, ends_at, '[)')"), '&&'),
            using='gist',
            name='excl_work_intervals_barber_overlap',
        ),
        sa.CheckConstraint(
            "starts_at >= (work_date::timestamp AT TIME ZONE 'Europe/Kyiv') AND "
            "ends_at <= ((work_date + 1)::timestamp AT TIME ZONE 'Europe/Kyiv')",
            name='ck_work_intervals_local_date',
        ),
        sa.CheckConstraint('ends_at > starts_at', name='ck_work_intervals_order'),
        sa.ForeignKeyConstraint(['barber_id'], ['barber_profiles.id'], ondelete='RESTRICT'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_work_intervals_barber_date', 'work_intervals', ['barber_id', 'work_date'], unique=False)
    op.create_table(
        'reviews',
        sa.Column('id', sa.BigInteger(), nullable=False),
        sa.Column('appointment_id', sa.BigInteger(), nullable=False),
        sa.Column('rating', sa.SmallInteger(), nullable=False),
        sa.Column('comment', sa.String(length=1000), nullable=True),
        sa.Column('status', sa.String(length=12), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('moderated_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('moderated_by_user_id', sa.BigInteger(), nullable=True),
        sa.CheckConstraint("status IN ('pending', 'published', 'hidden')", name='ck_reviews_status'),
        sa.CheckConstraint('(moderated_at IS NULL) = (moderated_by_user_id IS NULL)', name='ck_reviews_moderation_pair'),
        sa.CheckConstraint('rating BETWEEN 1 AND 5', name='ck_reviews_rating'),
        sa.ForeignKeyConstraint(['appointment_id'], ['appointments.id'], ondelete='RESTRICT'),
        sa.ForeignKeyConstraint(['moderated_by_user_id'], ['users.id'], ondelete='RESTRICT'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('appointment_id'),
    )
    op.create_index('ix_reviews_status_created', 'reviews', ['status', 'created_at'], unique=False)


def downgrade() -> None:
    op.drop_table('reviews')
    op.drop_table('work_intervals')
    op.drop_table('barber_services')
    op.drop_table('appointments')
    op.drop_table('barber_profiles')
    op.drop_table('users')
    op.drop_table('services')
