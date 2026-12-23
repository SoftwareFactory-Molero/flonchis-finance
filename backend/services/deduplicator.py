"""Deduplicación por hash SHA-256."""

from sqlalchemy.orm import Session
from models.base import MovementModel
from services.csv_parser import Movement


def is_duplicate(db: Session, movement_hash: str) -> bool:
    """Verifica si un hash ya existe en la BD."""
    result = db.query(MovementModel).filter(MovementModel.hash == movement_hash).first()
    return result is not None

def insert_movement(db: Session, movement_hash: str, date: str, description: str,
                    amount: float, account_id: int,
                    category: str | None = None,
                    value_date: str | None = None, extra: str = "", balance: float | None = None) -> bool:
    """Inserta un movimiento si no existe. Devuelve True si se insertó, False si duplicado."""
    if is_duplicate(db, movement_hash):
        return False
    m = MovementModel(
        hash=movement_hash,
        date=date,
        description=description,
        amount=amount,
        category=category,
        account_id=account_id,
        value_date=value_date,
        extra=extra,
        balance=balance,
    )
    db.add(m)
    db.commit()
    return True
