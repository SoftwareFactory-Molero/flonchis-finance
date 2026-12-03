"""Motor de categorización híbrida."""

from sqlalchemy.orm import Session
from services.ollama_client import classify_batch
from services.deduplicator import is_duplicate, insert_movement

# Categorías fijas (RF)
CATEGORIES = [
    "Salario/Nómina", "Freelance", "Intereses", "Dividendos", "Devoluciones",
    "Supermercado", "Restauración", "Delivery", "Cafeterías",
    "Gasolina/Combustible", "Transporte público", "Taxi/VTC", "Parking", "Peajes",
    "Alquiler/Hipoteca", "Electricidad", "Gas", "Agua", "Internet", "Teléfono",
    "Seguros hogar", "Mantenimiento",
    "Farmacia", "Médicos/Dentistas", "Óptica", "Gimnasio", "Seguros salud",
    "Cine/Teatro", "Streaming", "Videojuegos", "Deportes",
    "Viajes/Alojamiento", "Vuelos", "Restaurantes especiales",
    "Ropa/Zapatos", "Electrónica", "Libros", "Regalos", "Decoración",
    "Suscripciones", "Profesionales", "Educación/Cursos",
    "Comisiones bancarias", "Impuestos", "Inversiones", "Retiros ATM",
    "Transferencias (entrada)", "Transferencias (salida)", "No clasificado",
]

def _check_rules(db: Session, description: str, hash_val: str) -> str | None:
    """Comprueba reglas keyword→category."""
    from models.base import RuleModel
    rules = db.query(RuleModel).all()
    desc_lower = description.lower()
    for rule in rules:
        if rule.keyword.lower() in desc_lower:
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
