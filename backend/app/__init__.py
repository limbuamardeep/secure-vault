from config import Config
from flask import Flask, jsonify
from flask_cors import CORS

from . import cli
from .extensions import db, jwt, migrate
from .routes.admin import bp as admin_bp
from .routes.auth import bp as auth_bp
from .routes.vault import bp as vault_bp


def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)
    db.init_app(app)
    migrate.init_app(app, db)
    app.register_blueprint(auth_bp)
    app.register_blueprint(vault_bp)
    app.register_blueprint(admin_bp)
    cli.register(app)
    CORS(
        app,
        origins=[
            "http://localhost:3000",
            "http://localhost:5173",
            *app.config["CORS_ORIGINS"],
        ],
    )

    jwt.init_app(app)

    @app.get("/")
    def health():
        return jsonify({"status": "ok"})

    return app
