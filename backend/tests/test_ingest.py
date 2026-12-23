"""Tests para el endpoint de ingest CSV."""

from unittest.mock import patch


CSV_VALID = (
    "Fecha;Fecha valor;Movimiento;Mas datos;Importe;Saldo\n"
    "01/01/2026;;NOMINA EMPRESA;;;1500,00;1500,00\n"
    "02/01/2026;;CARREFOUR SUPERMERCADO;;;-45,30;1454,70\n"
)


def test_template_returns_csv(client):
    """RF: El template devuelve un CSV con headers."""
    response = client.get("/api/ingest/template")
    assert response.status_code == 200
    content = response.text
    assert "Fecha;Fecha valor;Movimiento" in content


def test_ingest_success(client, accounts):
    """RF: Upload CSV válido se procesa correctamente."""
    files = {"file": ("test.csv", CSV_VALID, "text/csv")}
    with patch("services.categorizer.classify_batch") as mock_ollama:
        mock_ollama.return_value = "Deportes"
        response = client.post(
            "/api/ingest",
            data={"account_id": str(accounts["default"])},
            files=files,
        )
    assert response.status_code == 200
    data = response.json()
    assert data["inserted"] == 2
    assert "skipped_duplicates" in data

    movements = client.get(
        f"/api/movements?account_id={accounts['default']}"
    ).json()
    assert len(movements) == 2
    assert all(m["account_id"] == accounts["default"] for m in movements)


def test_ingest_invalid_file(client, accounts):
    """RF: Rechaza archivos que no sean CSV."""
    files = {"file": ("test.txt", "some content", "text/plain")}
    response = client.post(
        "/api/ingest",
        data={"account_id": str(accounts["default"])},
        files=files,
    )
    assert response.status_code == 400


def test_ingest_empty_file(client, accounts):
    """RF: Rechaza archivos CSV vacíos."""
    files = {"file": ("empty.csv", "", "text/csv")}
    response = client.post(
        "/api/ingest",
        data={"account_id": str(accounts["default"])},
        files=files,
    )
    assert response.status_code == 400


def test_ingest_no_movements(client, accounts):
    """RF: Rechaza CSV sin movimientos válidos."""
    csv_content = "Fecha;Fecha valor;Movimiento;Mas datos;Importe;Saldo\n;;  ;  ;;\n"
    files = {"file": ("bad.csv", csv_content, "text/csv")}
    response = client.post(
        "/api/ingest",
        data={"account_id": str(accounts["default"])},
        files=files,
    )
    assert response.status_code == 400