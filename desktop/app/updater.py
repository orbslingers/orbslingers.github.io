"""Update check against GitHub Releases (repo configurable in config.json).

Default repo: orbslingers/orbslingers.github.io — the same repo hosts the
website AND the launcher releases, keeping things simple.
"""
import json
import os
import sys
import urllib.request

import api

DEFAULT_REPO = "orbslingers/orbslingers.github.io"
VERSION = "0.9.0"  # bump together with git tags vX.Y.Z


def repo_slug() -> str:
    return (api.load_config().get("repo") or DEFAULT_REPO).strip() or DEFAULT_REPO


def releases_url() -> str:
    return f"https://api.github.com/repos/{repo_slug()}/releases/latest"


def download_page_url() -> str:
    return f"https://github.com/{repo_slug()}/releases/latest"


def _version_tuple(v: str):
    parts = []
    for p in (v or "0.0.0").lstrip("vV").split("."):
        try:
            parts.append(int(p))
        except ValueError:
            parts.append(0)
    while len(parts) < 3:
        parts.append(0)
    return tuple(parts[:3])


def check_latest(timeout: float = 8.0) -> dict | None:
    """Return latest release info dict or None if unavailable/not newer."""
    try:
        req = urllib.request.Request(
            releases_url(),
            headers={"User-Agent": "OrbSlingersLauncher", "Accept": "application/vnd.github+json"},
        )
        with urllib.request.urlopen(req, timeout=timeout) as r:
            data = json.loads(r.read().decode("utf-8"))
    except Exception:
        return None
    tag = data.get("tag_name", "")
    if _version_tuple(tag) <= _version_tuple(VERSION):
        return None
    assets = [
        {"name": a.get("name", ""), "url": a.get("browser_download_url", "")}
        for a in data.get("assets", [])
        if a.get("browser_download_url")
    ]
    return {"tag": tag, "name": data.get("name", tag), "assets": assets, "url": data.get("html_url", download_page_url())}
