"""Regla de categorización."""

from dataclasses import dataclass

@dataclass
class Rule:
    id: int | None = None
    keyword: str = ""      # texto que buscar en descripción
    category: str = ""
