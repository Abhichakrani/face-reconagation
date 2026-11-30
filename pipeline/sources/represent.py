"""Open North's Represent API: House of Commons + 12 provincial/territorial legislatures.

Docs: https://represent.opennorth.ca/api/
"""
from __future__ import annotations

import re

from pipeline.common import SGC_TO_PROVINCE, get
from pipeline.legislatures import Legislature

BASE = "https://represent.opennorth.ca"


def _province_from_boundary(boundary_url: str | None) -> str | None:
    # e.g. /boundaries/federal-electoral-districts-2023-representation-order/24010/ -> "24" -> QC
    if not boundary_url:
        return None
    m = re.search(r"/(\d{5})/?$", boundary_url)
    return SGC_TO_PROVINCE.get(m.group(1)[:2]) if m else None


def fetch(leg: Legislature) -> list[dict]:
    url = f"{BASE}/representatives/{leg.represent_set}/?limit=1000"
    rows = get(url).json()["objects"]
    out = []
    for r in rows:
        province = leg.province or _province_from_boundary(r.get("related", {}).get("boundary_url"))
        offices = [
            {k: o.get(k) for k in ("type", "postal", "tel", "fax") if o.get(k)}
            for o in r.get("offices", [])
        ]
        out.append({
            "name": r["name"].strip(),
            "first_name": (r.get("first_name") or "").strip(),
            "last_name": (r.get("last_name") or "").strip(),
            "title": r.get("elected_office") or leg.title,
            "district": r.get("district_name") or None,
            "province": province,
            "party": r.get("party_name") or None,
            "gender": r.get("gender") or None,
            "email": r.get("email") or None,
            "profile_url": r.get("url") or None,
            "personal_url": r.get("personal_url") or None,
            "photo_url": r.get("photo_url") or None,
            "offices": offices,
            "languages": (r.get("extra") or {}).get("preferred_languages") or [],
            "sources": [{"label": "Represent API (Open North)", "url": f"{BASE}/representatives/{leg.represent_set}/"}]
            + ([{"label": "Official profile", "url": r["url"]}] if r.get("url") else
               [{"label": "Official website", "url": r["source_url"]}] if r.get("source_url") else []),
        })
    return out
