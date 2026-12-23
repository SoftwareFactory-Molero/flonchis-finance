"""Fixtures compartidas para tests de API.

Se usa una SQLite temporal por test y un usuario administrador ya autenticado
para los endpoints. Los usuarios normales permiten probar autorización por cuenta.
"""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from database import Base, get_db
from main import app
from models.base import AccountModel, CategoryModel, UserModel
from services.passwords import hash_password

ADMIN_EMAIL = "admin@test.local"
ADMIN_PASSWORD = "admin12345"
ALICE_EMAIL = "alice@test.local"
ALICE_PASSWORD = "alice12345"
BOB_EMAIL = "bob@test.local"
BOB_PASSWORD = "bob12345"


@pytest.fixture
def db_engine(tmp_path):
    engine = create_engine(
        f"sqlite:///{tmp_path / 'test.db'}",
        connect_args={"check_same_thread": False},
    )
    Base.metadata.create_all(bind=engine)
    yield engine
    engine.dispose()


@pytest.fixture
def session_factory(db_engine):
    return sessionmaker(bind=db_engine, autocommit=False, autoflush=False)


@pytest.fixture
def seed_data(session_factory):
    db = session_factory()
    try:
        default = AccountModel(name="Cuenta principal")
        savings = AccountModel(name="Ahorros")
        db.add_all([default, savings])
        db.flush()

        for name, color in (
            ("Supermercado", "#f59e0b"),
            ("Restauración", "#f97316"),
            ("Transferencias (entrada)", "#22c55e"),
            ("Transferencias (salida)", "#ef4444"),
            ("No clasificado", "#9ca3af"),
            ("Sin clasificar", "#9ca3af"),
        ):
            db.add(CategoryModel(name=name, color=color))
        db.flush()

        admin = UserModel(
            email=ADMIN_EMAIL,
            display_name="Admin",
            password_hash=hash_password(ADMIN_PASSWORD),
            is_admin=True,
            is_active=True,
        )
        alice = UserModel(
            email=ALICE_EMAIL,
            display_name="Alice",
            password_hash=hash_password(ALICE_PASSWORD),
            is_admin=False,
            is_active=True,
        )
        bob = UserModel(
            email=BOB_EMAIL,
            display_name="Bob",
            password_hash=hash_password(BOB_PASSWORD),
            is_admin=False,
            is_active=True,
        )
        admin.accounts = [default]
        alice.accounts = [default, savings]
        bob.accounts = [savings]
        db.add_all([admin, alice, bob])
        db.commit()
        return {
            "admin_id": admin.id,
            "alice_id": alice.id,
            "bob_id": bob.id,
            "default_id": default.id,
            "savings_id": savings.id,
        }
    finally:
        db.close()


def _login(client, email, password):
    response = client.post(
        "/api/auth/login", json={"email": email, "password": password}
    )
    assert response.status_code == 200, response.text
    return response.json()["user"]


@pytest.fixture
def client(session_factory, seed_data):
    """Cliente autenticado como admin (ve todas las cuentas)."""

    def override_get_db():
        db = session_factory()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    test_client = TestClient(app)
    _login(test_client, ADMIN_EMAIL, ADMIN_PASSWORD)
    yield test_client
    app.dependency_overrides.clear()


@pytest.fixture
def anon_client(session_factory, seed_data):
    """Cliente sin sesión para probar 401."""

    def override_get_db():
        db = session_factory()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    test_client = TestClient(app)
    yield test_client
    app.dependency_overrides.clear()


@pytest.fixture
def user_client(session_factory, seed_data):
    """Cliente autenticado como Alice (Cuenta principal + Ahorros)."""

    def override_get_db():
        db = session_factory()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    test_client = TestClient(app)
    _login(test_client, ALICE_EMAIL, ALICE_PASSWORD)
    yield test_client
    app.dependency_overrides.clear()


@pytest.fixture
def bob_client(session_factory, seed_data):
    """Cliente autenticado como Bob (solo Ahorros)."""

    def override_get_db():
        db = session_factory()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    test_client = TestClient(app)
    _login(test_client, BOB_EMAIL, BOB_PASSWORD)
    yield test_client
    app.dependency_overrides.clear()


@pytest.fixture
def accounts(seed_data):
    return {
        "default": seed_data["default_id"],
        "savings": seed_data["savings_id"],
    }