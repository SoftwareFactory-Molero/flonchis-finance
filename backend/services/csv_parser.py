"""Parser de CSV bancario."""

import csv
from datetime import datetime
from models.movement import Movement

def parse_csv_file(filepath: str) -> list[Movement]:
    """Parsea un CSV bancario y devuelve lista de Movement."""
    movements = []
    with open(filepath, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f, delimiter=";")
        for row in reader:
            try:
                # Parsear fecha DD/MM/YYYY
                date_str = row.get("Fecha", "").strip()
                date_val = datetime.strptime(date_str, "%d/%m/%Y")
                date_normalized = date_val.strftime("%Y-%m-%d")

                # Parsear valor DD/MM/YYYY o vacío
                value_date_str = row.get("Fecha valor", "").strip()
                value_date = None
                if value_date_str:
                    value_date = datetime.strptime(value_date_str, "%d/%m/%Y").strftime("%Y-%m-%d")

                # Parsear importe (coma decimal)
                amount_str = row.get("Importe", "0").strip().replace(",", ".")
                amount = float(amount_str)

                # Saldo
                balance_str = row.get("Saldo", "").strip()
                balance = None
                if balance_str:
                    balance = float(balance_str.replace(",", "."))

                movement = Movement(
                    date=date_normalized,
                    value_date=value_date,
                    description=row.get("Movimiento", "").strip(),
                    extra=row.get("Mas datos", "").strip(),
                    amount=amount,
                    balance=balance,
                )
                movement.hash = _compute_hash(movement.date, movement.description, movement.amount)
                movements.append(movement)
            except (ValueError, KeyError):
                continue  # Saltar filas malformed
    return movements

def _compute_hash(date: str, description: str, amount: float) -> str:
    import hashlib
    raw = f"{date}|{description}|{abs(amount)}"
    return hashlib.sha256(raw.encode()).hexdigest()
