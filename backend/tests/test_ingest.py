"""Tests para el endpoint de ingest CSV."""

import pytest
from fastapi.testclient import TestClient
from main import app
from database import Base
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, Session
from unittest.mock import patch
import tempfile

# Create engine once (shared by all tests)
tmp_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
test_engine = create_engine(f"sqlite:///{tmp_db.name}")
Base.metadata.create_all(bind=test_engine)
TestSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)


def get_test_db():
    """Shared DB dependency for ingest tests."""
    db: Session = TestSessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture
def client():
    """Test client con DB en memoria."""
    from api.routes.ingest import get_db as ingest_get_db
    from api.routes.movements import get_db as movements_get_db
    from api.routes.dashboard import get_db as dashboard_get_db
    from api.routes.categories import get_db as categories_get_db

    app.dependency_overrides[movements_get_db] = get_test_db
    app.dependency_overrides[dashboard_get_db] = get_test_db
    app.dependency_overrides[categories_get_db] = get_test_db
    app.dependency_overrides[ingest_get_db] = get_test_db

    c = TestClient(app)
    yield c

    app.dependency_overrides.clear()


def test_template_returns_csv(client):
    """RF: El template devuelve un CSV con headers."""
    response = client.get("/api/ingest/template")
    assert response.status_code == 200
    content = response.text
    assert "Fecha;Fecha valor;Movimiento" in content


def test_ingest_success(client):
    """RF: Upload CSV válido se procesa correctamente."""
    csv_content = ("Fecha;Fecha valor;Movimiento;Mas datos;Importe;Saldo\n"
                   "01/01/2026;;NOMINA EMPRESA;;;1500,00;1500,00\n"
                   "02/01/2026;;CARREFOUR SUPERMERCADO;;;-45,30;1454,70\n")
    files = {"file": ("test.csv", csv_content, "text/csv")}
    # Mock Ollama para que no falle la categorización
    with patch("services.categorizer.classify_batch") as mock_ollama:
        mock_ollama.return_value = "Deportes"
        response = client.post("/api/ingest", files=files)
    assert response.status_code == 200
    data = response.json()
    assert data["inserted"] > 0
    assert "skipped_duplicates" in data


def test_ingest_invalid_file(client):
    """RF: Rechaza archivos que no sean CSV."""
    files = {"file": ("test.txt", "some content", "text/plain")}
    response = client.post("/api/ingest", files=files)
    assert response.status_code == 400


def test_ingest_empty_file(client):
    """RF: Rechaza archivos CSV vacíos."""
    files = {"file": ("empty.csv", "", "text/csv")}
    response = client.post("/api/ingest", files=files)
    assert response.status_code == 400


def test_ingest_no_movements(client):
    """RF: Rechaza CSV sin movimientos válidos."""
    csv_content = "Fecha;Fecha valor;Movimiento;Mas datos;Importe;Saldo\n;;  ;  ;;\n"
    files = {"file": ("bad.csv", csv_content, "text/csv")}
    response = client.post("/api/ingest", files=files)
    assert response.status_code == 400
