"""Parser de CSV bancario."""

import csv
import io
from datetime import datetime


class Movement:
    """Movimiento bancario simple."""
    __slots__ = ("date", "value_date", "description", "extra", "amount", "balance", "category", "hash")

    def __init__(self, date: str, value_date: str | None, description: str,
                 extra: str, amount: float, balance: float | None):
        self.date = date
        self.value_date = value_date
        self.description = description
        self.extra = extra
        self.amount = amount
        self.balance = balance
        self.category: str | None = None
        self.hash: str = ""


def parse_csv_file(filepath: str) -> list:
    """Parsea un CSV bancario y devuelve lista de Movement objects."""
    with open(filepath, "r", encoding="utf-8") as f:
        content = f.read()
    return _parse_csv_content(content)


def parse_csv_string(content: str) -> list:
    """Parsea contenido CSV en texto y devuelve lista de Movement objects."""
    return _parse_csv_content(content)


def _parse_csv_content(content: str) -> list:
    """Parsea contenido CSV y devuelve lista de Movement objects."""
    movements = []
    reader = csv.DictReader(io.StringIO(content), delimiter=";")
    for row in reader:
        try:
            date_str = row.get("Fecha", "").strip()
            if not date_str:
                continue
            date_val = datetime.strptime(date_str, "%d/%m/%Y")
            date_normalized = date_val.strftime("%Y-%m-%d")

            value_date_str = row.get("Fecha valor", "").strip()
            value_date = None
            if value_date_str:
                value_date = datetime.strptime(value_date_str, "%d/%m/%Y").strftime("%Y-%m-%d")

            amount_str = row.get("Importe", "0").strip()
            if not amount_str:
                amount_str = "0"
            amount = float(amount_str.replace(",", "."))

            balance_str = row.get("Saldo", "").strip()
            balance = None
            if balance_str:
                balance = float(balance_str.replace(",", "."))

            movement = Movement(
                date=date_normalized,
                value_date=value_date,
                description=row.get("Movimiento", "").strip(),
                extra=(row.get("Mas datos", "") or "").strip(),
                amount=amount,
                balance=balance,
            )
            movement.hash = _compute_hash(movement.date, movement.description, movement.amount)
            movements.append(movement)
        except (ValueError, KeyError, TypeError):
            continue
    return movements


def _compute_hash(date: str, description: str, amount: float) -> str:
    import hashlib
    raw = f"{date}|{description}|{abs(amount)}"
    return hashlib.sha256(raw.encode()).hexdigest()
