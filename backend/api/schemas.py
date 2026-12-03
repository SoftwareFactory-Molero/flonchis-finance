"""Schemas Pydantic."""

from pydantic import BaseModel
from datetime import datetime

class MovementCreate(BaseModel):
    date: str
    description: str
    amount: float
    category: str | None = None
    value_date: str | None = None
    extra: str = ""
    balance: float | None = None

class MovementResponse(BaseModel):
    id: int
    date: str
    description: str
    amount: float
    category: str | None
    hash: str
    class Config:
        from_attributes = True

class IngestResult(BaseModel):
    inserted: int
    skipped_duplicates: int
    categorized: int
    errors: int

class DashboardSummary(BaseModel):
    income: float
    expenses: float
    savings: float

class CategoryResponse(BaseModel):
    id: int | None = None
    keyword: str
    category: str
