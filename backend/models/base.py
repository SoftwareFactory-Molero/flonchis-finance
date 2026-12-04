"""Models base + Movement + Rule mapped tables."""

import hashlib
from sqlalchemy import Column, Integer, String, Float, DateTime, func
from sqlalchemy.orm import Mapped, mapped_column
from database import Base

class MovementModel(Base):
    __tablename__ = "movements"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    date: Mapped[str] = mapped_column(String, nullable=False)
    value_date: Mapped[str | None] = mapped_column(String, nullable=True)
    description: Mapped[str] = mapped_column(String, nullable=False)
    extra: Mapped[str | None] = mapped_column(String, nullable=True)
    amount: Mapped[float] = mapped_column(Float, nullable=False)
    balance: Mapped[float | None] = mapped_column(Float, nullable=True)
    category: Mapped[str | None] = mapped_column(String, nullable=True)
    hash: Mapped[str] = mapped_column(String, unique=True, nullable=False)
    created_at: Mapped[str | None] = mapped_column(DateTime, server_default=func.now())

    def compute_hash(self, date: str, description: str, amount: float) -> str:
        raw = f"{date}|{description}|{abs(amount)}"
        return hashlib.sha256(raw.encode()).hexdigest()

class RuleModel(Base):
    __tablename__ = "rules"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    keyword: Mapped[str] = mapped_column(String, nullable=False)
    category: Mapped[str] = mapped_column(String, nullable=False)
    created_at: Mapped[str | None] = mapped_column(DateTime, server_default=func.now())

class CategoryModel(Base):
    __tablename__ = "categories"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String, unique=True, nullable=False)
    color: Mapped[str] = mapped_column(String, default="#6366f1")
    created_at: Mapped[str | None] = mapped_column(DateTime, server_default=func.now())
