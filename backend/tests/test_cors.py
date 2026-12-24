from app import create_app


def test_configured_frontend_origin_is_allowed(monkeypatch):
    from config import Config

    origin = "https://secure-vault.example.com"
    monkeypatch.setattr(Config, "CORS_ORIGINS", [origin])
    client = create_app().test_client()

    response = client.get("/", headers={"Origin": origin})

    assert response.headers["Access-Control-Allow-Origin"] == origin
