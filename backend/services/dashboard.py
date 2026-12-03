"""Agregaciones para dashboard."""

from sqlalchemy import func
from sqlalchemy.orm import Session
from datetime import datetime

def get_summary(db: Session, start_date: str | None = None, end_date: str | None = None,
                category: str | None = None):
    """Calcula ingresos, gastos y ahorro neto."""
    from models.base import MovementModel
    q = db.query(
        func.sum(MovementModel.amount).label("total_amount"),
        func.sum(func.case((MovementModel.amount > 0, MovementModel.amount))).label("income"),
        func.sum(func.case((MovementModel.amount < 0, MovementModel.amount))).label("expenses"),
    )
    if start_date:
        q = q.filter(MovementModel.date >= start_date)
    if end_date:
        q = q.filter(MovementModel.date <= end_date)
    if category:
        q = q.filter(MovementModel.category == category)
    result = q.first()
    return {
        "income": float(result.income or 0),
        "expenses": abs(float(result.expenses or 0)),
        "savings": float((result.income or 0) + (result.expenses or 0)),
    }
