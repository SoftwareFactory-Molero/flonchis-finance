"""Models base + Movement + Rule mapped tables."""

import hashlib
from sqlalchemy import Column, Integer, String, Float, DateTime, func
from database import Base

class MovementModel(Base):
    __tablename__ = "movements"

    id = Column(Integer, primary_key=True, autoincrement=True)
    date = Column(String, nullable=False)
    value_date = Column(String, nullable=True)
    description = Column(String, nullable=False)
    extra = Column(String, nullable=True)
    amount = Column(Float, nullable=False)
    balance = Column(Float, nullable=True)
    category = Column(String, nullable=True)
    hash = Column(String, unique=True, nullable=False)
    created_at = Column(DateTime, server_default=func.now())

    def compute_hash(self, date: str, description: str, amount: float) -> str:
        raw = f"{date}|{description}|{abs(amount)}"
        return hashlib.sha256(raw.encode()).hexdigest()

class RuleModel(Base):
    __tablename__ = "rules"

    id = Column(Integer, primary_key=True, autoincrement=True)
    keyword = Column(String, nullable=False)
    category = Column(String, nullable=False)
    created_at = Column(DateTime, server_default=func.now())
