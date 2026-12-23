"""Administración de usuarios y cuentas (solo administradores)."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from api.schemas import (
    AccountCreate,
    AccountUpdate,
    AccountWithCounts,
    UserCreate,
    UserUpdate,
)
from api.security import get_current_admin, public_user
from database import get_db
from models.base import (
    AccountModel,
    MovementModel,
    SessionModel,
    UserModel,
    user_account,
)
from services.passwords import hash_password

router = APIRouter(prefix="/api/admin", tags=["admin"])


def _active_admins(db: Session) -> int:
    return (
        db.query(UserModel)
        .filter(UserModel.is_admin, UserModel.is_active)
        .count()
    )


def _account_counts(db: Session, account: AccountModel) -> AccountWithCounts:
    users = db.execute(
        select(func.count()).select_from(user_account).where(
            user_account.c.account_id == account.id
        )
    ).scalar()
    movements = (
        db.query(MovementModel)
        .filter(MovementModel.account_id == account.id)
        .count()
    )
    return AccountWithCounts(
        id=account.id,
        name=account.name,
        user_count=int(users or 0),
        movement_count=movements,
    )


def _replace_accounts(user: UserModel, account_ids: list[int], db: Session) -> None:
    unique_ids = list(dict.fromkeys(account_ids))
    if not unique_ids:
        raise HTTPException(status_code=400, detail="El usuario debe tener al menos una cuenta")
    accounts = db.query(AccountModel).filter(AccountModel.id.in_(unique_ids)).all()
    if len(accounts) != len(unique_ids):
        raise HTTPException(status_code=400, detail="Una o más cuentas no existen")
    user.accounts = accounts


def _create_user(db: Session, data: UserCreate) -> dict:
    if db.query(UserModel).filter(UserModel.email == data.email).first():
        raise HTTPException(status_code=400, detail="Ya existe un usuario con ese email")
    user = UserModel(
        email=data.email,
        display_name=data.display_name.strip(),
        password_hash=hash_password(data.password),
        is_admin=data.is_admin,
        is_active=True,
    )
    db.add(user)
    try:
        db.flush()
        _replace_accounts(user, data.account_ids, db)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail="No se pudo crear el usuario")
    return public_user(user, db)


@router.get("/users")
def list_users(current_user: UserModel = Depends(get_current_admin), db: Session = Depends(get_db)):
    users = db.query(UserModel).order_by(UserModel.id).all()
    return [public_user(user, db) for user in users]


@router.post("/users", status_code=201)
def create_user(data: UserCreate, db: Session = Depends(get_db),
               current_user: UserModel = Depends(get_current_admin)):
    return _create_user(db, data)


@router.patch("/users/{user_id}")
def update_user(user_id: int, data: UserUpdate, db: Session = Depends(get_db),
               current_user: UserModel = Depends(get_current_admin)):
    user = db.get(UserModel, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")

    is_active_admin = bool(user.is_admin and user.is_active)
    if is_active_admin and _active_admins(db) <= 1:
        if data.is_active is False or data.is_admin is False:
            raise HTTPException(
                status_code=400,
                detail="Debe existir al menos un administrador activo",
            )

    if data.email is not None and data.email != user.email:
        if db.query(UserModel).filter(UserModel.email == data.email).first():
            raise HTTPException(status_code=400, detail="Ya existe un usuario con ese email")
        user.email = data.email

    if data.display_name is not None:
        user.display_name = data.display_name.strip()

    if data.password is not None:
        user.password_hash = hash_password(data.password)
        # Cambiar la contraseña cierra las sesiones abiertas del usuario.
        db.execute(SessionModel.__table__.delete().where(SessionModel.__table__.c.user_id == user.id))
    if data.account_ids is not None:
        _replace_accounts(user, data.account_ids, db)

    if data.is_admin is not None:
        user.is_admin = data.is_admin
    if data.is_active is not None:
        user.is_active = data.is_active
        if not data.is_active:
            db.execute(SessionModel.__table__.delete().where(SessionModel.__table__.c.user_id == user.id))

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail="No se pudo actualizar el usuario")
    return public_user(user, db)


@router.delete("/users/{user_id}")
def delete_user(user_id: int, db: Session = Depends(get_db),
               current_user: UserModel = Depends(get_current_admin)):
    if user_id == current_user.id:
        raise HTTPException(status_code=400, detail="No puedes borrar tu propio usuario")
    user = db.get(UserModel, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")
    if user.is_admin and user.is_active and _active_admins(db) <= 1:
        raise HTTPException(status_code=400, detail="Debe existir al menos un administrador activo")

    db.execute(user_account.delete().where(user_account.c.user_id == user.id))
    db.execute(SessionModel.__table__.delete().where(SessionModel.__table__.c.user_id == user.id))
    db.delete(user)
    db.commit()

    orphaned = []
    for account in db.query(AccountModel).order_by(AccountModel.id).all():
        linked = db.execute(
            select(func.count()).select_from(user_account).where(
                user_account.c.account_id == account.id
            )
        ).scalar()
        if not linked:
            orphaned.append({"id": account.id, "name": account.name})
    return {"ok": True, "orphaned_accounts": orphaned}


@router.get("/accounts")
def list_accounts(current_user: UserModel = Depends(get_current_admin),
                 db: Session = Depends(get_db)):
    return [_account_counts(db, account) for account in db.query(AccountModel).order_by(AccountModel.id).all()]


@router.post("/accounts", status_code=201)
def create_account(data: AccountCreate, db: Session = Depends(get_db),
                  current_user: UserModel = Depends(get_current_admin)):
    name = data.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="El nombre es obligatorio")
    if db.query(AccountModel).filter(AccountModel.name == name).first():
        raise HTTPException(status_code=400, detail="Ya existe una cuenta con ese nombre")
    account = AccountModel(name=name)
    db.add(account)
    db.commit()
    return _account_counts(db, account)


@router.patch("/accounts/{account_id}")
def update_account(account_id: int, data: AccountUpdate, db: Session = Depends(get_db),
                  current_user: UserModel = Depends(get_current_admin)):
    account = db.get(AccountModel, account_id)
    if not account:
        raise HTTPException(status_code=404, detail="Cuenta no encontrada")
    name = data.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="El nombre es obligatorio")
    if db.query(AccountModel).filter(AccountModel.name == name, AccountModel.id != account_id).first():
        raise HTTPException(status_code=400, detail="Ya existe una cuenta con ese nombre")
    account.name = name
    db.commit()
    return _account_counts(db, account)


@router.delete("/accounts/{account_id}")
def delete_account(account_id: int, db: Session = Depends(get_db),
                  current_user: UserModel = Depends(get_current_admin)):
    account = db.get(AccountModel, account_id)
    if not account:
        raise HTTPException(status_code=404, detail="Cuenta no encontrada")
    movements = db.query(MovementModel).filter(MovementModel.account_id == account_id).count()
    if movements:
        raise HTTPException(
            status_code=409,
            detail=f"No se puede eliminar: tiene {movements} movimiento(s)",
        )
    linked = db.execute(
        select(func.count()).select_from(user_account).where(
            user_account.c.account_id == account_id
        )
    ).scalar()
    if linked:
        raise HTTPException(
            status_code=409,
            detail="Asigna o borra antes a los usuarios de esta cuenta",
        )
    db.delete(account)
    db.commit()
    return {"ok": True}