"""API endpoints para categorías y reglas."""

from datetime import datetime, timedelta
from fastapi import APIRouter, Depends, HTTPException, Form, Query
from sqlalchemy.orm import Session
from api.security import get_current_user
from database import get_db
from models.base import RuleModel, MovementModel, CategoryModel, UserModel
from services.access import build_movement_query, get_movement_or_404, validate_category

router = APIRouter(prefix="/api/categories", tags=["categories"])


@router.get("/palette")
def get_palette(db: Session = Depends(get_db), current_user: UserModel = Depends(get_current_user)):
    """Mapa nombre → color para TODAS las categorías."""
    cats = db.query(CategoryModel).order_by(CategoryModel.name).all()
    palette: dict[str, str] = {c.name: c.color for c in cats}
    for cat in ["No clasificado", "Sin clasificar"]:
        if cat not in palette:
            palette[cat] = "#9ca3af"
    return palette


@router.get("")
def list_categories(db: Session = Depends(get_db), current_user: UserModel = Depends(get_current_user)):
    """Lista de categorías configurables."""
    cats = db.query(CategoryModel).order_by(CategoryModel.name).all()
    return [{"id": c.id, "name": c.name, "color": c.color} for c in cats]


@router.get("/active")
def list_active_categories(db: Session = Depends(get_db), current_user: UserModel = Depends(get_current_user)):
    """Lista de nombres de categoría para selects."""
    cats = db.query(CategoryModel).order_by(CategoryModel.name).all()
    return [c.name for c in cats]


@router.post("")
def create_category(
    name: str = Form(...),
    color: str = Form("#6366f1"),
    db: Session = Depends(get_db),
    current_user: UserModel = Depends(get_current_user),
):
    """Crea una categoría."""
    if not name or not name.strip():
        raise HTTPException(400, "El nombre es obligatorio")
    existing = db.query(CategoryModel).filter(
        CategoryModel.name.ilike(name.strip())
    ).first()
    if existing:
        raise HTTPException(400, "La categoría ya existe")
    cat = CategoryModel(name=name.strip(), color=color if color else "#6366f1")
    db.add(cat)
    db.commit()
    return {"id": cat.id, "name": cat.name, "color": cat.color}


@router.put("/categories/{cat_id}")
def update_category(
    cat_id: int,
    name: str = Form(""),
    color: str = Form("#6366f1"),
    db: Session = Depends(get_db),
    current_user: UserModel = Depends(get_current_user),
):
    """Actualiza nombre y color de categoría."""
    cat = db.query(CategoryModel).get(cat_id)
    if not cat:
        raise HTTPException(404, "Categoría no encontrada")
    if name and name.strip():
        cat.name = name.strip()
    cat.color = color if color else "#6366f1"
    db.commit()
    return {"id": cat.id, "name": cat.name, "color": cat.color}


@router.delete("/categories/{cat_id}")
def delete_category(cat_id: int, db: Session = Depends(get_db), current_user: UserModel = Depends(get_current_user)):
    """Elimina una categoría."""
    cat = db.query(CategoryModel).get(cat_id)
    if not cat:
        raise HTTPException(404, "Categoría no encontrada")
    used = db.query(RuleModel).filter(RuleModel.category == cat.name).count()
    if used > 0:
        raise HTTPException(400, f"La categoría tiene {used} regla(s) asociada(s)")
    used = db.query(MovementModel).filter(MovementModel.category == cat.name).count()
    if used > 0:
        raise HTTPException(400, f"La categoría tiene {used} movimiento(s) asociado(s)")
    db.delete(cat)
    db.commit()
    return {"ok": True}


@router.get("/rules")
def list_rules(db: Session = Depends(get_db), current_user: UserModel = Depends(get_current_user)):
    """Lista de reglas de categorización."""
    rules = db.query(RuleModel).order_by(RuleModel.id).all()
    return [{"id": r.id, "keyword": r.keyword, "category": r.category} for r in rules]


@router.post("/rules")
def create_rule(
    keyword: str = Form(...),
    category: str = Form(...),
    db: Session = Depends(get_db),
    current_user: UserModel = Depends(get_current_user),
):
    """Crea regla de categorización."""
    if not keyword or not category:
        raise HTTPException(400, "keyword y category son obligatorios")
    rule = RuleModel(keyword=keyword, category=category)
    db.add(rule)
    db.commit()
    return {"id": rule.id, "keyword": rule.keyword, "category": rule.category}


@router.delete("/rules/{rule_id}")
def delete_rule(rule_id: int, db: Session = Depends(get_db), current_user: UserModel = Depends(get_current_user)):
    """Elimina una regla."""
    rule = db.query(RuleModel).get(rule_id)
    if not rule:
        raise HTTPException(404, "Regla no encontrada")
    db.delete(rule)
    db.commit()
    return {"ok": True}


@router.get("/uncategorized")
def list_uncategorized(
    limit: int = 50,
    account_id: int | None = Query(None),
    db: Session = Depends(get_db),
    current_user: UserModel = Depends(get_current_user),
):
    """Movimientos sin categorizar en el alcance del usuario."""
    q = build_movement_query(db, current_user, account_id)
    moves = (
        q.filter(MovementModel.category.in_(["No clasificado", "Sin clasificar"]))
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
    auto_keyword: str = Form("", alias="auto_keyword"),
    db: Session = Depends(get_db),
    current_user: UserModel = Depends(get_current_user),
):
    """Categoriza un movimiento y opcionalmente crea una regla."""
    move = get_movement_or_404(db, current_user, movement_id)
    category = validate_category(db, category)
    move.category = category
    db.commit()

    # Auto-create rule if keyword provided
    if auto_keyword and auto_keyword.strip():
        existing = (
            db.query(RuleModel)
            .filter(RuleModel.keyword == auto_keyword.strip())
            .first()
        )
        if not existing:
            rule = RuleModel(keyword=auto_keyword.strip(), category=category)
            db.add(rule)
            db.commit()
            return {"id": move.id, "category": move.category, "rule_created": True}
    return {"id": move.id, "category": move.category, "rule_created": False}


@router.post("/reclassify")
def reclassify_all(
    days_back: int = Query(90, ge=1, le=365),
    account_id: int | None = Query(None),
    db: Session = Depends(get_db),
    current_user: UserModel = Depends(get_current_user),
):
    """
    Re-aplica reglas a los movimientos del alcance del usuario en los últimos N días.
    - Si un movimiento NO tiene categoría → si hay regla, se asigna.
      Si no hay regla → se deja como "Sin clasificar".
    - Si un movimiento YA TIENE categoría → solo se cambia si hay una
      nueva regla que coincida. NUNCA se quita una categoría manual.
    """
    cutoff = datetime.now() - timedelta(days=days_back)
    all_movements = (
        build_movement_query(db, current_user, account_id)
        .filter(MovementModel.date >= cutoff.strftime("%Y-%m-%d"))
        .all()
    )

    from services.categorizer import _check_rules

    moved = 0
    for m in all_movements:
        cat = _check_rules(db, m.description, m.hash)
        if cat:
            # Hay regla → se asigna (incluso si ya tenía otra categoría)
            if cat != m.category:
                m.category = cat
                moved += 1
        # Si no hay regla: NO se toca nada. Se respeta la categoría manual.

    db.commit()
    return {
        "reclassified": moved,
        "days_back": days_back,
        "total_checked": len(all_movements),
    }


@router.put("/movements/{movement_id}/categorize")
def recategorize_movement(
    movement_id: int,
    category: str = Form(...),
    auto_keyword: str = Form("", alias="auto_keyword"),
    db: Session = Depends(get_db),
    current_user: UserModel = Depends(get_current_user),
):
    """
    Recategoriza un movimiento (incluso si ya tenía categoría asignada).
    Opcionalmente crea una regla a partir de la descripción.
    """
    move = get_movement_or_404(db, current_user, movement_id)
    category = validate_category(db, category)

    old_category = move.category
    move.category = category
    db.commit()

    # Auto-create rule from description keyword if provided
    rule_created = False
    if auto_keyword and auto_keyword.strip():
        existing = (
            db.query(RuleModel)
            .filter(RuleModel.keyword == auto_keyword.strip())
            .first()
        )
        if not existing:
            rule = RuleModel(keyword=auto_keyword.strip(), category=category)
            db.add(rule)
            db.commit()
            rule_created = True

    return {
        "id": move.id,
        "old_category": old_category,
        "new_category": move.category,
        "rule_created": rule_created,
    }
