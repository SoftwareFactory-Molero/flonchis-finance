"""Migración esencial de la base de datos y arranque del administrador.

La app no usa Alembic; esta función es idempotente y se ejecuta en cada arranque:

- añade `movements.account_id` si no existe (bases antiguas),
- crea "Cuenta principal" y asigna los movimientos huérfanos,
- repara hashes vacíos y elimina duplicados exactos heredados (filas sin hash),
- crea/activa el administrador desde ADMIN_EMAIL/ADMIN_PASSWORD si no hay activo.
"""

import logging
import os

from sqlalchemy import func, or_, select, text
from sqlalchemy.orm import Session

from database import SessionLocal
from models.base import AccountModel, MovementModel, UserModel
from services.passwords import hash_password

logger = logging.getLogger(__name__)

DEFAULT_ACCOUNT_NAME = "Cuenta principal"


def _ensure_account_column(db: Session) -> None:
    columns = {row[1] for row in db.execute(text("PRAGMA table_info(movements)")).fetchall()}
    if "account_id" not in columns:
        db.execute(text("ALTER TABLE movements ADD COLUMN account_id INTEGER"))
        logger.info("Migración: añadida columna movements.account_id")


def _ensure_indexes(db: Session) -> None:
    db.execute(text("CREATE INDEX IF NOT EXISTS ix_movements_account_id ON movements(account_id)"))
    db.execute(text("CREATE INDEX IF NOT EXISTS ix_movements_date ON movements(date)"))


def _default_account(db: Session) -> AccountModel:
    account = db.query(AccountModel).filter(AccountModel.name == DEFAULT_ACCOUNT_NAME).first()
    if account:
        return account
    if db.query(AccountModel).count() == 0:
        account = AccountModel(name=DEFAULT_ACCOUNT_NAME)
        db.add(account)
        db.flush()
        logger.info("Migración: creada cuenta inicial '%s'", account.name)
        return account
    account = db.query(AccountModel).order_by(AccountModel.id).first()
    logger.info("Migración: no hay cuenta '%s'; usando la primera (%s)", DEFAULT_ACCOUNT_NAME, account.name)
    return account


def _backfill_accounts(db: Session, default_id: int) -> None:
    count = (
        db.query(MovementModel)
        .filter(MovementModel.account_id.is_(None))
        .update({MovementModel.account_id: default_id})
    )
    if count:
        logger.info("Migración: asignados %d movimientos a la cuenta %s", count, default_id)


def _repair_hashes_and_duplicates(db: Session) -> None:
    # Duplicados exactos por fecha/descripción/importe. Solo se elimina la copia
    # sin hash (heredada) o, si todas lo tienen, la más antigua. No tocamos
    # duplicados con hashes distintos: podrían ser movimientos legítimos.
    duplicates = db.execute(
        select(
            MovementModel.id,
            MovementModel.date,
            MovementModel.description,
            MovementModel.amount,
        )
        .group_by(
            MovementModel.date,
            MovementModel.description,
            MovementModel.amount,
        )
        .having(func.count() > 1)
    ).all()

    deleted = 0
    for _id, date, description, amount in duplicates:
        rows = (
            db.query(MovementModel)
            .filter(
                MovementModel.date == date,
                MovementModel.description == description,
                MovementModel.amount == amount,
            )
            .order_by(MovementModel.id)
            .all()
        )
        if len(rows) < 2:
            continue
        with_hash = [m for m in rows if m.hash]
        if with_hash:
            keep = with_hash[-1]
            remove = [m for m in rows if m.id != keep.id and not m.hash]
        else:
            keep = rows[-1]
            remove = [m for m in rows[:-1] if not m.hash]
        for movement in remove:
            db.delete(movement)
            deleted += 1
    if deleted:
        db.flush()
        logger.info("Migración: eliminados %d duplicados heredados sin hash", deleted)

    # Repara hashes vacíos que no colisionen.
    repaired = 0
    for movement in db.query(MovementModel).filter(
        or_(MovementModel.hash == "", MovementModel.hash.is_(None))
    ).all():
        new_hash = movement.compute_hash(movement.date, movement.description, movement.amount)
        if movement.hash == new_hash:
            continue
        exists = db.query(MovementModel.id).filter(
            MovementModel.hash == new_hash, MovementModel.id != movement.id
        ).first()
        if exists:
            logger.warning(
                "Migración: no se pudo reparar el hash del movimiento %s (colisión)",
                movement.id,
            )
            continue
        movement.hash = new_hash
        repaired += 1
    if repaired:
        db.flush()
        logger.info("Migración: reparados %d hashes vacíos", repaired)


def _link_admin_to_all_accounts(db: Session, admin: UserModel) -> None:
    existing = {account.id for account in admin.accounts}
    for account in db.query(AccountModel).all():
        if account.id not in existing:
            admin.accounts.append(account)


def _ensure_admin(db: Session) -> None:
    admin = db.query(UserModel).filter(UserModel.is_admin, UserModel.is_active).first()
    if admin:
        _link_admin_to_all_accounts(db, admin)
        db.commit()
        return

    email = os.getenv("ADMIN_EMAIL", "").strip().lower()
    password = os.getenv("ADMIN_PASSWORD", "")
    if not email or not password:
        logger.warning(
            "No hay ningún administrador activo y no están definidos ADMIN_EMAIL/ADMIN_PASSWORD"
        )
        return
    if len(password) < 8:
        logger.error("ADMIN_PASSWORD debe tener al menos 8 caracteres; no se creó el administrador")
        return

    user = db.query(UserModel).filter(UserModel.email == email).first()
    if user is None:
        user = UserModel(
            email=email,
            display_name="Administrador",
            password_hash=hash_password(password),
            is_admin=True,
            is_active=True,
        )
        db.add(user)
        db.flush()
        logger.info("Migración: creado administrador %s", email)
    else:
        user.is_admin = True
        user.is_active = True
        user.password_hash = hash_password(password)
        logger.info("Migración: activado/administrador actualizado %s", email)

    _link_admin_to_all_accounts(db, user)
    db.commit()


def run_migrations() -> None:
    db = SessionLocal()
    try:
        _ensure_account_column(db)
        _ensure_indexes(db)
        default = _default_account(db)
        db.flush()
        _backfill_accounts(db, default.id)
        _repair_hashes_and_duplicates(db)
        _ensure_admin(db)
        db.commit()
        logger.info("Migración completada")
    except Exception:
        db.rollback()
        logger.exception("Fallo la migración de base de datos")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    run_migrations()