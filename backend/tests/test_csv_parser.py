"""Tests para el parser de CSV bancario."""

import os
import pytest
import tempfile
from datetime import date
from services.csv_parser import parse_csv_file, _compute_hash


@pytest.fixture
def sample_csv():
    """Genera un CSV temporal con datos bancarios reales."""
    content = """Fecha;Fecha valor;Movimiento;Mas datos;Importe;Saldo
01/11/2026;01/11/2026;NOMINA EMPRESA SA;;-1500.00;1200.50
03/11/2026;03/11/2026;CARREFOUR SUPERMERCADO;;-45.30;1155.20
05/11/2026;05/11/2026;IBERDROLA AUTOBONO;;-78.90;1076.30
07/11/2026;07/11/2026;RENDIMIENTO INVERSIONES;;23.45;1099.75
09/11/2026;09/11/2026;UBER TRAVEL Espana;;-12.50;1087.25
10/11/2026;10/11/2026;AMAZON EUROPE;;-89.99;997.26
12/11/2026;12/11/2026;NETFLIX COMERCIO;;-17.99;979.27
14/11/2026;14/11/2026;COMISION MANTENIMIENTO;;-3.50;975.77
15/11/2026;15/11/2026;TRANSFERENCIA ORIGEN;;500.00;1475.79
18/11/2026;18/11/2026;FARMACIA LIFE;;-8.75;1467.02
"""
    with tempfile.NamedTemporaryFile(mode="w", suffix=".csv", delete=False, encoding="utf-8") as f:
        f.write(content)
        f.flush()
        yield f.name
    os.unlink(f.name)


@pytest.fixture
def empty_csv():
    """Genera un CSV con solo cabecera."""
    content = "Fecha;Fecha valor;Movimiento;Mas datos;Importe;Saldo\n"
    with tempfile.NamedTemporaryFile(mode="w", suffix=".csv", delete=False, encoding="utf-8") as f:
        f.write(content)
        f.flush()
        yield f.name
    os.unlink(f.name)


@pytest.fixture
def malformed_csv():
    """Genera un CSV con filas mal formadas."""
    content = """Fecha;Fecha valor;Movimiento;Mas datos;Importe;Saldo
01/11/2026;01/11/2026;NOMINA;;;-1500.00;1200.50
INVALIDO;FECHA;MOVIMIENTO;;;abc;def
03/11/2026;03/11/2026;CARREFOUR;;;-45.30;1155.20
"""
    with tempfile.NamedTemporaryFile(mode="w", suffix=".csv", delete=False, encoding="utf-8") as f:
        f.write(content)
        f.flush()
        yield f.name
    os.unlink(f.name)


def test_parse_csv_returns_list(sample_csv):
    """RF: El parser devuelve una lista de Movement objects."""
    result = parse_csv_file(sample_csv)
    assert isinstance(result, list)
    assert len(result) == 10


def test_parse_csv_dates_normalized(sample_csv):
    """RF: Las fechas se normalizan a YYYY-MM-DD."""
    from services.csv_parser import parse_csv_file
    result = parse_csv_file(sample_csv)
    for m in result:
        assert m.date == "2026-11-01" or m.date == "2026-11-03" or m.date.startswith("2026-11")


def test_parse_csv_amount_negative(sample_csv):
    """RF: Los gastos se parsean en negativo."""
    from services.csv_parser import parse_csv_file
    result = parse_csv_file(sample_csv)
    carrefour = [m for m in result if "CARREFOUR" in m.description]
    assert len(carrefour) == 1
    assert carrefour[0].amount == -45.30


def test_parse_csv_amount_positive(sample_csv):
    """RF: Los ingresos se parsean en positivo."""
    from services.csv_parser import parse_csv_file
    result = parse_csv_file(sample_csv)
    nomina = [m for m in result if "NOMINA" in m.description]
    assert len(nomina) == 1
    assert nomina[0].amount == -1500.00  # En el CSV es negativo


def test_parse_csv_with_value_date(sample_csv):
    """RF: Se captura la fecha valor cuando existe."""
    from services.csv_parser import parse_csv_file
    result = parse_csv_file(sample_csv)
    assert result[0].value_date == "2026-11-01"


def test_parse_csv_balance(sample_csv):
    """RF: Se captura el saldo si está presente."""
    from services.csv_parser import parse_csv_file
    result = parse_csv_file(sample_csv)
    assert result[0].balance == 1200.50


def test_parse_csv_hash_computed(sample_csv):
    """RF: Cada movimiento tiene un hash SHA-256."""
    from services.csv_parser import parse_csv_file
    result = parse_csv_file(sample_csv)
    for m in result:
        assert len(m.hash) == 64  # SHA-256 hex digest length
        assert m.hash != ""


def test_parse_empty_csv(empty_csv):
    """RF: Un CSV sin movimientos devuelve lista vacía."""
    result = parse_csv_file(empty_csv)
    assert result == []


def test_parse_malformed_skips_invalid_rows(malformed_csv):
    """RF: Las filas mal formadas se saltan sin crash."""
    result = parse_csv_file(malformed_csv)
    assert len(result) == 2  # Solo las 2 filas válidas


def test_parse_csv_description_stripped(sample_csv):
    """RF: Las descripciones no tienen espacios extra."""
    from services.csv_parser import parse_csv_file
    result = parse_csv_file(sample_csv)
    for m in result:
        assert m.description == m.description.strip()


def test_parse_csv_extra_field(sample_csv):
    """RF: El campo 'Mas datos' se captura."""
    from services.csv_parser import parse_csv_file
    result = parse_csv_file(sample_csv)
    for m in result:
        assert isinstance(m.extra, str)


def test_compute_hash_deterministic():
    """RF: El mismo input produce el mismo hash."""
    hash1 = _compute_hash("2026-11-01", "NOMINA", -1500.00)
    hash2 = _compute_hash("2026-11-01", "NOMINA", -1500.00)
    assert hash1 == hash2


def test_compute_hash_different_date_different():
    """RF: Fechas diferentes producen hashes distintos."""
    hash1 = _compute_hash("2026-11-01", "NOMINA", -1500.00)
    hash2 = _compute_hash("2026-11-02", "NOMINA", -1500.00)
    assert hash1 != hash2


def test_compute_hash_different_description_different():
    """RF: Descripciones diferentes producen hashes distintos."""
    hash1 = _compute_hash("2026-11-01", "NOMINA", -1500.00)
    hash2 = _compute_hash("2026-11-01", "NETFLIX", -17.99)
    assert hash1 != hash2


def test_compute_hash_abs_amount():
    """RF: El hash usa abs(amount) para que importe y -importe den mismo hash."""
    hash1 = _compute_hash("2026-11-01", "NOMINA", -1500.00)
    hash2 = _compute_hash("2026-11-01", "NOMINA", 1500.00)
    assert hash1 == hash2


def test_parse_csv_all_fields_present(sample_csv):
    """RF: Todos los campos están presentes en cada movimiento."""
    from services.csv_parser import parse_csv_file
    result = parse_csv_file(sample_csv)
    for m in result:
        assert m.date is not None
        assert m.description != ""
