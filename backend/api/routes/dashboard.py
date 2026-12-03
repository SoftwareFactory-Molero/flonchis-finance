"""API endpoints para dashboard."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from database import get_db
from api.schemas import DashboardSummary

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])

@router.get("/summary", response_model=DashboardSummary)
def get_summary(
    start_date: str | None = None,
    end_date: str | None = None,
    category: str | None = None,
    db: Session = Depends(get_db),
):
    """Resumen ingresos/gastos/ahorro."""
    from models.base import MovementModel
    q = db.query(MovementModel)
    if start_date:
        q = q.filter(MovementModel.date >= start_date)
    if end_date:
        q = q.filter(MovementModel.date <= end_date)
    if category:
        q = q.filter(MovementModel.category == category)
    rows = q.all()
    income = sum(r.amount for r in rows if r.amount > 0)
    expenses = sum(r.amount for r in rows if r.amount < 0)
    return DashboardSummary(income=income, expenses=abs(expenses), savings=income + expenses)

@router.get("/by-category")
def by_category(
    start_date: str | None = None,
    end_date: str | None = None,
    db: Session = Depends(get_db),
):
    """Agregado de totales por categoría."""
    from sqlalchemy import func
    from models.base import MovementModel
    q = db.query(
        MovementModel.category,
        func.count(MovementModel.id).label("count"),
        func.sum(MovementModel.amount).label("total"),
    )
    if start_date:
        q = q.filter(MovementModel.date >= start_date)
    if end_date:
        q = q.filter(MovementModel.date <= end_date)
    results = q.group_by(MovementModel.category).all()
    return [{"category": r[0], "count": r[1], "total": float(r[2])} for r in results if r[0]]
