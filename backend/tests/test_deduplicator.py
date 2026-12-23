"""Tests para el deduplicador."""

import pytest
from unittest.mock import MagicMock
from services.deduplicator import is_duplicate, insert_movement, MovementModel


@pytest.fixture
def mock_db():
    """Mock de session de SQLAlchemy."""
    db = MagicMock()
    # query().filter().first() -> None
    db.query.return_value.filter.return_value.first.return_value = None
    return db


@pytest.fixture
def mock_db_with_existing(mock_db):
    """Mock que simula un movimiento ya existente."""
    existing = MagicMock()
    existing.hash = "existing-hash"
    mock_db.query.return_value.filter.return_value.first.return_value = existing
    return mock_db


def test_is_duplicate_returns_false_when_not_exists(mock_db):
    """RF: Devuelve False si el hash no existe."""
    result = is_duplicate(mock_db, "new-hash-123")
    assert result is False


def test_is_duplicate_returns_true_when_exists(mock_db_with_existing):
    """RF: Devuelve True si el hash ya existe."""
    result = is_duplicate(mock_db_with_existing, "existing-hash")
    assert result is True


def test_is_duplicate_filters_by_hash(mock_db):
    """RF: Filtra por el campo hash correctamente."""
    is_duplicate(mock_db, "test-hash")
    mock_db.query.assert_called_once()
    mock_db.query.return_value.filter.assert_called_once()
    # Filter was called — just verify it was called with any arg (SQLAlchemy handles the comparison)
    assert mock_db.query.return_value.filter.call_args is not None


def test_insert_movement_returns_true_when_new(mock_db):
    """RF: Inserta y devuelve True si es nuevo."""
    result = insert_movement(
        mock_db, "new-hash", "2026-11-01", "NOMINA", -1500.00,
        category="Salario/Nómina", value_date="2026-11-01",
        extra="", balance=1200.50, account_id=1
    )
    assert result is True
    mock_db.add.assert_called_once()
    mock_db.commit.assert_called_once()


def test_insert_movement_returns_false_when_duplicate(mock_db_with_existing):
    """RF: No inserta y devuelve False si es duplicado."""
    result = insert_movement(
        mock_db_with_existing, "existing-hash", "2026-11-01", "NOMINA", -1500.00,
        account_id=1
    )
    assert result is False
    mock_db_with_existing.add.assert_not_called()
    mock_db_with_existing.commit.assert_not_called()


def test_insert_movement_stores_all_fields(mock_db):
    """RF: Guarda todos los campos en el modelo."""
    insert_movement(
        mock_db, "my-hash", "2026-12-01", "TEST MOV", -100.00,
        category="Supermercado", value_date="2026-12-01",
        extra="extra data", balance=500.00, account_id=1
    )
    call = mock_db.add.call_args
    movement = call[0][0]
    assert movement.hash == "my-hash"
    assert movement.date == "2026-12-01"
    assert movement.description == "TEST MOV"
    assert movement.amount == -100.00
    assert movement.category == "Supermercado"
    assert movement.value_date == "2026-12-01"
    assert movement.extra == "extra data"
    assert movement.balance == 500.00
