"""Tests del listado de meses disponibles para el dashboard."""


def _create_movement(client, account_id, date, amount, description):
    response = client.post(
        "/api/movements",
        json={
            "account_id": account_id,
            "date": date,
            "description": description,
            "amount": amount,
            "category": "Supermercado",
        },
    )
    assert response.status_code == 201, response.text


def test_dashboard_months_returns_months_for_account_scope(client, accounts):
    """RF: El endpoint devuelve solo los meses de la cuenta seleccionada."""
    _create_movement(client, accounts["default"], "2026-10-15", -10.0, "Octubre")
    _create_movement(client, accounts["default"], "2026-11-20", -20.0, "Noviembre")
    _create_movement(client, accounts["default"], "2026-12-01", -30.0, "Diciembre")
    _create_movement(client, accounts["savings"], "2026-09-10", 100.0, "Ahorros")

    response = client.get(f"/api/dashboard/months?account_id={accounts['default']}")

    assert response.status_code == 200
    assert response.json()["months"] == ["2026-12", "2026-11", "2026-10"]


def test_dashboard_months_all_accounts_for_admin(client, accounts):
    """RF: Sin cuenta, el admin ve los meses de todas sus cuentas."""
    _create_movement(client, accounts["default"], "2026-10-15", -10.0, "Octubre")
    _create_movement(client, accounts["savings"], "2026-09-10", 100.0, "Ahorros")

    response = client.get("/api/dashboard/months")

    assert response.status_code == 200
    assert response.json()["months"] == ["2026-10", "2026-09"]


def test_dashboard_months_respects_user_accounts(user_client, accounts):
    """RF: Un usuario normal no ve meses de cuentas que no le pertenecen."""
    _create_movement(user_client, accounts["default"], "2026-10-15", -10.0, "Octubre")
    _create_movement(user_client, accounts["savings"], "2026-11-20", -20.0, "Ahorros")

    response = user_client.get("/api/dashboard/months")

    assert response.status_code == 200
    assert response.json()["months"] == ["2026-11", "2026-10"]