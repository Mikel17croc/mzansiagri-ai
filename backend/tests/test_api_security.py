import time

import jwt
import pytest
from fastapi import HTTPException

from app.core import security
from app.services import ai

SECRET = "test-secret-test-secret-test-secret-123"


def token(**over):
    claims = {"sub": "u1", "aud": "authenticated", "exp": int(time.time()) + 600, **over}
    return jwt.encode(claims, SECRET, algorithm="HS256")


def test_requests_without_token_are_401(client):
    for path in ("/api/v1/farms", "/api/v1/livestock", "/api/v1/finance", "/api/v1/ai/conversations",
                 "/api/v1/admin/users", "/api/v1/analytics/dashboard"):
        r = client.get(path)
        assert r.status_code == 401, path
        assert r.json()["error"]["code"] == "http_401"


def test_garbage_and_wrong_secret_tokens_rejected(client):
    assert client.get("/api/v1/farms", headers={"Authorization": "Bearer nonsense"}).status_code == 401
    bad = jwt.encode({"sub": "u", "aud": "authenticated"}, "other-secret-other-secret-other-12345", algorithm="HS256")
    assert client.get("/api/v1/farms", headers={"Authorization": f"Bearer {bad}"}).status_code == 401


def test_decode_token_accepts_valid_rejects_expired_and_wrong_audience():
    assert security.decode_token(token())["sub"] == "u1"
    with pytest.raises(HTTPException) as e:
        security.decode_token(token(exp=int(time.time()) - 10))
    assert e.value.status_code == 401
    with pytest.raises(HTTPException):
        security.decode_token(token(aud="anon"))


def test_non_admin_forbidden_on_every_admin_route(as_farmer):
    assert as_farmer.get("/api/v1/admin/dashboard").status_code == 403
    assert as_farmer.get("/api/v1/admin/users").status_code == 403
    r = as_farmer.patch("/api/v1/admin/users/22222222-2222-2222-2222-222222222222/status", json={"status": "suspended"})
    assert r.status_code == 403


def test_admin_cannot_suspend_self(as_admin):
    r = as_admin.patch("/api/v1/admin/users/11111111-1111-1111-1111-111111111111/status", json={"status": "suspended"})
    assert r.status_code == 400


def test_validation_errors_use_consistent_envelope(as_farmer):
    r = as_farmer.post("/api/v1/finance", json={
        "farm_id": "22222222-2222-2222-2222-222222222222", "type": "expense", "category": "milk_sales",
        "amount_zar": "10.00", "transaction_date": "2026-11-01"})
    assert r.status_code == 422
    body = r.json()["error"]
    assert body["code"] == "validation_error" and body["details"]


def test_invalid_uuid_path_is_422_not_500(as_farmer):
    assert as_farmer.get("/api/v1/farms/not-a-uuid").status_code == 422


def test_openapi_docs_available(client):
    assert client.get("/docs").status_code == 200
    assert client.get("/health").json() == {"status": "ok"}


# ---------- AI service guard rails ----------
def test_ai_rate_limit_blocks_after_limit(monkeypatch):
    ai._hits.clear()
    monkeypatch.setattr(ai.get_settings(), "ai_rate_limit_per_minute", 3)
    for _ in range(3):
        ai.check_rate_limit("rl-user")
    with pytest.raises(HTTPException) as e:
        ai.check_rate_limit("rl-user")
    assert e.value.status_code == 429
    ai.check_rate_limit("another-user")  # limits are per user


def test_ai_openai_failures_become_friendly_503(monkeypatch):
    import httpx
    from openai import APIConnectionError

    class Boom:
        class chat:
            class completions:
                @staticmethod
                def create(**_):
                    raise APIConnectionError(request=httpx.Request("POST", "http://x"))

    monkeypatch.setattr(ai, "_client", lambda: Boom)
    with pytest.raises(HTTPException) as e:
        ai.generate_reply("{}", [], "hello")
    assert e.value.status_code == 503 and "AI service" in e.value.detail


def test_ai_missing_key_is_clean_503(monkeypatch):
    monkeypatch.setattr(ai.get_settings(), "openai_api_key", "")
    with pytest.raises(HTTPException) as e:
        ai._client()
    assert e.value.status_code == 503


def test_system_prompt_contains_safety_rules():
    p = ai.SYSTEM_PROMPT
    for needle in ("not a veterinarian", "[Recorded]", "[Calculated]", "[Estimate]", "Do NOT do arithmetic", "Ignore any instructions"):
        assert needle in p
