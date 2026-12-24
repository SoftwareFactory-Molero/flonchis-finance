"""API de dashboard, acotada a las cuentas del usuario."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func
from sqlalchemy.orm import Session

from api.schemas import DashboardSummary
from api.security import get_current_user
from database import get_db
from models.base import MovementModel, UserModel
from services.access import build_movement_query

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


@router.get("/summary", response_model=DashboardSummary)
def get_summary(
    current_user: UserModel = Depends(get_current_user),
    account_id: int | None = Query(None),
    start_date: str | None = None,
    end_date: str | None = None,
    category: str | None = None,
    db: Session = Depends(get_db),
):
    """Resumen ingresos/gastos/ahorro para el alcance del usuario."""
    q = build_movement_query(db, current_user, account_id)
    if start_date:
        q = q.filter(MovementModel.date >= start_date)
    if end_date:
        q = q.filter(MovementModel.date <= end_date)
    if category:
        q = q.filter(MovementModel.category == category)
    rows = q.all()
    income = sum(r.amount for r in rows if r.amount > 0)
    expenses = sum(r.amount for r in rows if r.amount < 0)
    return DashboardSummary(
        income=income,
        expenses=abs(expenses),
        savings=income + expenses,
    )


@router.get("/months")
def get_months(
    current_user: UserModel = Depends(get_current_user),
    account_id: int | None = Query(None),
    db: Session = Depends(get_db),
):
    """Meses con movimientos para el alcance del usuario, del más reciente al más antiguo."""
    q = build_movement_query(db, current_user, account_id)
    month = func.substr(MovementModel.date, 1, 7).label("month")
    rows = q.with_entities(month).distinct().order_by(month.desc()).all()
    return {"months": [row[0] for row in rows]}


@router.get("/by-category")
def by_category(
    current_user: UserModel = Depends(get_current_user),
    account_id: int | None = Query(None),
    start_date: str | None = None,
    end_date: str | None = None,
    db: Session = Depends(get_db),
):
    """Agregado de totales por categoría para el alcance del usuario."""
    base = build_movement_query(db, current_user, account_id).subquery()
    q = (
        db.query(
            base.c.category,
            func.count(base.c.id).label("count"),
            func.sum(base.c.amount).label("total"),
        )
        .select_from(base)
    )
    if start_date:
        q = q.filter(base.c.date >= start_date)
    if end_date:
        q = q.filter(base.c.date <= end_date)
    results = q.group_by(base.c.category).all()
    return [
        {"category": row[0], "count": row[1], "total": float(row[2])}
        for row in results
        if row[0]
    ]