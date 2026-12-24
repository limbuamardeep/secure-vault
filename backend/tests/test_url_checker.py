import pytest
from flask_jwt_extended import create_access_token

from app import create_app
from app.extensions import db
from app.models import PhishingLog, User


@pytest.fixture
def url_checker_client(monkeypatch):
    from config import Config

    monkeypatch.setattr(Config, "SQLALCHEMY_DATABASE_URI", "sqlite:///:memory:")
    monkeypatch.setattr(Config, "JWT_SECRET_KEY", "test-secret-key-test-secret-key-32")
    monkeypatch.setattr(Config, "SECRET_KEY", "test-secret")
    app = create_app()
    app.config["TESTING"] = True

    with app.app_context():
        db.create_all()
        user = User(
            first_name="Test",
            last_name="User",
            email="test@example.com",
            password_hash="unused",
            role="user",
            kdf_salt=b"a" * 16,
            wrapped_key=b"wrapped",
            recovery_wrapped_key=b"recovery",
        )
        db.session.add(user)
        db.session.commit()
        token = create_access_token(identity=str(user.id))
        yield app.test_client(), token
        db.session.remove()
        db.drop_all()


def test_check_url_returns_scan_and_records_log(url_checker_client, monkeypatch):
    from app.routes import vault

    monkeypatch.setattr(
        vault,
        "check_url",
        lambda url: {
            "phishing": True,
            "probability": 0.94,
            "level": "block",
            "reason": "high confidence threshold met",
        },
    )
    client, token = url_checker_client

    response = client.post(
        "/vault/check-url",
        json={"url": "https://example.test/login"},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 200
    assert response.get_json() == {
        "url": "https://example.test/login",
        "level": "block",
        "phishing": True,
        "probability": 0.94,
        "reason": "high confidence threshold met",
    }
    with client.application.app_context():
        log = db.session.execute(db.select(PhishingLog)).scalar_one()
        assert log.url == "https://example.test/login"
        assert log.verdict == "blocked"
        assert log.user_id == 1


@pytest.mark.parametrize("url", ["", "not a URL", "ftp://example.com", "https://", "https://example.com:bad"])
def test_check_url_rejects_invalid_urls(url_checker_client, url):
    client, token = url_checker_client

    response = client.post(
        "/vault/check-url",
        json={"url": url},
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 400


def test_check_url_requires_authentication(url_checker_client):
    client, _ = url_checker_client

    response = client.post("/vault/check-url", json={"url": "https://example.com"})

    assert response.status_code == 401


def test_check_url_rejects_non_object_payload(url_checker_client):
    client, token = url_checker_client

    response = client.post(
        "/vault/check-url",
        json=["https://example.com"],
        headers={"Authorization": f"Bearer {token}"},
    )

    assert response.status_code == 400
