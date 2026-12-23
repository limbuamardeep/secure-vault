import pytest
from flask_jwt_extended import create_access_token

from app import create_app
from app.extensions import db
from app.models import PhishingLog, User


@pytest.fixture
def admin_routes_client(monkeypatch):
    from config import Config

    monkeypatch.setattr(Config, "SQLALCHEMY_DATABASE_URI", "sqlite:///:memory:")
    monkeypatch.setattr(Config, "JWT_SECRET_KEY", "test-secret-key-test-secret-key-32")
    monkeypatch.setattr(Config, "SECRET_KEY", "x")
    app = create_app()
    app.config["TESTING"] = True

    with app.app_context():
        db.create_all()
        admin = User(
            first_name="Admin",
            last_name="User",
            email="admin@example.com",
            password_hash="unused",
            role="admin",
            kdf_salt=b"a" * 16,
            wrapped_key=b"wrapped",
            recovery_wrapped_key=b"recovery",
        )
        regular = User(
            first_name="Regular",
            last_name="User",
            email="regular@example.com",
            password_hash="unused",
            role="user",
            kdf_salt=b"b" * 16,
            wrapped_key=b"wrapped",
            recovery_wrapped_key=b"recovery",
        )
        db.session.add_all([admin, regular])
        db.session.commit()
        db.session.add(
            PhishingLog(
                user_id=regular.id,
                url="https://example.com",
                verdict="allowed",
            )
        )
        db.session.commit()
        tokens = {
            "admin": create_access_token(identity=str(admin.id)),
            "regular": create_access_token(identity=str(regular.id)),
        }

        yield app.test_client(), tokens

        db.session.remove()
        db.drop_all()


@pytest.mark.parametrize("endpoint", ["/admin/users", "/admin/logs"])
def test_admin_routes_require_authentication(admin_routes_client, endpoint):
    client, _ = admin_routes_client

    response = client.get(endpoint)

    assert response.status_code == 401


@pytest.mark.parametrize("endpoint", ["/admin/users", "/admin/logs"])
def test_admin_routes_reject_regular_users(admin_routes_client, endpoint):
    client, tokens = admin_routes_client

    response = client.get(
        endpoint,
        headers={"Authorization": f"Bearer {tokens['regular']}"},
    )

    assert response.status_code == 403
    assert response.get_json() == {"error": "Admins only"}


@pytest.mark.parametrize(
    ("endpoint", "expected_count"),
    [("/admin/users", 2), ("/admin/logs", 1)],
)
def test_admin_routes_allow_admins(admin_routes_client, endpoint, expected_count):
    client, tokens = admin_routes_client

    response = client.get(
        endpoint,
        headers={"Authorization": f"Bearer {tokens['admin']}"},
    )

    assert response.status_code == 200
    assert len(response.get_json()) == expected_count
