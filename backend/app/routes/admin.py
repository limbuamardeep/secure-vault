from flask import Blueprint, jsonify, request

from ..auth_utils import admin_required
from ..extensions import db
from ..models import PasswordEntry, PhishingLog, User

bp = Blueprint("admin", __name__, url_prefix="/admin")


def page_args():
    limit = max(1, min(request.args.get("limit", 50, type=int), 200))
    offset = max(request.args.get("offset", 0, type=int), 0)
    return limit, offset


@bp.get("/users")
@admin_required
def users():
    rows = (
        db.session.execute(
            db.select(User, db.func.count(PasswordEntry.id))
            .outerjoin(PasswordEntry, PasswordEntry.user_id == User.id)
            .group_by(User.id)
            .order_by(User.id)
        )
    ).all()
    return jsonify(
        [
            {
                "id": u.id,
                "email": u.email,
                "name": f"{u.first_name} {u.last_name}",
                "role": u.role,
                "created_at": u.created_at.isoformat() if u.created_at else None,
                "entries": count,
            }
            for u, count in rows
        ]
    )


@bp.get("/logs")
@admin_required
def logs():
    query = (
        db.select(PhishingLog, User.email)
        .outerjoin(User, User.id == PhishingLog.user_id)
        .order_by(PhishingLog.id.desc())
    )
    if request.args.get("verdict"):
        query = query.where(PhishingLog.verdict == request.args["verdict"])
    limit, offset = page_args()
    rows = db.session.execute(query.limit(limit).offset(offset)).all()
    return jsonify(
        [
            {
                "id": log.id,
                "ts": log.ts.isoformat(),
                "user": email,
                "url": log.url,
                "verdict": log.verdict,
                "probability": log.probability,
                "notes": log.notes,
            }
            for log, email in rows
        ]
    )
