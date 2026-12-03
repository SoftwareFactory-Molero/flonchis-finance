"""Tests para el módulo de dashboard."""

import pytest
from unittest.mock import MagicMock, patch
from services.dashboard import get_summary


@pytest.fixture
def mock_db():
    """Mock de session de SQLAlchemy para dashboard."""
    db = MagicMock()
    return db


def _make_result(income, expenses):
    row = MagicMock()
    row.income = income
    row.expenses = expenses
    return row


def test_get_summary_returns_dict(mock_db):
    """RF: get_summary devuelve un diccionario."""
    row = MagicMock()
    row.income = 0.0
    row.expenses = 0.0
    mock_db.query.return_value.filter.return_value.filter.return_value.filter.return_value.first.return_value = row
    result = get_summary(mock_db, start_date="2026-01-01", end_date="2026-12-31")
    assert isinstance(result, dict)
    assert "income" in result
    assert "expenses" in result
    assert "savings" in result


def test_get_summary_calculates_incomes(mock_db):
    """RF: Calcula el total de ingresos correctamente."""
    row = MagicMock()
    row.income = 3000.0
    row.expenses = -500.0
    mock_db.query.return_value.filter.return_value.first.return_value = row
    result = get_summary(mock_db, start_date="2026-01-01")
    assert result["income"] == 3000.0


def test_get_summary_calculates_expenses(mock_db):
    """RF: Calcula el total de gastos (abs) correctamente."""
    row = MagicMock()
    row.income = 3000.0
    row.expenses = -500.0
    mock_db.query.return_value.filter.return_value.first.return_value = row
    result = get_summary(mock_db, start_date="2026-01-01")
    assert result["expenses"] == 500.0


def test_get_summary_calculates_savings(mock_db):
    """RF: Calcula ahorro = ingresos + gastos (negativos)."""
    row = MagicMock()
    row.income = 3000.0
    row.expenses = -500.0
    mock_db.query.return_value.filter.return_value.first.return_value = row
    result = get_summary(mock_db, start_date="2026-01-01")
    assert result["savings"] == 2500.0


def test_get_summary_with_date_filter(mock_db):
    """RF: Aplica filtro de fecha inicio."""
    row = MagicMock()
    row.income = 1000.0
    row.expenses = -200.0
    mock_db.query.return_value.filter.return_value.first.return_value = row
    get_summary(mock_db, start_date="2026-06-01")
    mock_db.query.return_value.filter.assert_called()


def test_get_summary_with_category_filter(mock_db):
    """RF: Aplica filtro de categoría."""
    row = MagicMock()
    row.income = 500.0
    row.expenses = -100.0
    mock_db.query.return_value.filter.return_value.filter.return_value.first.return_value = row
    get_summary(mock_db, category="Supermercado")
    mock_db.query.return_value.filter.assert_called()


def test_get_summary_zero_values(mock_db):
    """RF: Maneja valores nulos/zero correctamente."""
    row = MagicMock()
    row.income = 0.0
    row.expenses = 0.0
    mock_db.query.return_value.first.return_value = row
    result = get_summary(mock_db)
    assert result["income"] == 0.0
    assert result["expenses"] == 0.0
    assert result["savings"] == 0.0
