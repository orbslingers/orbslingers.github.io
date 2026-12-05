"""Workshop API client — reads approved mods via Firestore REST (no auth needed
for public reads governed by security rules) and downloads mod files."""
import json
import os
from dataclasses import dataclass, field

import requests

CONFIG_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "config.json")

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


def load_config() -> dict:
    try:
        with open(CONFIG_PATH, "r", encoding="utf-8") as f:
            return json.load(f)
    except OSError:
        return {}


def save_config(cfg: dict) -> None:
    with open(CONFIG_PATH, "w", encoding="utf-8") as f:
        json.dump(cfg, f, indent=2)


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


def download_mod(mod: Mod, dest_path: str, progress_cb=None) -> None:
    """Download mod.fileUrl to dest_path with optional progress callback (0-100)."""
    if not mod.file_url:
        raise RuntimeError("no fileUrl")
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
