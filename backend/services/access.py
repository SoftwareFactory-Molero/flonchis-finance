"""Autorización por cuenta y consultas compartidas de movimientos."""

from datetime import datetime

from fastapi import HTTPException
from sqlalchemy.orm import Session

from models.base import AccountModel, CategoryModel, MovementModel, UserModel
from models.base import user_account


def accessible_account_ids(db: Session, user: UserModel) -> list[int] | None:
    """None para administrador (ve todo); ids de cuentas para el resto."""
    if user.is_admin:
        return None
    return [account.id for account in user.accounts]


def accessible_accounts(db: Session, user: UserModel) -> list[AccountModel]:
    if user.is_admin:
        return db.query(AccountModel).order_by(AccountModel.id).all()
    return (
        db.query(AccountModel)
        .join(user_account, user_account.c.account_id == AccountModel.id)
        .filter(user_account.c.user_id == user.id)
        .order_by(AccountModel.id)
        .all()
    )


def ensure_account_access(db: Session, user: UserModel, account_id: int) -> None:
    """Comprueba que la cuenta existe y que el usuario puede verla."""
    account = db.get(AccountModel, account_id)
    if not account:
        raise HTTPException(404, "Cuenta no encontrada")
    if user.is_admin:
        return
    if account_id not in accessible_account_ids(db, user):
        raise HTTPException(403, "No tienes acceso a esta cuenta")


def build_movement_query(
    db: Session,
    user: UserModel,
    account_id: int | None = None,
):
    """Consulta de movimientos filtrada por el alcance del usuario."""
    if account_id is not None:
        ensure_account_access(db, user, account_id)
        return db.query(MovementModel).filter(MovementModel.account_id == account_id)

    if user.is_admin:
        return db.query(MovementModel)

    ids = accessible_account_ids(db, user)
    if not ids:
        return db.query(MovementModel).filter(MovementModel.id == -1)
    return db.query(MovementModel).filter(MovementModel.account_id.in_(ids))


def get_movement_or_404(db: Session, user: UserModel, movement_id: int) -> MovementModel:
    movement = build_movement_query(db, user).filter(MovementModel.id == movement_id).first()
    if not movement:
        raise HTTPException(404, "Movimiento no encontrado")
    return movement


def validate_date(value: str) -> str:
    try:
        datetime.strptime(value, "%Y-%m-%d")
    except (TypeError, ValueError):
        raise HTTPException(400, "Fecha inválida; usa YYYY-MM-DD")
    return value


def validate_category(db: Session, category: str | None) -> str | None:
    if category is None:
        return None
    category = category.strip()
    if not category:
        return None
    if category in ("No clasificado", "Sin clasificar"):
        return category
    exists = db.query(CategoryModel).filter(CategoryModel.name == category).first()
    if not exists:
        raise HTTPException(400, f"Categoría desconocida: {category}")
    return category