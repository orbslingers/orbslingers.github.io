"""Google sign-in via loopback OAuth 2.0 (installed-app flow).

Flow:
  1. Open system browser to Google consent screen.
  2. Google redirects to http://127.0.0.1:<PORT>/?code=...&scope=...
  3. Local HTTP server catches the code, exchanges it for tokens.
  4. Tokens + profile are stored in config.json (google section).

Required setup (one-time, see desktop/README.md):
  Google Cloud Console → APIs & Services → Credentials →
  Create OAuth client ID → Application type: "Desktop app" →
  Authorized redirect URI: http://127.0.0.1:8973/
"""
import json
import threading
import time
import urllib.parse
import webbrowser
from http.server import BaseHTTPRequestHandler, HTTPServer

import requests

import api

PORT = 8973
AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
TOKEN_URL = "https://oauth2.googleapis.com/token"
USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo"
SCOPES = "openid email profile"


def _cfg():
    return api.load_config()


def _save_google(data: dict) -> None:
    cfg = api.load_config()
    cfg["google"] = data
    api.save_config(cfg)


def session() -> dict | None:
    """Return stored Google session dict or None."""
    return _cfg().get("google")


def logout() -> None:
    cfg = api.load_config()
    cfg.pop("google", None)
    api.save_config(cfg)


def login(parent=None, status_cb=None) -> dict | None:
    """Run the loopback OAuth flow. Returns session dict or None on failure/cancel."""
    cfg = _cfg()
    client_id = (cfg.get("googleClientId") or "").strip()
    client_secret = (cfg.get("googleClientSecret") or "").strip()
    if not client_id or client_id.startswith("PASTE"):
        if status_cb:
            status_cb("missing_client_id")
        return None

    redirect_uri = f"http://127.0.0.1:{PORT}/"
    params = {
        "client_id": client_id,
        "redirect_uri": redirect_uri,
        "response_type": "code",
        "scope": SCOPES,
        "access_type": "offline",
        "prompt": "consent",
    }
    auth_url = AUTH_URL + "?" + urllib.parse.urlencode(params)

    result = {}
    done = threading.Event()

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):  # noqa: N802
            q = urllib.parse.urlparse(self.path).query
            qs = urllib.parse.parse_qs(q)
            code = qs.get("code", [None])[0]
            err = qs.get("error", [None])[0]
            if code:
                result["code"] = code
            elif err:
                result["error"] = err
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.end_headers()
            self.wfile.write(
                b"<html><body style='background:#0b0e1a;color:#e8eaf6;font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh'>"
                b"<h2>OrbSlingers Launcher</h2><p>Login complete - you can close this tab and return to the launcher.</p></body></html>"
            )
            done.set()

        def log_message(self, *a):  # silence
            pass

    try:
        server = HTTPServer(("127.0.0.1", PORT), Handler)
    except OSError:
        if status_cb:
            status_cb("port_busy")
        return None

    threading.Thread(target=server.serve_forever, daemon=True).start()
    webbrowser.open(auth_url)
    if status_cb:
        status_cb("waiting_browser")

    # Wait up to 5 minutes for the redirect.
    got = done.wait(timeout=300)
    server.shutdown()

    if not got or "code" not in result:
        return None

    try:
        tok = requests.post(TOKEN_URL, data={
            "code": result["code"],
            "client_id": client_id,
            "client_secret": client_secret,
            "redirect_uri": redirect_uri,
            "grant_type": "authorization_code",
        }, timeout=20)
        tok.raise_for_status()
        tokens = tok.json()

        info = requests.get(
            USERINFO_URL,
            headers={"Authorization": f"Bearer {tokens['access_token']}"},
            timeout=20,
        )
        info.raise_for_status()
        profile = info.json()
    except requests.RequestException:
        return None

    session_data = {
        "email": profile.get("email", ""),
        "name": profile.get("name", ""),
        "picture": profile.get("picture", ""),
        "accessToken": tokens.get("access_token", ""),
        "refreshToken": tokens.get("refresh_token", ""),
        "expiresAt": int(time.time()) + int(tokens.get("expires_in", 3600)),
        "loginAt": time.time(),
    }
    _save_google(session_data)
    return session_data
