"""API endpoints para categorías y reglas."""

from fastapi import APIRouter, Depends, HTTPException, Form
from sqlalchemy.orm import Session
from sqlalchemy import distinct
from database import get_db
from models.base import RuleModel, MovementModel

router = APIRouter(prefix="/api/categories", tags=["categories"])


@router.get("")
def list_categories(db: Session = Depends(get_db)):
    """Lista de categorías únicas (de reglas + movimientos)."""
    rules = db.query(RuleModel).all()
    cats = {r.category for r in rules if r.category}
    db_cats = db.query(distinct(MovementModel.category)).all()
    for c in db_cats:
        if c[0]:
            cats.add(c[0])
    return sorted(cats)


@router.get("/rules")
def list_rules(db: Session = Depends(get_db)):
    """Lista de reglas de categorización."""
    rules = db.query(RuleModel).order_by(RuleModel.id).all()
    return [{"id": r.id, "keyword": r.keyword, "category": r.category} for r in rules]


@router.post("/rules")
def create_rule(
    keyword: str = Form(...),
    category: str = Form(...),
    db: Session = Depends(get_db),
):
    """Crea regla de categorización."""
    if not keyword or not category:
        raise HTTPException(400, "keyword y category son obligatorios")
    rule = RuleModel(keyword=keyword, category=category)
    db.add(rule)
    db.commit()
    return {"id": rule.id, "keyword": rule.keyword, "category": rule.category}


@router.delete("/rules/{rule_id}")
def delete_rule(rule_id: int, db: Session = Depends(get_db)):
    """Elimina una regla."""
    rule = db.query(RuleModel).get(rule_id)
    if not rule:
        raise HTTPException(404, "Regla no encontrada")
    db.delete(rule)
    db.commit()
    return {"ok": True}


@router.get("/uncategorized")
def list_uncategorized(limit: int = 50, db: Session = Depends(get_db)):
    """Movimientos sin categorizar (No clasificado o Sin clasificar)."""
    moves = (
        db.query(MovementModel)
        .filter(MovementModel.category.in_(["No clasificado", "Sin clasificar"]))
        .order_by(MovementModel.date.desc())
        .limit(limit)
        .all()
    )
    return [
        {
            "id": m.id,
            "date": m.date,
            "description": m.description,
            "amount": m.amount,
            "category": m.category,
        }
        for m in moves
    ]


@router.post("/movements/{movement_id}/categorize")
def categorize_movement(
    movement_id: int,
    category: str = Form(...),
    db: Session = Depends(get_db),
):
    """Categoriza un movimiento individual."""
    move = db.query(MovementModel).get(movement_id)
    if not move:
        raise HTTPException(404, "Movimiento no encontrado")
    move.category = category
    db.commit()
    return {"id": move.id, "category": move.category}


@router.post("/reclassify")
def reclassify_all(db: Session = Depends(get_db)):
    """Re-aplica reglas a TODOS los movimientos sin clasificar."""
    uncategorized = (
        db.query(MovementModel)
        .filter(MovementModel.category.in_(["No clasificado", "Sin clasificado"]))
        .all()
    )
    moved = 0
    for m in uncategorized:
        # Check rules
        from services.categorizer import _check_rules, _normalize
        cat = _check_rules(db, m.description, m.hash)
        if cat and cat != m.category:
            m.category = cat
            moved += 1
        elif not cat and m.category != "Sin clasificar":
            m.category = "Sin clasificar"
            moved += 1
    db.commit()
    return {"reclassified": moved, "total_uncategorized": len(uncategorized)}
