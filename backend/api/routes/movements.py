"""API endpoints para movimientos."""

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from database import get_db
from api.schemas import MovementResponse, MovementCreate

router = APIRouter(prefix="/api/movements", tags=["movements"])

@router.get("", response_model=list[MovementResponse])
def list_movements(
    db: Session = Depends(get_db),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    search: str | None = None,
    category: str | None = None,
    start_date: str | None = None,
    end_date: str | None = None,
):
    """Listado paginado con filtros."""
    from models.base import MovementModel
    q = db.query(MovementModel)
    if search:
        q = q.filter(MovementModel.description.contains(search))
    if category:
        q = q.filter(MovementModel.category == category)
    if start_date:
        q = q.filter(MovementModel.date >= start_date)
    if end_date:
        q = q.filter(MovementModel.date <= end_date)
    movements = q.order_by(MovementModel.date.desc()).offset((page-1)*page_size).limit(page_size).all()
    return movements

@router.put("/{movement_id}/category")
def update_category(movement_id: int, category: str, db: Session = Depends(get_db)):
    """Cambia la categoría de un movimiento."""
    from models.base import MovementModel
    m = db.query(MovementModel).filter(MovementModel.id == movement_id).first()
    if not m:
        raise HTTPException(404, "Movement not found")
    old_category = m.category
    m.category = category
    db.commit()
    return {"movement_id": movement_id, "old_category": old_category, "new_category": category}
