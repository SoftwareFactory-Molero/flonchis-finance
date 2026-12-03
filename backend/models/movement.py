"""Movimiento bancario."""

from dataclasses import dataclass, field

@dataclass
class Movement:
    date: str              # DD/MM/YYYY
    value_date: str | None # DD/MM/YYYY or None
    description: str       # "Movimiento"
    extra: str             # "Mas datos"
    amount: float
    balance: float | None
    category: str | None = None
    hash: str = ""
