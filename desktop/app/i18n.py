"""Tiny i18n: JSON dict per language, tr(key) lookup."""
import json
import os

import sys
_DIR = os.path.join(getattr(sys, "_MEIPASS", os.path.dirname(os.path.abspath(__file__))), "i18n")
_cache: dict[str, dict] = {}
_lang = "id"


def set_language(code: str) -> None:
    global _lang
    _lang = code if code in ("id", "en") else "id"


def get_language() -> str:
    return _lang


def _load(code: str) -> dict:
    if code not in _cache:
        path = os.path.join(_DIR, f"{code}.json")
        try:
            with open(path, "r", encoding="utf-8") as f:
                _cache[code] = json.load(f)
        except OSError:
            _cache[code] = {}
    return _cache[code]


def tr(key: str) -> str:
    return _load(_lang).get(key) or _load("en").get(key) or key
