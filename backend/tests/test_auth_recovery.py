import pytest
from app import create_app
from app.extensions import db
from app.keycache import key_cache
from app.models import AuditLog

PW = "oldpassword1"
NEW = "newpassword2"


@pytest.fixture
def client(monkeypatch):
    from config import Config

    monkeypatch.setattr(Config, "SQLALCHEMY_DATABASE_URI", "sqlite:///:memory:")
    monkeypatch.setattr(Config, "JWT_SECRET_KEY", "test-secret-key-test-secret-key-32")
    monkeypatch.setattr(Config, "SECRET_KEY", "x")
    app = create_app()
    app.config["TESTING"] = True
    with app.app_context():
        db.create_all()
        yield app.test_client()
        db.session.remove()
        db.drop_all()
    key_cache.clear()


def signup(client, email="a@b.com"):
    r = client.post(
        "/auth/signup",
        json={"first_name": "A", "last_name": "B", "email": email, "password": PW},
    )
    assert r.status_code == 201
    return r.get_json()["recovery_key"]


def login(client, pw=PW, email="a@b.com"):
    return client.post("/auth/login", json={"email": email, "password": pw})


def auth(token):
    return {"Authorization": f"Bearer {token}"}


def test_me_includes_user_role(client):
    signup(client)
    token = login(client).get_json()["access_token"]

    response = client.get("/auth/me", headers=auth(token))

    assert response.status_code == 200
    assert response.get_json()["role"] == "user"


# ---- change password ----
def test_change_password_success(client):
    signup(client)
    token = login(client).get_json()["access_token"]
    r = client.post(
        "/auth/change-password",
        json={"old_password": PW, "new_password": NEW},
        headers=auth(token),
    )
    assert r.status_code == 200
    assert login(client, PW).status_code == 401
    assert login(client, NEW).status_code == 200


def test_change_password_wrong_old(client):
    signup(client)
    token = login(client).get_json()["access_token"]
    r = client.post(
        "/auth/change-password",
        json={"old_password": "wrong-pass", "new_password": NEW},
        headers=auth(token),
    )
    assert r.status_code == 400
    assert login(client, PW).status_code == 200


def test_change_password_too_short(client):
    signup(client)
    token = login(client).get_json()["access_token"]
    r = client.post(
        "/auth/change-password",
        json={"old_password": PW, "new_password": "short"},
        headers=auth(token),
    )
    assert r.status_code == 400


def test_change_password_requires_auth(client):
    r = client.post(
        "/auth/change-password", json={"old_password": PW, "new_password": NEW}
    )
    assert r.status_code == 401


def test_change_password_preserves_data_key(client):
    signup(client)
    token = login(client).get_json()["access_token"]
    from app.crypto import decrypt, derive_kek
    from app.models import User

    user = db.session.execute(db.select(User)).scalar_one()
    before = decrypt(derive_kek(PW, user.kdf_salt), user.wrapped_key)
    client.post(
        "/auth/change-password",
        json={"old_password": PW, "new_password": NEW},
        headers=auth(token),
    )
    db.session.refresh(user)
    after = decrypt(derive_kek(NEW, user.kdf_salt), user.wrapped_key)
    assert before == after


# ---- recovery ----
def test_recover_success(client):
    key = signup(client)
    r = client.post(
        "/auth/recover",
        json={"email": "a@b.com", "recovery_key": key, "new_password": NEW},
    )
    assert r.status_code == 200
    assert login(client, PW).status_code == 401
    assert login(client, NEW).status_code == 200


def test_recover_key_format_tolerant(client):
    key = signup(client)
    messy = key.lower().replace("-", " ")
    r = client.post(
        "/auth/recover",
        json={"email": "A@B.com", "recovery_key": messy, "new_password": NEW},
    )
    assert r.status_code == 200


def test_recover_preserves_data_key(client):
    key = signup(client)
    from app.crypto import decrypt, derive_kek
    from app.models import User

    user = db.session.execute(db.select(User)).scalar_one()
    before = decrypt(derive_kek(PW, user.kdf_salt), user.wrapped_key)
    client.post(
        "/auth/recover",
        json={"email": "a@b.com", "recovery_key": key, "new_password": NEW},
    )
    db.session.refresh(user)
    assert decrypt(derive_kek(NEW, user.kdf_salt), user.wrapped_key) == before


def test_recover_wrong_key(client):
    signup(client)
    other = signup(client, "c@d.com")
    r = client.post(
        "/auth/recover",
        json={"email": "a@b.com", "recovery_key": other, "new_password": NEW},
    )
    assert r.status_code == 400
    assert login(client, PW).status_code == 200


def test_recover_garbage_key(client):
    signup(client)
    r = client.post(
        "/auth/recover",
        json={"email": "a@b.com", "recovery_key": "!!!notbase32", "new_password": NEW},
    )
    assert r.status_code == 400


def test_recover_unknown_email(client):
    key = signup(client)
    r = client.post(
        "/auth/recover",
        json={"email": "nobody@x.com", "recovery_key": key, "new_password": NEW},
    )
    assert r.status_code == 400


def test_recover_short_password(client):
    key = signup(client)
    r = client.post(
        "/auth/recover",
        json={"email": "a@b.com", "recovery_key": key, "new_password": "short"},
    )
    assert r.status_code == 400


# ---- refresh ----
def test_refresh_moves_data_key_to_new_token(client, monkeypatch):
    from app.routes import vault

    monkeypatch.setattr(
        vault,
        "check_url",
        lambda url: {"level": "allow", "probability": 0.0, "reason": ""},
    )
    signup(client)
    old = login(client).get_json()["access_token"]
    entry = {"title": "t", "username": "u", "password": "secret", "url": "https://x.com"}
    entry_id = client.post("/vault", json=entry, headers=auth(old)).get_json()["id"]

    r = client.post("/auth/refresh", headers=auth(old))

    assert r.status_code == 200
    new = r.get_json()["access_token"]
    revealed = client.post(f"/vault/{entry_id}/reveal", headers=auth(new))
    assert revealed.get_json() == {"password": "secret"}
    assert client.post(f"/vault/{entry_id}/reveal", headers=auth(old)).status_code == 401
    assert client.post("/auth/refresh", headers=auth(old)).status_code == 401


def test_refresh_after_logout_is_rejected(client):
    signup(client)
    token = login(client).get_json()["access_token"]
    client.post("/auth/logout", headers=auth(token))
    assert client.post("/auth/refresh", headers=auth(token)).status_code == 401


# ---- saving without a scan ----
def test_unscanned_url_needs_confirmation(client, monkeypatch):
    from app.phishing import predict

    def missing():
        raise FileNotFoundError

    monkeypatch.setattr(predict, "load", missing)
    signup(client)
    headers = auth(login(client).get_json()["access_token"])
    entry = {"title": "t", "username": "u", "password": "p", "url": "https://x.com"}

    r = client.post("/vault", json=entry, headers=headers)
    assert (r.status_code, r.get_json()["level"]) == (422, "warn")
    r = client.post("/vault", json={**entry, "confirm": True}, headers=headers)
    assert r.status_code == 201

    path = f"/vault/{r.get_json()['id']}"
    changed = {"url": "https://y.com"}
    assert client.post(path, json=changed, headers=headers).status_code == 422
    assert client.post(path, json={"favorite": True}, headers=headers).status_code == 200
    r = client.post(path, json={**changed, "confirm": True}, headers=headers)
    assert r.get_json()["url"] == "https://y.com"


def test_edit_entry(client, monkeypatch):
    from app.routes import vault

    scan = {"phishing": False, "probability": 0.0, "level": "allow", "reason": "ok"}
    monkeypatch.setattr(vault, "check_url", lambda url: scan)
    signup(client)
    headers = auth(login(client).get_json()["access_token"])
    entry = {"title": "t", "username": "u", "password": "p", "url": "https://x.com"}
    path = f"/vault/{client.post('/vault', json=entry, headers=headers).get_json()['id']}"

    def password():
        return client.post(f"{path}/reveal", headers=headers).get_json()["password"]

    # A blank password keeps the saved one.
    r = client.post(path, json={**entry, "title": " new ", "password": ""}, headers=headers)
    assert (r.status_code, r.get_json()["title"], password()) == (200, "new", "p")
    client.post(path, json={"password": "p2"}, headers=headers)
    assert password() == "p2"
    for field in ("title", "username", "url"):
        assert client.post(path, json={field: " "}, headers=headers).status_code == 400

    client.post(path, json={"favorite": True}, headers=headers)
    key_cache.clear()
    assert client.post(f"{path}/reveal", headers=headers).status_code == 401
    assert client.post(path, json={"password": "p3"}, headers=headers).status_code == 401
    headers = auth(login(client).get_json()["access_token"])
    assert client.delete(path, headers=headers).status_code == 204
    assert client.delete(path, headers=headers).status_code == 404
    assert client.post(f"{path}/reveal", headers=headers).status_code == 404

    logs = db.session.execute(db.select(AuditLog).order_by(AuditLog.id)).scalars()
    details = [log.detail for log in logs if log.action in ("edit_password", "delete_password")]
    assert details == ["id=1 changed=title", "id=1 changed=password", "id=1 url=https://x.com"]
