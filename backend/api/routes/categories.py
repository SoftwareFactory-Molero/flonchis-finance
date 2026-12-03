"""API endpoints para categorías y reglas."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from api.schemas import CategoryResponse

router = APIRouter(prefix="/api", tags=["categories"])

@router.get("/categories")
def list_categories(db: Session = Depends(get_db)):
    """Lista de categorías únicas usadas en movimientos."""
    from sqlalchemy import distinct
    from models.base import MovementModel
    cats = db.query(distinct(MovementModel.category)).all()
    return [c[0] for c in cats if c[0]]

@router.post("/rules")
def create_rule(keyword: str, category: str, db: Session = Depends(get_db)):
    """Crea regla de categorización."""
    from models.base import RuleModel
    rule = RuleModel(keyword=keyword, category=category)
    db.add(rule)
    db.commit()
    return {"id": rule.id, "keyword": rule.keyword, "category": rule.category}
