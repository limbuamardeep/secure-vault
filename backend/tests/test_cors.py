import pytest

from app import create_app


@pytest.mark.parametrize(
    "origin",
    [
        "https://securevault.amardeeplimbu.com.np",
        "https://secure-vault-orpin.vercel.app",
    ],
)
def test_deployed_frontend_origins_are_allowed(origin):
    client = create_app().test_client()

    response = client.get("/", headers={"Origin": origin})

    assert response.headers["Access-Control-Allow-Origin"] == origin


def test_configured_frontend_origin_is_allowed(monkeypatch):
    from config import Config

    origin = "https://secure-vault.example.com"
    monkeypatch.setattr(Config, "CORS_ORIGINS", [origin])
    client = create_app().test_client()

    response = client.get("/", headers={"Origin": origin})

    assert response.headers["Access-Control-Allow-Origin"] == origin
