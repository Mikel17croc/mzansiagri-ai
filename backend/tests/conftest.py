import os

os.environ.setdefault("SUPABASE_JWT_SECRET", "test-secret-test-secret-test-secret-123")
os.environ.setdefault("SUPABASE_URL", "http://localhost:54321")
os.environ.setdefault("SUPABASE_ANON_KEY", "anon")
os.environ.setdefault("SUPABASE_SERVICE_ROLE_KEY", "service")

import pytest
from fastapi.testclient import TestClient

from app.core.security import CurrentUser, get_current_user
from app.main import app


class FakeDB:
    """Minimal stand-in; tests that need rows monkeypatch the service layer instead."""


def make_user(role="farmer") -> CurrentUser:
    return CurrentUser(id="11111111-1111-1111-1111-111111111111", email="a@b.co", token="t",
                       role=role, status="active", full_name="Test", db=FakeDB())


@pytest.fixture
def client():
    with TestClient(app, raise_server_exceptions=False) as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture
def as_farmer(client):
    app.dependency_overrides[get_current_user] = lambda: make_user("farmer")
    return client


@pytest.fixture
def as_admin(client):
    app.dependency_overrides[get_current_user] = lambda: make_user("admin")
    return client
