"""Tests para el motor de categorización."""

import pytest
from unittest.mock import MagicMock, patch
from services.categorizer import (
    categorize_movement,
    ingest_csv,
    CATEGORIES,
)
from models.movement import Movement


@pytest.fixture
def sample_movements():
    """Movimientos de prueba."""
    return [
        Movement(date="2026-11-01", value_date="2026-11-01", description="NOMINA EMPRESA", extra="", amount=1500.00, balance=1500.00),
        Movement(date="2026-11-02", value_date="2026-11-02", description="CARREFOUR SUPERMERCADO", extra="", amount=-45.30, balance=1454.70),
        Movement(date="2026-11-03", value_date="2026-11-03", description="NETFLIX COMERCIO", extra="", amount=-17.99, balance=1436.71),
        Movement(date="2026-11-04", value_date=None, description="COMISION MANTENIMIENTO", extra="", amount=-3.50, balance=1433.21),
        Movement(date="2026-11-05", value_date=None, description="ALGO DESCONOCIDO XQ9Z", extra="", amount=-25.00, balance=1408.21),
    ]


@pytest.fixture
def mock_db_with_rules():
    """Mock con reglas predefinidas."""
    from models.base import RuleModel
    db = MagicMock()

    # Regla: "nómina" → "Salario/Nómina"
    rule1 = MagicMock()
    rule1.keyword = "nomina"  # sin acento para match con banco
    rule1.category = "Salario/Nómina"

    # Regla: "CARREFOUR" → "Supermercado"
    rule2 = MagicMock()
    rule2.keyword = "carrefour"
    rule2.category = "Supermercado"

    # Regla: "NETFLIX" → "Streaming"
    rule3 = MagicMock()
    rule3.keyword = "netflix"
    rule3.category = "Streaming"

    # Regla: "COMISION" → "Comisiones bancarias"
    rule4 = MagicMock()
    rule4.keyword = "comision"
    rule4.category = "Comisiones bancarias"

    db.query.return_value.all.return_value = [rule1, rule2, rule3, rule4]
    # Sin duplicados
    db.query.return_value.filter.return_value.first.return_value = None
    return db


def test_categorize_with_rule_applies_rule(mock_db_with_rules, sample_movements):
    """RF: Se aplica la regla keyword→category."""
    result = categorize_movement(mock_db_with_rules, sample_movements[0])  # NOMINA
    assert result == "Salario/Nómina"


def test_categorize_with_rule_applies_rule_carrefour(mock_db_with_rules, sample_movements):
    """RF: La regla funciona con match parcial en descripción."""
    result = categorize_movement(mock_db_with_rules, sample_movements[1])  # CARREFOUR
    assert result == "Supermercado"


def test_categorize_with_rule_applies_rule_netflix(mock_db_with_rules, sample_movements):
    """RF: La regla funciona con match parcial."""
    result = categorize_movement(mock_db_with_rules, sample_movements[2])  # NETFLIX
    assert result == "Streaming"


def test_categorize_no_rule_calls_ollama(mock_db_with_rules, sample_movements):
    """RF: Si no hay regla, se llama a Ollama."""
    with patch("services.categorizer.classify_batch") as mock_ollama:
        mock_ollama.return_value = "Supermercado"
        result = categorize_movement(mock_db_with_rules, sample_movements[4])
        mock_ollama.assert_called_once()
        assert mock_ollama.call_count == 1


def test_categorize_ollama_returns_no_classified(mock_db_with_rules, sample_movements):
    """RF: Si Ollama falla, se marca como No clasificado."""
    with patch("services.categorizer.classify_batch") as mock_ollama:
        mock_ollama.return_value = "No clasificado"
        result = categorize_movement(mock_db_with_rules, sample_movements[4])
        assert result == "No clasificado"


def test_categorize_all_categories_are_valid():
    """RF: Todas las categorías de la lista están formateadas correctamente."""
    for cat in CATEGORIES:
        assert isinstance(cat, str)
        assert len(cat) > 0  # Ninguna vacía


def test_categorize_no_duplicate_categories():
    """RF: No hay categorías duplicadas en la lista."""
    assert len(CATEGORIES) == len(set(CATEGORIES))


def test_ingest_csv_inserts_and_categorizes(mock_db_with_rules, sample_movements):
    """RF: ingest_csv inserta, deduplica y categoriza."""
    with patch("services.categorizer.classify_batch") as mock_ollama:
        mock_ollama.return_value = "Deportes"
        result = ingest_csv(mock_db_with_rules, sample_movements, account_id=1)
    assert "inserted" in result
    assert "skipped_duplicates" in result
    assert "categorized" in result
    assert result["inserted"] > 0  # Los que tienen categoría se insertan


def test_ingest_csv_inserts_unclassified_for_review(mock_db_with_rules, sample_movements):
    """RF: ingest_csv guarda los 'No clasificado' para revisión manual."""
    with patch("services.categorizer.classify_batch") as mock_ollama:
        mock_ollama.return_value = "No clasificado"
        result = ingest_csv(mock_db_with_rules, sample_movements, account_id=1)
    # Los 4 primeros se categorizan por reglas; el 5º queda 'No clasificado'
    # y debe guardarse para que aparezca en la lista de pendientes.
    assert result["inserted"] == 5
    assert result["categorized"] == 5
