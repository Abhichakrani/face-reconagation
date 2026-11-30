"""Shared helpers for the data pipeline: paths, HTTP, name normalisation."""
from __future__ import annotations

import json
import re
import time
import unicodedata
from pathlib import Path

import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
RAW_DIR = DATA_DIR / "raw"
PHOTO_DIR = DATA_DIR / "photos"
DATASET_PATH = DATA_DIR / "politicians.json"

# Note: some legislature sites (e.g. assembly.nl.ca) reject any User-Agent containing "python-requests".
USER_AGENT = "CanadaPoliticianFaceID/0.1 (open-source portfolio project)"

# Statistics Canada SGC codes -> province / territory abbreviations.
SGC_TO_PROVINCE = {
    "10": "NL", "11": "PE", "12": "NS", "13": "NB", "24": "QC", "35": "ON",
    "46": "MB", "47": "SK", "48": "AB", "59": "BC", "60": "YT", "61": "NT", "62": "NU",
}

PROVINCE_NAMES = {
    "NL": "Newfoundland and Labrador", "PE": "Prince Edward Island", "NS": "Nova Scotia",
    "NB": "New Brunswick", "QC": "Quebec", "ON": "Ontario", "MB": "Manitoba",
    "SK": "Saskatchewan", "AB": "Alberta", "BC": "British Columbia", "YT": "Yukon",
    "NT": "Northwest Territories", "NU": "Nunavut",
}
PROVINCE_BY_NAME = {v.lower(): k for k, v in PROVINCE_NAMES.items()}


def make_session() -> requests.Session:
    s = requests.Session()
    s.headers["User-Agent"] = USER_AGENT
    retry = Retry(total=5, connect=2, backoff_factor=2, status_forcelist=(429, 500, 502, 503, 504),
                  respect_retry_after_header=True)
    s.mount("https://", HTTPAdapter(max_retries=retry))
    s.mount("http://", HTTPAdapter(max_retries=retry))
    return s


SESSION = make_session()


def get(url: str, *, polite_delay: float = 0.3, **kw) -> requests.Response:
    """GET with retries and a small delay so we don't hammer public servers."""
    kw.setdefault("timeout", (15, 60))  # (connect, read)
    r = SESSION.get(url, **kw)
    r.raise_for_status()
    time.sleep(polite_delay)
    return r


def strip_accents(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFKD", s) if not unicodedata.combining(c))


_HONORIFICS = re.compile(
    r"\b(the\s+)?(right\s+)?(honourable|honorable|hon|hon\.|dr|dr\.|mr|mrs|ms|mx|pc|ecc|kc|qc|mla|mpp|mp)\b\.?",
    re.I,
)


def normalize_name(name: str) -> str:
    """'Hon. Gagné, Raymonde' -> 'raymonde gagne'. Used only for matching records across sources."""
    name = name.strip()
    if "," in name:  # "Last, First" -> "First Last"
        last, _, first = name.partition(",")
        name = f"{first} {last}"
    name = strip_accents(name).lower()
    name = _HONORIFICS.sub(" ", name)
    name = re.sub(r"\([^)]*\)", " ", name)          # drop "(Ret'd)" etc.
    name = re.sub(r"[^a-z\s-]", " ", name).replace("-", " ")
    return re.sub(r"\s+", " ", name).strip()


def name_keys(name: str) -> set[str]:
    """Several match keys per name: full normalised form and first+last token form."""
    n = normalize_name(name)
    toks = [t for t in n.split() if len(t) > 1]  # drop middle initials
    keys = {n, " ".join(toks)}
    if len(toks) >= 2:
        keys.add(f"{toks[0]} {toks[-1]}")
    return {k for k in keys if k}


def slugify(s: str) -> str:
    s = strip_accents(s).lower()
    s = re.sub(r"[^a-z0-9]+", "-", s)
    return s.strip("-")


def save_json(obj, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=2), encoding="utf-8")


def load_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))
