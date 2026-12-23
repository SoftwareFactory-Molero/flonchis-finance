"""Tests para los endpoints de la API (movimientos)."""

import pytest
from fastapi.testclient import TestClient


def test_health_endpoint(client):
    """RF: El health check responde OK."""
    response = client.get("/api/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["service"] == "flonchis-finance"


def test_list_movements_empty(client):
    """RF: Listado vacío devuelve lista vacía."""
    response = client.get("/api/movements")
    assert response.status_code == 200
    assert response.json() == []


def test_movements_pagination_default(client):
    """RF: Paginación por defecto."""
    response = client.get("/api/movements?page=1&page_size=50")
    assert response.status_code == 200
    data = response.json()
    assert isinstance(data, list)


def test_dashboard_summary_empty(client):
    """RF: Resumen con 0 valores cuando no hay datos."""
    response = client.get("/api/dashboard/summary")
    assert response.status_code == 200
    data = response.json()
    assert data["income"] == 0.0
    assert data["expenses"] == 0.0
    assert data["savings"] == 0.0


def test_by_category_empty(client):
    """RF: Listado de categorías vacío cuando no hay datos."""
    response = client.get("/api/dashboard/by-category")
    assert response.status_code == 200
    assert response.json() == []


def test_categories_list_seeded(client):
    """RF: Las categorías por defecto están disponibles."""
    response = client.get("/api/categories")
    assert response.status_code == 200
    names = {c["name"] for c in response.json()}
    assert "Supermercado" in names
