"""Tests de login, sesiones, roles y autorización por cuenta."""

from __future__ import annotations

from api.security import SESSION_COOKIE


def _movement_payload(account_id: int, description: str = "MOV TEST", amount: float = -10.0):
    return {
        "account_id": account_id,
        "date": "2026-12-01",
        "description": description,
        "amount": amount,
        "category": "Supermercado",
    }


def _create_movement(client, account_id: int, description: str = "MOV TEST", amount: float = -10.0):
    response = client.post("/api/movements", json=_movement_payload(account_id, description, amount))
    assert response.status_code == 201, response.text
    return response.json()


def test_login_me_and_logout(anon_client):
    response = anon_client.post(
        "/api/auth/login",
        json={"email": "admin@test.local", "password": "admin12345"},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["user"]["email"] == "admin@test.local"
    assert body["user"]["is_admin"] is True
    assert SESSION_COOKIE in anon_client.cookies

    me = anon_client.get("/api/auth/me")
    assert me.status_code == 200
    assert me.json()["user"]["email"] == "admin@test.local"

    logout = anon_client.post("/api/auth/logout")
    assert logout.status_code == 200
    assert anon_client.get("/api/auth/me").status_code == 401


def test_invalid_credentials(anon_client):
    assert anon_client.post(
        "/api/auth/login", json={"email": "admin@test.local", "password": "wrong"}
    ).status_code == 401
    assert anon_client.post(
        "/api/auth/login", json={"email": "nope@test.local", "password": "admin12345"}
    ).status_code == 401


def test_protected_endpoints_require_auth(anon_client):
    for path in ("/api/movements", "/api/dashboard/summary", "/api/categories", "/api/admin/users"):
        assert anon_client.get(path).status_code == 401, path


def test_regular_user_only_sees_assigned_accounts(client, user_client, bob_client, accounts):
    default_id = accounts["default"]
    savings_id = accounts["savings"]

    alice_movement = _create_movement(client, default_id, "ALICE DEFAULT", -11.0)
    savings_movement = _create_movement(client, savings_id, "ALICE SAVINGS", -22.0)

    alice_ids = {m["id"] for m in user_client.get("/api/movements").json()}
    assert alice_movement["id"] in alice_ids
    assert savings_movement["id"] in alice_ids
    assert len(alice_ids) == 2

    bob_ids = {m["id"] for m in bob_client.get("/api/movements").json()}
    assert savings_movement["id"] in bob_ids
    assert alice_movement["id"] not in bob_ids

    # Acceso explícito a una cuenta no asignada -> 403
    assert bob_client.get(f"/api/movements?account_id={default_id}").status_code == 403
    assert bob_client.get(f"/api/movements?account_id={savings_id}").status_code == 200


def test_user_cannot_modify_movement_from_other_account(client, bob_client, accounts):
    movement = _create_movement(client, accounts["default"], "NO PARA BOB", -50.0)
    assert bob_client.put(
        f"/api/movements/{movement['id']}/category", params={"category": "Supermercado"}
    ).status_code in (403, 404)
    assert bob_client.put(
        f"/api/movements/{movement['id']}", json={"amount": -1.0}
    ).status_code in (403, 404)
    assert bob_client.delete(f"/api/movements/{movement['id']}").status_code in (403, 404)


def test_admin_creates_updates_and_deletes_user(client, anon_client, accounts):
    payload = {
        "email": "carol@test.local",
        "password": "carol12345",
        "display_name": "Carol",
        "account_ids": [accounts["default"], accounts["savings"]],
        "is_admin": False,
    }
    created = client.post("/api/admin/users", json=payload)
    assert created.status_code == 201, created.text
    user_id = created.json()["id"]
    assert len(created.json()["accounts"]) == 2

    login = anon_client.post("/api/auth/login", json={"email": payload["email"], "password": payload["password"]})
    assert login.status_code == 200
    assert len(login.json()["user"]["accounts"]) == 2

    updated = client.patch(
        f"/api/admin/users/{user_id}",
        json={"account_ids": [accounts["savings"]], "password": "newcarol123"},
    )
    assert updated.status_code == 200
    assert len(updated.json()["accounts"]) == 1

    # La contraseña anterior ya no funciona; la nueva sí
    assert anon_client.post(
        "/api/auth/login", json={"email": payload["email"], "password": payload["password"]}
    ).status_code == 401
    assert anon_client.post(
        "/api/auth/login", json={"email": payload["email"], "password": "newcarol123"}
    ).status_code == 200

    deleted = client.delete(f"/api/admin/users/{user_id}")
    assert deleted.status_code == 200
    assert anon_client.post(
        "/api/auth/login", json={"email": payload["email"], "password": "newcarol123"}
    ).status_code == 401


def test_last_admin_cannot_be_removed(client):
    admin_id = client.get("/api/admin/users").json()[0]["id"]
    response = client.patch(f"/api/admin/users/{admin_id}", json={"is_active": False})
    assert response.status_code == 400


def test_second_admin_allows_removing_first(client, anon_client, accounts):
    payload = {
        "email": "admin2@test.local",
        "password": "admin212345",
        "display_name": "Admin 2",
        "account_ids": [accounts["default"]],
        "is_admin": True,
    }
    created = client.post("/api/admin/users", json=payload)
    assert created.status_code == 201
    admin2_id = created.json()["id"]

    # Admin2 gestiona la baja de admin1 y luego el propio último admin
    login = anon_client.post(
        "/api/auth/login",
        json={"email": "admin2@test.local", "password": "admin212345"},
    )
    assert login.status_code == 200
    admin1_id = client.get("/api/admin/users").json()[0]["id"]
    assert anon_client.patch(f"/api/admin/users/{admin1_id}", json={"is_active": False}).status_code == 200
    assert anon_client.patch(f"/api/admin/users/{admin2_id}", json={"is_active": False}).status_code == 400


def test_account_delete_blocked_with_movements(client, accounts):
    account = client.post("/api/admin/accounts", json={"name": "Cuenta prueba"}).json()
    _create_movement(client, account["id"], "EN CUENTA PRUEBA", -5.0)
    response = client.delete(f"/api/admin/accounts/{account['id']}")
    assert response.status_code == 409


def test_admin_can_create_account_and_assign(client, accounts):
    account = client.post("/api/admin/accounts", json={"name": "Nueva cuenta"}).json()
    assert account["user_count"] == 0 and account["movement_count"] == 0

    user = client.post(
        "/api/admin/users",
        json={
            "email": "dave@test.local",
            "password": "dave12345",
            "display_name": "Dave",
            "account_ids": [accounts["default"]],
            "is_admin": False,
        },
    )
    assert user.status_code == 201
    updated = client.patch(
        f"/api/admin/users/{user.json()['id']}", json={"account_ids": [account["id"]]}
    )
    assert updated.status_code == 200
    assert [a["id"] for a in updated.json()["accounts"]] == [account["id"]]