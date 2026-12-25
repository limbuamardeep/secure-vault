from urllib.parse import urlparse

from cryptography.exceptions import InvalidTag
from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required
from sqlalchemy.exc import IntegrityError

from ..crypto import decrypt, encrypt
from ..extensions import db
from ..keycache import current_data_Key
from ..models import AuditLog, PasswordEntry, PhishingLog
from ..phishing.predict import MODEL_UNAVAILABLE, check_url

bp = Blueprint("vault", __name__, url_prefix="/vault")

CATEGORIES = {
    "Email",
    "Development",
    "Entertainment",
    "Finance",
    "Security",
    "System",
    "Other",
}


def origin_of(url: str):
    p = urlparse(url if "://" in url else "https://" + url)
    port = p.port or (443 if p.scheme == "https" else 80)
    return (p.scheme, (p.hostname or "").lower(), port)


def screen_urls(user_id: int, url: str, confirmed: bool):
    result = check_url(url)
    db.session.add(
        PhishingLog(
            user_id=user_id,
            url=url[:500],
            verdict=(
                "blocked"
                if result["level"] == "block"
                else ("warned" if result["level"] == "warn" else "allowed")
            ),
            probability=result["probability"],
            notes=result["reason"],
        )
    )
    if result["level"] == "block":
        db.session.add(
            AuditLog(
                user_id=user_id,
                action="add_password_blocked",
                detail=f"URL={url[:500]}",
            )
        )
        db.session.commit()
        return (
            jsonify(
                error="This url looks like a phishing site and was not saved",
                level="block",
                probability=result["probability"],
            ),
            422,
        )

    unscanned = result["reason"] == MODEL_UNAVAILABLE
    if (result["level"] == "warn" or unscanned) and not confirmed:
        db.session.commit()
        return (
            jsonify(
                error=(
                    "This URL could not be scanned for phishing"
                    if unscanned
                    else "This URL looks suspicious"
                ),
                level="warn",
                probability=result["probability"],
            ),
            422,
        )
    return None


def entry_to_dict(e: PasswordEntry) -> dict:
    return {
        "id": e.id,
        "title": e.title,
        "username": e.username,
        "url": e.url,
        "category": e.category,
        "favorite": e.favorite,
        "created_at": e.created_at.isoformat() if e.created_at else None,
    }


def get_owned_entry(entry_id: int):
    return db.session.execute(
        db.select(PasswordEntry).filter_by(id=entry_id, user_id=int(get_jwt_identity()))
    ).scalar_one_or_none()


@bp.get("")
@jwt_required()
def list_entries():
    rows = (
        db.session.execute(
            db.select(PasswordEntry)
            .filter_by(user_id=int(get_jwt_identity()))
            .order_by(PasswordEntry.created_at.desc())
        )
        .scalars()
        .all()
    )
    return jsonify([entry_to_dict(e) for e in rows])


@bp.post("/check-url")
@jwt_required()
def check_url_route():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify(error="Enter a valid HTTP or HTTPS URL"), 400
    supplied_url = data.get("url")
    if not isinstance(supplied_url, str):
        return jsonify(error="Enter a valid HTTP or HTTPS URL"), 400
    url = supplied_url.strip()
    if not url or len(url) > 2048:
        return jsonify(error="Enter a URL up to 2048 characters long"), 400

    try:
        parsed = urlparse(url if "://" in url else "https://" + url)
        valid_url = (
            parsed.scheme in {"http", "https"}
            and bool(parsed.hostname)
            and not any(character.isspace() for character in url)
        )
        parsed.port
    except ValueError:
        valid_url = False
    if not valid_url:
        return jsonify(error="Enter a valid HTTP or HTTPS URL"), 400

    result = check_url(url)
    verdict = (
        "blocked"
        if result["level"] == "block"
        else ("warned" if result["level"] == "warn" else "allowed")
    )
    db.session.add(
        PhishingLog(
            user_id=int(get_jwt_identity()),
            url=url[:500],
            verdict=verdict,
            probability=result["probability"],
            notes=result["reason"],
        )
    )
    db.session.commit()
    return jsonify(
        url=url,
        level=result["level"],
        phishing=result["phishing"],
        probability=result["probability"],
        reason=result["reason"],
    )


@bp.post("")
@jwt_required()
def add_entry():
    key = current_data_Key()
    if key is None:
        return jsonify(error="Session expired, please login again"), 401
    data = request.get_json(silent=True) or {}
    required = ["title", "username", "password", "url"]
    missing = [f for f in required if not data.get(f)]
    if missing:
        return jsonify(error=f"Missing: {",".join(missing)}"), 400
    category = data.get("category", "Other")
    if category not in CATEGORIES:
        return jsonify(error="Invalid category"), 400
    user_id = int(get_jwt_identity())
    url = data["url"].strip()
    stop = screen_urls(user_id, url, bool(data.get("confirm")))
    if stop:
        return stop
    entry = PasswordEntry(
        user_id=int(get_jwt_identity()),
        title=data["title"].strip(),
        username=data["username"].strip(),
        url=data["url"].strip(),
        category=category,
        password_enc=encrypt(key, data["password"].encode()),
    )
    db.session.add(entry)
    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return jsonify(error="You already saved entry for this URL"), 409
    db.session.add(
        AuditLog(
            user_id=user_id,
            action="add_password",
            detail=f"id={entry.id} url={entry.url[:500]}",
        )
    )
    db.session.commit()
    return jsonify(entry_to_dict(entry)), 201


@bp.post("/lookup")
@jwt_required()
def lookup():
    page_url = ((request.get_json(silent=True) or {}).get("url") or "").strip()
    if not page_url:
        return jsonify(error="Missing: url"), 400

    target = origin_of(page_url)
    entries = (
        db.session.execute(
            db.select(PasswordEntry).filter_by(user_id=int(get_jwt_identity()))
        )
        .scalars()
        .all()
    )

    return jsonify(
        [
            {"id": e.id, "title": e.title, "username": e.username}
            for e in entries
            if origin_of(e.url) == target
        ]
    )


@bp.post("/<int:entry_id>/reveal")
@jwt_required()
def reveal(entry_id):
    key = current_data_Key()
    if key is None:
        return jsonify(error="Session expired, please log in again"), 401
    entry = get_owned_entry(entry_id)
    if entry is None:
        return jsonify(error="Not found"), 404
    try:
        password = decrypt(key, entry.password_enc).decode()
        db.session.add(
            AuditLog(
                user_id=int(get_jwt_identity()),
                action="reveal_password",
                detail=f"id={entry_id}",
            )
        )
        db.session.commit()
    except InvalidTag:
        return (
            jsonify(error="Entry could not be decrypted (data may be corrupted)"),
            500,
        )
    return jsonify(password=password)


@bp.post("/<int:entry_id>")
@jwt_required()
def edit_entry(entry_id):
    entry = get_owned_entry(entry_id)
    if entry is None:
        return jsonify(error="Not found"), 404
    data = request.get_json(silent=True) or {}
    if "category" in data and data["category"] not in CATEGORIES:
        return jsonify(error="Invalid category"), 400
    for field in ("title", "username", "url"):
        if field in data:
            data[field] = str(data[field] or "").strip()
            if not data[field]:
                return jsonify(error=f"Missing: {field}"), 400
    if "url" in data:
        if data["url"] != entry.url:
            stop = screen_urls(entry.user_id, data["url"], bool(data.get("confirm")))
            if stop:
                return stop
    changed = []
    for field in ("title", "username", "url", "category", "favorite"):
        if field in data and data[field] != getattr(entry, field):
            setattr(entry, field, data[field])
            changed.append(field)
    if data.get("password"):
        key = current_data_Key()
        if key is None:
            return jsonify(error="Session expired, please log in again"), 401
        entry.password_enc = encrypt(key, data["password"].encode())
        changed.append("password")
    if changed and changed != ["favorite"]:
        db.session.add(
            AuditLog(
                user_id=entry.user_id,
                action="edit_password",
                detail=f"id={entry_id} changed={','.join(changed)}",
            )
        )
    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return jsonify(error="You already saved an entry for this URL"), 409
    return jsonify(entry_to_dict(entry))


@bp.delete("/<int:entry_id>")
@jwt_required()
def delete_entry(entry_id):
    entry = get_owned_entry(entry_id)
    if entry is None:
        return jsonify(error="Not found"), 404
    db.session.add(
        AuditLog(
            user_id=entry.user_id,
            action="delete_password",
            detail=f"id={entry_id} url={entry.url[:500]}",
        )
    )
    db.session.delete(entry)
    db.session.commit()
    return "", 204
