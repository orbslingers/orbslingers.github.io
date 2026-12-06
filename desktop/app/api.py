"""Workshop API client — reads approved mods via Firestore REST (no auth needed
for public reads governed by security rules) and downloads mod files."""
import json
import os
import sys
import shutil
from dataclasses import dataclass, field
from urllib.parse import urlparse

import requests

def _default_config_path() -> str:
    if getattr(sys, "frozen", False):
        # Packaged exe: user-writable config in %LOCALAPPDATA%.
        base = os.environ.get("LOCALAPPDATA") or os.path.expanduser("~")
        return os.path.join(base, "OrbSlingersLauncher", "config.json")
    return os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "config.json")


CONFIG_PATH = _default_config_path()
CONFIG_TEMPLATE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "config.json")

FIRESTORE_BASE = "https://firestore.googleapis.com/v1/projects/{pid}/databases/(default)/documents"


@dataclass
class Mod:
    id: str
    title: str = ""
    game: str = ""
    version: str = ""
    description: str = ""
    tags: list = field(default_factory=list)
    downloads: int = 0
    rating_avg: float = 0.0
    author_name: str = ""
    screenshot_urls: list = field(default_factory=list)
    file_url: str = ""
    file_name: str = ""
    file_size: int = 0
    sha256: str = ""
    status: str = ""
    contains_executables: bool = False


def load_config() -> dict:
    # First run of packaged exe: seed user config from the bundled template.
    if getattr(sys, "frozen", False) and not os.path.exists(CONFIG_PATH):
        try:
            os.makedirs(os.path.dirname(CONFIG_PATH), exist_ok=True)
            shutil.copyfile(CONFIG_TEMPLATE, CONFIG_PATH)
        except OSError:
            pass
    try:
        with open(CONFIG_PATH, "r", encoding="utf-8") as f:
            return json.load(f)
    except OSError:
        return {}


def save_config(cfg: dict) -> None:
    os.makedirs(os.path.dirname(CONFIG_PATH), exist_ok=True)
    with open(CONFIG_PATH, "w", encoding="utf-8") as f:
        json.dump(cfg, f, indent=2, ensure_ascii=False)


def _scalar(v):
    """Extract a scalar from a Firestore REST value object."""
    if not isinstance(v, dict):
        return v
    for k in ("stringValue", "integerValue", "doubleValue", "booleanValue", "timestampValue"):
        if k in v:
            val = v[k]
            if k == "integerValue":
                try:
                    return int(val)
                except (TypeError, ValueError):
                    return 0
            if k == "doubleValue":
                try:
                    return float(val)
                except (TypeError, ValueError):
                    return 0.0
            return val
    return None


def _doc_to_mod(doc: dict) -> Mod:
    fields = doc.get("fields", {})
    name = doc.get("name", "")
    mod_id = name.rsplit("/", 1)[-1]
    tags = fields.get("tags", {}).get("arrayValue", {}).get("values", [])
    shots = fields.get("screenshotUrls", {}).get("arrayValue", {}).get("values", [])
    return Mod(
        id=mod_id,
        title=_scalar(fields.get("title")) or "",
        game=_scalar(fields.get("game")) or "",
        version=_scalar(fields.get("version")) or "",
        description=_scalar(fields.get("description")) or "",
        tags=[_scalar(t) or "" for t in tags],
        downloads=_scalar(fields.get("downloads")) or 0,
        rating_avg=_scalar(fields.get("ratingAvg")) or 0.0,
        author_name=_scalar(fields.get("authorName")) or "",
        screenshot_urls=[_scalar(s) or "" for s in shots],
        file_url=_scalar(fields.get("fileUrl")) or "",
        file_name=_scalar(fields.get("fileName")) or "",
        file_size=_scalar(fields.get("fileSize")) or 0,
        sha256=_scalar(fields.get("sha256")) or "",
        status=_scalar(fields.get("status")) or "",
        contains_executables=bool(_scalar(fields.get("containsExecutables"))),
    )


def list_mods(api_key: str, project_id: str, status: str = "approved", limit: int = 100) -> list[Mod]:
    """Query Firestore REST for mods with the given status."""
    if not api_key or not project_id or api_key.startswith("PASTE"):
        raise RuntimeError("apiKey")
    url = f"{FIRESTORE_BASE.format(pid=project_id)}:runQuery"
    body = {
        "structuredQuery": {
            "from": [{"collectionId": "mods"}],
            "where": {
                "fieldFilter": {
                    "field": {"fieldPath": "status"},
                    "op": "EQUAL",
                    "value": {"stringValue": status},
                }
            },
            "orderBy": [{"field": {"fieldPath": "createdAt"}, "direction": "DESCENDING"}],
            "limit": limit,
        }
    }
    r = requests.post(url, params={"key": api_key}, json=body, timeout=20)
    r.raise_for_status()
    out = []
    for row in r.json():
        doc = row.get("document")
        if doc:
            out.append(_doc_to_mod(doc))
    return out


def get_mod(api_key: str, project_id: str, mod_id: str) -> Mod | None:
    """Fetch a single mod document by ID (public read; rules allow approved mods)."""
    if not api_key or not project_id or api_key.startswith("PASTE"):
        raise RuntimeError("apiKey")
    url = f"{FIRESTORE_BASE.format(pid=project_id)}/mods/{mod_id}"
    r = requests.get(url, params={"key": api_key}, timeout=20)
    if r.status_code == 404:
        return None
    r.raise_for_status()
    return _doc_to_mod(r.json())


# External hosts allowed for admin-registered large mods (GitHub Releases etc.).
# Keep in sync with src/uploadLimits.ts and firestore.rules.
_EXTERNAL_HOSTS = ("github.com", "githubusercontent.com")


def _url_allowed(url: str, supabase_url: str) -> bool:
    """https only; host must be our Supabase project or an allowed external host."""
    try:
        u = urlparse(url)
    except Exception:
        return False
    if u.scheme != "https" or not u.hostname:
        return False
    host = u.hostname.lower()
    supa_host = (urlparse(supabase_url).hostname or "").lower()
    if supa_host and host == supa_host:
        return True
    return any(host == d or host.endswith("." + d) for d in _EXTERNAL_HOSTS)


def download_mod(mod: Mod, dest_path: str, progress_cb=None) -> None:
    """Download mod.fileUrl to dest_path with optional progress callback (0-100).

    Only https URLs on OUR Supabase project are allowed — prevents a forged
    mod doc from making the launcher fetch arbitrary hosts.
    """
    if not mod.file_url:
        raise RuntimeError("no fileUrl")
    cfg = load_config()
    supa = (cfg.get("supabaseUrl") or "").rstrip("/")
    if not supa.lower().startswith("https://"):
        raise RuntimeError("supabaseUrl")
    if not _url_allowed(mod.file_url, supa):
        raise RuntimeError("fileUrl_domain")
    with requests.get(mod.file_url, stream=True, timeout=60) as r:
        r.raise_for_status()
        total = int(r.headers.get("content-length", 0))
        done = 0
        with open(dest_path, "wb") as f:
            for chunk in r.iter_content(chunk_size=1 << 16):
                if not chunk:
                    continue
                f.write(chunk)
                done += len(chunk)
                if progress_cb and total:
                    progress_cb(int(done * 100 / total))
