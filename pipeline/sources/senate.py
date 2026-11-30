"""Senate of Canada (sencanada.ca). Not covered by Represent, so we parse the site's own list views."""
from __future__ import annotations

from urllib.parse import urljoin

from bs4 import BeautifulSoup

from pipeline.common import get
from pipeline.legislatures import Legislature

BASE = "https://sencanada.ca"
AJAX = BASE + "/umbraco/surface/SenatorsAjax/GetSenators?displayFor={view}&Lang=en"

AFFILIATIONS = {
    "C": "Conservative Party of Canada",
    "CSG": "Canadian Senators Group",
    "ISG": "Independent Senators Group",
    "PSG": "Progressive Senate Group",
    "Non-affiliated": "Non-affiliated",
}


def _photos_by_slug() -> dict[str, str]:
    soup = BeautifulSoup(get(AJAX.format(view="senatorstiles")).text, "html.parser")
    photos = {}
    for card in soup.select(".sc-senators-political-card"):
        a = card.select_one("a.sc-senators-political-card-photo")
        img = card.select_one("img")
        if not a or not img or not img.get("src"):
            continue
        src = img["src"].split("?")[0]  # drop the ?width=264 resize -> original image
        photos[a["href"]] = urljoin(BASE, src)
    return photos


_profiles_reachable = True


def _photo_from_profile(profile_url: str) -> str | None:
    """The tiles view only lists senators holding leadership roles; the rest need their profile page.

    If one profile fetch fails we stop trying (circuit breaker) - the photo step falls back to Wikidata.
    """
    global _profiles_reachable
    if not _profiles_reachable:
        return None
    try:
        soup = BeautifulSoup(get(profile_url, polite_delay=1.0, timeout=30).text, "html.parser")
    except Exception as e:
        print(f"    senate profiles unreachable ({type(e).__name__}); falling back to Wikidata photos")
        _profiles_reachable = False
        return None
    for img in soup.find_all("img"):
        src = img.get("src") or ""
        if "/media/" in src and "sen_pho" in src:
            return urljoin(BASE, src.split("?")[0])
    og = soup.find("meta", property="og:image")
    return urljoin(BASE, og["content"].split("?")[0]) if og and og.get("content") else None


def fetch(leg: Legislature) -> list[dict]:
    photos = _photos_by_slug()
    soup = BeautifulSoup(get(AJAX.format(view="senatorslist")).text, "html.parser")
    out = []
    for tr in soup.select("table tbody tr"):
        tds = tr.find_all("td")
        if len(tds) < 6:
            continue
        a = tds[0].find("a")
        if not a:
            continue
        last, _, first = a.get_text(strip=True).partition(",")
        aff = tds[1].get_text(strip=True)
        province = (tds[2].get("data-search") or "").replace("province-", "") or None
        href = a["href"]
        out.append({
            "name": f"{first.strip()} {last.strip()}",
            "first_name": first.strip(),
            "last_name": last.strip(),
            "title": "Senator",
            "district": tds[2].get_text(strip=True),   # senators represent a province / division
            "province": province,
            "party": AFFILIATIONS.get(aff, aff),
            "gender": {"gender-man": "M", "gender-woman": "F"}.get(tds[3].get("data-search", "")),
            "profile_url": urljoin(BASE, href),
            "photo_url": photos.get(href) or _photo_from_profile(urljoin(BASE, href)),
            "senate": {
                "appointed": tds[3].get_text(strip=True) or None,
                "retirement": tds[4].get_text(strip=True) or None,
                "nominated_by": tds[5].get_text(" ", strip=True) or None,
            },
            "sources": [
                {"label": "Senate of Canada", "url": BASE + "/en/senators/"},
                {"label": "Official profile", "url": urljoin(BASE, href)},
            ],
        })
    return out
