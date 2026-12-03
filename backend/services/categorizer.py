"""Motor de categorización híbrida."""

import unicodedata
from sqlalchemy.orm import Session
from services.ollama_client import classify_batch
from services.deduplicator import is_duplicate, insert_movement
from services.constants import CATEGORIES

def _normalize(text: str) -> str:
    """Elimina acentos y normaliza texto para comparación (ó→o, etc.)."""
    return unicodedata.normalize("NFD", text).encode("ascii", "ignore").decode("ascii")

def _check_rules(db: Session, description: str, hash_val: str) -> str | None:
    """Comprueba reglas keyword→category."""
    from models.base import RuleModel
    rules = db.query(RuleModel).all()
    desc_normalized = _normalize(description).lower()
    for rule in rules:
        if _normalize(rule.keyword).lower() in desc_normalized:
            return rule.category
    return None

def categorize_movement(db: Session, movement) -> str:
    """Categoriza un movimiento: reglas → Ollama → No clasificado."""
    # Paso 1: Reglas deterministas
    category = _check_rules(db, movement.description, movement.hash)
    if category:
        return category

    # Paso 2: Ollama (batch)
    category = classify_batch([movement])
    if category and category in CATEGORIES:
        return category

    return "No clasificado"

def ingest_csv(db: Session, movements: list) -> dict:
    """Ingesta completa: parsea, deduplica y categoriza."""
    inserted = 0
    skipped = 0
    categorized = 0

    for m in movements:
        if is_duplicate(db, m.hash):
            skipped += 1
            continue

        category = categorize_movement(db, m)
        if category == "No clasificado":
            # No insertar en DB, flag para revisión manual
            continue

        insert_movement(db, m.hash, m.date, m.description, m.amount,
                        category=category, value_date=m.value_date,
                        extra=m.extra, balance=m.balance)
        inserted += 1
        categorized += 1

    return {"inserted": inserted, "skipped_duplicates": skipped, "categorized": categorized}
