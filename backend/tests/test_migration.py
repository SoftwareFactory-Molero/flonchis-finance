"""Tests de migración de bases de datos heredadas."""

from sqlalchemy import func, select

import services.migrate as migrate
from models.base import AccountModel, MovementModel, UserModel, user_account


def _hash(date: str, description: str, amount: float) -> str:
    import hashlib

    return hashlib.sha256(f"{date}|{description}|{abs(amount)}".encode()).hexdigest()


def test_migration_deduplicates_legacy_empty_hash_and_creates_admin(
    db_engine, session_factory, monkeypatch
):
    db = session_factory()
    try:
        default = AccountModel(name="Cuenta principal")
        db.add(default)
        db.flush()

        duplicate_a = MovementModel(
            account_id=default.id,
            date="2026-11-20",
            description="MERCADONA",
            amount=-58.95,
            category="Supermercado",
            hash="",  # fila legacy
        )
        duplicate_b = MovementModel(
            account_id=default.id,
            date="2026-11-20",
            description="MERCADONA",
            amount=-58.95,
            category="Supermercado",
            hash=_hash("2026-11-20", "MERCADONA", -58.95),
        )
        unique = MovementModel(
            account_id=default.id,
            date="2026-11-21",
            description="OTRO COMPRA",
            amount=-9.99,
            category="Supermercado",
            hash=_hash("2026-11-21", "OTRO COMPRA", -9.99),
        )
        db.add_all([duplicate_a, duplicate_b, unique])
        db.commit()
        duplicate_a_id = duplicate_a.id
        default_id = default.id
    finally:
        db.close()

    monkeypatch.setenv("ADMIN_EMAIL", "migrate-admin@test.local")
    monkeypatch.setenv("ADMIN_PASSWORD", "migrate12345")
    monkeypatch.setattr(migrate, "SessionLocal", session_factory)

    migrate.run_migrations()

    db = session_factory()
    try:
        duplicates = (
            db.query(MovementModel)
            .filter(MovementModel.description == "MERCADONA")
            .all()
        )
        assert len(duplicates) == 1
        assert duplicates[0].hash != ""
        assert all(m.account_id == default_id for m in db.query(MovementModel).all())

        admin = db.query(UserModel).filter(UserModel.email == "migrate-admin@test.local").first()
        assert admin is not None
        assert admin.is_admin and admin.is_active
        linked = db.execute(
            select(func.count())
            .select_from(user_account)
            .where(user_account.c.user_id == admin.id, user_account.c.account_id == default_id)
        ).scalar()
        assert linked == 1
    finally:
        db.close()