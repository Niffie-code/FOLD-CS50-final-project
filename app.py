"""Fold's Flask entry point. Initial authentication implementation assisted by OpenAI Codex."""
import base64
import hashlib
import os
import secrets
import time
from datetime import timedelta
from pathlib import Path
from urllib.parse import urlencode, urlparse
from uuid import UUID

import requests
from flask import Flask, abort, flash, redirect, render_template, render_template_string, request, session, url_for

ROOT = Path(__file__).resolve().parent


app = Flask(__name__, static_folder="dist", static_url_path="/assets")


def configure_app():
    origin = (os.environ.get("APP_ORIGIN") or "https://" + os.environ["VERCEL_PROJECT_PRODUCTION_URL"]).rstrip("/")
    supabase = os.environ["SUPABASE_URL"].rstrip("/")
    key = os.environ["SUPABASE_PUBLISHABLE_KEY"]
    secret = os.environ["FLASK_SECRET_KEY"]
    parsed = urlparse(origin)
    local = parsed.scheme == "http" and parsed.hostname in {"localhost", "127.0.0.1"}
    if (not local and parsed.scheme != "https") or not parsed.netloc or parsed.path or parsed.query or parsed.fragment:
        raise ValueError("Set APP_ORIGIN to an HTTPS origin or HTTP localhost.")
    if len(secret) < 32 or not supabase.startswith("https://") or not key:
        raise ValueError("Check the Flask secret and Supabase settings.")

    app.config.update(SECRET_KEY=secret, SESSION_COOKIE_NAME="fold_session" if local else "__Host-fold_session",
                      SESSION_COOKIE_SECURE=not local, SESSION_COOKIE_HTTPONLY=True,
                      SESSION_COOKIE_SAMESITE="Lax", SESSION_REFRESH_EACH_REQUEST=False,
                      PERMANENT_SESSION_LIFETIME=timedelta(hours=1), MAX_CONTENT_LENGTH=16384)
    index = (ROOT / "dist/index.html").read_text().replace(
        "<head>", '<head><base href="/assets/">', 1
    ).replace('<html lang="en">', '<html lang="en" data-account="{{ uid }}">', 1).replace(
        '<button id="search">', '<div class="account-actions">{% include "account_link.html" %}<button id="search">', 1
    ).replace("</button></header>", "</button></div></header>", 1)
    index = index.replace("STUDENT WORKSPACE", "{% if uid %}MY WORKSPACE{% else %}STUDENT WORKSPACE{% endif %}", 1)
    callback = origin + "/auth/callback"

    @app.before_request
    def protect_forms():
        if request.method == "POST":
            token = session.get("csrf")
            if not token or not secrets.compare_digest(token.encode(), request.form.get("csrf", "").encode()):
                abort(403)

    @app.after_request
    def privacy(response):
        if request.endpoint != "static":
            response.headers["Cache-Control"] = "no-store"
            response.headers["Referrer-Policy"] = "no-referrer"
        return response

    def post(path, data):
        response = requests.post(supabase + "/auth/v1/" + path, headers={"apikey": key},
                                 json=data, timeout=10, allow_redirects=False)
        response.raise_for_status()
        return response.json()

    def finish(data):
        # Only the Supabase response supplies the account identifier. Provider tokens
        # stay out of browser storage and are discarded after establishing the session.
        user_id = str(UUID(data["user"]["id"]))
        email = data["user"]["email"]
        if not email or not data.get("access_token"):
            raise ValueError("Missing authenticated identity")
        session.clear()
        session.permanent = True
        session.update(uid=user_id, email=email, csrf=secrets.token_urlsafe(32))
        return redirect("/")

    def auth_error(message):
        flash(message)
        return redirect(url_for("account"))

    @app.get("/")
    def home():
        if session.get("uid"):
            return redirect(url_for("workspace"))
        return render_template("landing.html")

    @app.get("/workspace")
    def workspace():
        return render_template_string(index, uid=session.get("uid", ""))

    @app.get("/account")
    def account():
        session.setdefault("csrf", secrets.token_urlsafe(32))
        google_enabled = None
        if not session.get("uid"):
            try:
                settings = requests.get(supabase + "/auth/v1/settings",
                                        headers={"apikey": key}, timeout=3)
                settings.raise_for_status()
                google_enabled = settings.json()["external"]["google"]
            except (requests.RequestException, KeyError, ValueError, TypeError):
                pass
        return render_template("account.html", google_enabled=google_enabled)

    @app.post("/auth/email")
    def email():
        address = request.form.get("email", "").strip()
        if not address or len(address) > 254 or "@" not in address:
            return auth_error("Enter a valid email address.")
        try:
            post("otp", {"email": address, "create_user": True})
        except requests.HTTPError as exc:
            if exc.response.status_code == 429:
                return auth_error("Too many requests. Wait a minute before requesting another code.")
            if exc.response.status_code >= 500:
                return auth_error("Fold’s email service could not send a code. Please try again after the mail service is restored.")
            return auth_error("The sign-in service declined the email request. Check the address or contact the workspace owner.")
        except (ValueError, requests.RequestException):
            return auth_error("Fold could not reach the sign-in service. Please try again shortly.")
        session["pending_email"] = address
        return redirect(url_for("account"))

    @app.post("/auth/verify")
    def verify():
        if not session.get("pending_email"):
            return auth_error("Request a new email code.")
        try:
            return finish(post("verify", {"email": session["pending_email"], "type": "email",
                                          "token": request.form.get("code", "").strip()}))
        except (KeyError, TypeError, ValueError, requests.RequestException):
            return auth_error("The code could not be verified. Try again or request a new code.")

    @app.post("/auth/google")
    def google():
        verifier = secrets.token_urlsafe(64)
        challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).decode().rstrip("=")
        session.update(verifier=verifier, started=time.time())
        params = urlencode(dict(provider="google", redirect_to=callback,
                                code_challenge=challenge, code_challenge_method="s256"))
        return redirect(supabase + "/auth/v1/authorize?" + params)

    @app.get("/auth/callback")
    def google_callback():
        verifier = session.pop("verifier", None)
        started = session.pop("started", 0)
        code = request.args.get("code")
        if not verifier or not code or time.time() - started > 600:
            return auth_error("Google sign-in expired or was cancelled. Please try again.")
        try:
            return finish(post("token?grant_type=pkce", {"auth_code": code, "code_verifier": verifier}))
        except (KeyError, TypeError, ValueError, requests.RequestException):
            return auth_error("Google sign-in could not be completed. Please try again.")

    @app.post("/auth/logout")
    def logout():
        session.clear()
        return redirect("/")

    return app


configure_app()
