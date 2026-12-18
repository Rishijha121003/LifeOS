from fastapi.testclient import TestClient

from app.main import create_app, get_cors_origins


def test_cors_origins_never_wildcard_with_credentials(monkeypatch):
    monkeypatch.setenv("APP_ENV", "development")
    monkeypatch.delenv("CORS_ALLOW_ORIGINS", raising=False)
    dev_origins = get_cors_origins()
    assert "*" not in dev_origins
    assert "http://localhost:3000" in dev_origins

    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.delenv("CORS_ALLOW_ORIGINS", raising=False)
    assert get_cors_origins() == []

    monkeypatch.setenv("CORS_ALLOW_ORIGINS", "https://lifeos.example.com, *, http://localhost:3000/")
    configured = get_cors_origins()
    assert configured == ["https://lifeos.example.com", "http://localhost:3000"]


def test_cors_headers_for_allowed_and_disallowed_origins(monkeypatch):
    monkeypatch.setenv("APP_ENV", "development")
    monkeypatch.delenv("CORS_ALLOW_ORIGINS", raising=False)
    app = create_app()
    client = TestClient(app)

    allowed_resp = client.get("/", headers={"Origin": "http://localhost:3000"})
    assert allowed_resp.status_code == 200
    assert allowed_resp.headers.get("access-control-allow-origin") == "http://localhost:3000"
    assert allowed_resp.headers.get("access-control-allow-credentials") == "true"

    blocked_resp = client.get("/", headers={"Origin": "https://evil.example"})
    assert blocked_resp.status_code == 200
    assert "access-control-allow-origin" not in blocked_resp.headers
