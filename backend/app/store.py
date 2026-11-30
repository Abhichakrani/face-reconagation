"""Politician records: loading, search and serialisation for the API."""
from __future__ import annotations

import json
from collections import Counter
from datetime import date
from pathlib import Path

from .config import DATASET_PATH


def _age(dob: str | None) -> int | None:
    if not dob:
        return None
    try:
        y, m, d = (int(x) for x in dob[:10].split("-"))
        born = date(y, m, d)
    except ValueError:
        return None
    today = date.today()
    return today.year - born.year - ((today.month, today.day) < (born.month, born.day))


def _fold(s: str) -> str:
    import unicodedata
    return "".join(c for c in unicodedata.normalize("NFKD", s or "") if not unicodedata.combining(c)).lower()


class PoliticianStore:
    def __init__(self, path: Path = DATASET_PATH):
        raw = json.loads(path.read_text(encoding="utf-8"))
        self.generated_at: str = raw.get("generated_at", "")
        self.people: list[dict] = raw["politicians"]
        self.by_id = {p["id"]: p for p in self.people}
        self._search_text = {p["id"]: _fold(" ".join(filter(None, [
            p["name"], p.get("district"), p.get("party"), p.get("province_name"), p.get("legislature_short"),
        ]))) for p in self.people}

    def get(self, pid: str) -> dict | None:
        return self.by_id.get(pid)

    @staticmethod
    def photo_url(p: dict) -> str | None:
        return f"/photos/{p['primary_photo']}" if p.get("primary_photo") else p.get("photo_url")

    def summary(self, p: dict) -> dict:
        return {
            "id": p["id"],
            "name": p["name"],
            "title": p.get("title"),
            "party": p.get("party"),
            "district": p.get("district"),
            "province": p.get("province"),
            "legislature": p.get("legislature"),
            "legislature_short": p.get("legislature_short"),
            "level": p.get("level"),
            "photo": self.photo_url(p),
        }

    def detail(self, p: dict) -> dict:
        wd = p.get("wikidata") or {}
        return {
            **self.summary(p),
            "first_name": p.get("first_name"),
            "last_name": p.get("last_name"),
            "legislature_name": p.get("legislature_name"),
            "province_name": p.get("province_name"),
            "role": p.get("role"),
            "gender": p.get("gender"),
            "email": p.get("email"),
            "profile_url": p.get("profile_url"),
            "personal_url": p.get("personal_url"),
            "offices": p.get("offices") or [],
            "languages": p.get("languages") or [],
            "senate": p.get("senate"),
            "date_of_birth": wd.get("date_of_birth"),
            "age": _age(wd.get("date_of_birth")),
            "birthplace": wd.get("birthplace"),
            "education": wd.get("education") or [],
            "occupations": wd.get("occupations") or [],
            "description": wd.get("description"),
            "wikipedia": wd.get("wikipedia"),
            "reference_photos": [f"/photos/{ph['file']}" for ph in p.get("photos", [])],
            "reference_faces": p.get("reference_faces", 0),
            "sources": p.get("sources") or [],
        }

    def search(self, q: str = "", legislature: str | None = None, province: str | None = None,
               party: str | None = None, limit: int = 48, offset: int = 0) -> tuple[int, list[dict]]:
        terms = _fold(q).split()
        hits = [
            p for p in self.people
            if (not legislature or p.get("legislature") == legislature)
            and (not province or p.get("province") == province)
            and (not party or p.get("party") == party)
            and all(t in self._search_text[p["id"]] for t in terms)
        ]
        hits.sort(key=lambda p: (p.get("last_name") or p["name"]).lower())
        return len(hits), [self.summary(p) for p in hits[offset:offset + limit]]

    def facets(self) -> dict:
        legs: dict[str, dict] = {}
        for p in self.people:
            leg = legs.setdefault(p["legislature"], {"key": p["legislature"], "name": p.get("legislature_short"),
                                                     "level": p.get("level"), "count": 0})
            leg["count"] += 1
        return {
            "generated_at": self.generated_at,
            "total": len(self.people),
            "legislatures": list(legs.values()),
            "provinces": sorted(Counter(p.get("province") for p in self.people if p.get("province")).items()),
            "parties": Counter(p.get("party") for p in self.people if p.get("party")).most_common(),
        }
