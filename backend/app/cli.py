import click

from .extensions import db
from .models import User


def register(app):
    @app.cli.command("make-admin")
    @click.argument("email")
    def make_admin(email):
        # to promote user to admin
        user = db.session.execute(
            db.select(User).filter_by(email=email.strip().lower())
        ).scalar_one_or_none()
        if user is None:
            click.echo("No user with that email")
            return
        user.role = "admin"
        db.session.commit()
        click.echo(f"{user.email} is now an admin")
