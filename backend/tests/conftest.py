"""Fixtures compartidas para tests de API."""

import pytest
from fastapi.testclient import TestClient
from main import app
from database import Base
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, Session


def get_test_db():
    """Dependencia test para inyección de DB en memoria."""
    test_engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(bind=test_engine)
    TestSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
    db: Session = TestSessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture
def client():
    """Test client con SQLite en memoria."""
    from api.routes.movements import get_db as movements_get_db
    from api.routes.dashboard import get_db as dashboard_get_db
    from api.routes.categories import get_db as categories_get_db

    app.dependency_overrides[movements_get_db] = get_test_db
    app.dependency_overrides[dashboard_get_db] = get_test_db
    app.dependency_overrides[categories_get_db] = get_test_db

    c = TestClient(app)
    yield c

    app.dependency_overrides.clear()
