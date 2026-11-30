"""Newfoundland and Labrador House of Assembly (assembly.nl.ca).

Used as the primary NL source because Represent's NL data lagged behind the 2025 election.
The member list lives in a JS file; each profile page "YourMember/<LastFirst>.aspx" has a photo at
"YourMember/BioPhotos/<LastFirst>.jpg".
"""
from __future__ import annotations

import html
import re
from urllib.parse import urljoin

from pipeline.common import get
from pipeline.legislatures import Legislature

BASE = "https://www.assembly.nl.ca"

_ENTRY = re.compile(r"\{(.*?)\}", re.S)
_FIELD = re.compile(r"(\w+):\s*'((?:[^'\\]|\\.)*)'")


def fetch(leg: Legislature) -> list[dict]:
    js = get(BASE + "/js/members-index.js").text
    out = []
    for block in _ENTRY.findall(js):
        f = {k: html.unescape(v.replace("\\'", "'")) for k, v in _FIELD.findall(block)}
        m = re.search(r'href="([^"]+\.aspx)">([^<]+)</a>', f.get("name", ""))
        if not m:
            continue
        href, display = m.groups()
        last, _, first = display.partition(",")
        email = re.search(r"mailto:([^\"]+)", f.get("email", ""))
        profile = urljoin(BASE, href)
        out.append({
            "name": f"{first.strip()} {last.strip()}",
            "first_name": first.strip(),
            "last_name": last.strip(),
            "title": "MHA",
            "district": f.get("district") or None,
            "province": "NL",
            "party": f.get("party") or None,
            "email": email.group(1) if email else None,
            "profile_url": profile,
            "photo_url": urljoin(BASE, href.replace("/YourMember/", "/YourMember/BioPhotos/").replace(".aspx", ".jpg")),
            "offices": [{"type": "constituency", "tel": f["phone"]}] if f.get("phone") else [],
            "sources": [
                {"label": "NL House of Assembly", "url": BASE + "/Members/members.aspx"},
                {"label": "Official profile", "url": profile},
            ],
        })
    return out
