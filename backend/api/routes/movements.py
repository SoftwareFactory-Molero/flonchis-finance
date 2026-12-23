"""API de movimientos (siempre acotada a las cuentas del usuario)."""

from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy.orm import Session

from api.schemas import MovementCreate, MovementResponse, MovementUpdate
from api.security import get_current_user
from database import get_db
from models.base import MovementModel, UserModel
from services.access import (
    build_movement_query,
    ensure_account_access,
    get_movement_or_404,
    validate_category,
    validate_date,
)
from services.csv_parser import _compute_hash

router = APIRouter(prefix="/api/movements", tags=["movements"])


def _validate_optional_date(value: str | None) -> str | None:
    if value is None:
        return None
    try:
        datetime.strptime(value, "%Y-%m-%d")
    except ValueError:
        raise HTTPException(status_code=400, detail="Fecha inválida; usa YYYY-MM-DD")
    return value


def _recompute_hash_if_needed(movement: MovementModel, changes: dict) -> str:
    date = changes.get("date", movement.date)
    description = changes.get("description", movement.description)
    amount = changes.get("amount", movement.amount)
    return _compute_hash(date, description, amount)


@router.get("", response_model=list[MovementResponse])
def list_movements(
    response: Response,
    current_user: UserModel = Depends(get_current_user),
    account_id: int | None = Query(None),
    db: Session = Depends(get_db),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    search: str | None = None,
    category: str | None = None,
    start_date: str | None = None,
    end_date: str | None = None,
    sort: str = Query("date"),
    order: str = Query("desc"),
):
    """Listado paginado con filtros, acotado al usuario/cuenta."""
    q = build_movement_query(db, current_user, account_id)
    if search:
        q = q.filter(MovementModel.description.contains(search))
    if category:
        q = q.filter(MovementModel.category == category)
    if start_date:
        q = q.filter(MovementModel.date >= start_date)
    if end_date:
        q = q.filter(MovementModel.date <= end_date)

    if sort not in {"date", "amount", "description"}:
        raise HTTPException(status_code=400, detail="Orden de fecha, importe o descripción válidos")
    if order not in {"asc", "desc"}:
        raise HTTPException(status_code=400, detail="Orden asc o desc válidos")

    total = q.count()
    if sort == "date":
        order_clause = MovementModel.date.desc() if order == "desc" else MovementModel.date.asc()
    elif sort == "amount":
        order_clause = MovementModel.amount.desc() if order == "desc" else MovementModel.amount.asc()
    else:
        order_clause = MovementModel.description.desc() if order == "desc" else MovementModel.description.asc()

    rows = (
        q.order_by(order_clause, MovementModel.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    response.headers["X-Total-Count"] = str(total)
    return rows


@router.post("", response_model=MovementResponse, status_code=201)
def create_movement(
    data: MovementCreate,
    current_user: UserModel = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    validate_date(data.date)
    _validate_optional_date(data.value_date)
    category = validate_category(db, data.category)
    ensure_account_access(db, current_user, data.account_id)

    description = data.description.strip()
    if not description:
        raise HTTPException(status_code=400, detail="La descripción es obligatoria")
    hash_ = _compute_hash(data.date, description, data.amount)
    if db.query(MovementModel).filter(MovementModel.hash == hash_).first():
        raise HTTPException(status_code=409, detail="Ese movimiento ya existe")

    movement = MovementModel(
        account_id=data.account_id,
        date=data.date,
        value_date=data.value_date,
        description=description,
        extra=data.extra or "",
        amount=data.amount,
        balance=data.balance,
        category=category,
        hash=hash_,
    )
    db.add(movement)
    db.commit()
    db.refresh(movement)
    return movement


@router.put("/{movement_id}", response_model=MovementResponse)
def update_movement(
    movement_id: int,
    data: MovementUpdate,
    current_user: UserModel = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    movement = get_movement_or_404(db, current_user, movement_id)
    changes = data.model_dump(exclude_unset=True)

    if "account_id" in changes and changes["account_id"] != movement.account_id:
        ensure_account_access(db, current_user, changes["account_id"])
    if "date" in changes:
        validate_date(changes["date"])
    if "value_date" in changes:
        _validate_optional_date(changes["value_date"])
    if "description" in changes:
        description = changes["description"].strip()
        if not description:
            raise HTTPException(status_code=400, detail="La descripción es obligatoria")
        changes["description"] = description
    if "category" in changes:
        changes["category"] = validate_category(db, changes["category"])

    for field, value in changes.items():
        setattr(movement, field, value)

    new_hash = _recompute_hash_if_needed(movement, changes)
    if new_hash != movement.hash:
        exists = (
            db.query(MovementModel)
            .filter(MovementModel.hash == new_hash, MovementModel.id != movement.id)
            .first()
        )
        if exists:
            raise HTTPException(status_code=409, detail="Ese movimiento ya existe")
        movement.hash = new_hash

    db.commit()
    db.refresh(movement)
    return movement


@router.delete("/{movement_id}")
def delete_movement(
    movement_id: int,
    current_user: UserModel = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    movement = get_movement_or_404(db, current_user, movement_id)
    db.delete(movement)
    db.commit()
    return {"ok": True}


@router.put("/{movement_id}/category")
def update_category(
    movement_id: int,
    category: str = Query(...),
    current_user: UserModel = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Cambio rápido de categoría (compatibilidad con el frontend actual)."""
    movement = get_movement_or_404(db, current_user, movement_id)
    old_category = movement.category
    movement.category = validate_category(db, category)
    db.commit()
    return {
        "movement_id": movement.id,
        "old_category": old_category,
        "new_category": movement.category,
    }