"""Legislative Assembly of Nunavut (assembly.nu.ca). Not covered by Represent.

Nunavut uses consensus government, so members have no party affiliation.
"""
from __future__ import annotations

import re
from urllib.parse import urljoin

from bs4 import BeautifulSoup

from pipeline.common import get
from pipeline.legislatures import Legislature

BASE = "https://www.assembly.nu.ca"


def fetch(leg: Legislature) -> list[dict]:
    soup = BeautifulSoup(get(BASE + "/members/mla").text, "html.parser")
    out = []
    for row in soup.select(".view-member .views-row"):
        name_el = row.select_one(".views-field-field-member-name")
        if not name_el:
            continue
        name = re.sub(r"^(The\s+)?Honourable\s+", "", name_el.get_text(strip=True))
        district_el = row.select_one(".views-field-field-member-mla .field-content")
        img = row.select_one("img")
        link = row.select_one("a")
        photo = None
        if img and img.get("src"):
            # Drupal image style -> original upload (larger, better for face recognition)
            photo = urljoin(BASE, img["src"].split("?")[0].replace("/styles/member_image/public/", "/"))
        role = None
        h3 = row.find_previous("h3")
        if h3 and h3.get_text(strip=True) not in ("Members", "Regular Members"):
            role = h3.get_text(strip=True)
        out.append({
            "name": name,
            "first_name": name.split()[0],
            "last_name": name.split()[-1],
            "title": "MLA",
            "district": district_el.get_text(strip=True) if district_el else None,
            "province": "NU",
            "party": "Non-partisan (consensus government)",
            "role": role,
            "profile_url": urljoin(BASE, link["href"]) if link else None,
            "photo_url": photo,
            "sources": [{"label": "Legislative Assembly of Nunavut", "url": BASE + "/members/mla"}],
        })
    return out
