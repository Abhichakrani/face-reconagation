"""Step 2: download reference photos for every politician.

For each person we try:
  - the official portrait from their legislature ("official")
  - their Wikidata / Wikimedia Commons image(s) ("wikimedia")
Images are validated (must decode), converted to JPEG and stored at data/photos/<id>/<kind>_<n>.jpg.
The list of saved photos is written back into data/politicians.json under "photos".

Speed / politeness rules (learned the hard way):
  * No automatic retry-sleeps: Wikimedia answers 429 with "Retry-After: 600", which used to
    freeze every worker for 10 minutes.
  * Per-host circuit breaker: after 3 failures in a row (timeout / 403 / 429) a host is skipped for
    the rest of the run (e.g. sencanada.ca when it is down, sites that refuse automated clients).
  * Official photos are fetched in parallel (many different hosts); Wikimedia photos are fetched
    sequentially afterwards through the Commons API at a gentle rate.

Usage:
    python -m pipeline.download_photos            # skip files that already exist
    python -m pipeline.download_photos --refresh  # re-download everything
"""
from __future__ import annotations

import argparse
import threading
import time
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor, as_completed
from urllib.parse import unquote, urlparse

import cv2
import numpy as np
import requests
from tqdm import tqdm

from pipeline.common import DATASET_PATH, PHOTO_DIR, USER_AGENT, load_json, save_json

MAX_SIDE = 1200          # we never need more than this for face recognition
MAX_WIKI_IMAGES = 3
HOST_FAIL_LIMIT = 3
COMMONS_API = "https://commons.wikimedia.org/w/api.php"
COMMONS_DELAY = 0.5      # seconds between Wikimedia requests

SESSION = requests.Session()  # deliberately no urllib3 Retry: we handle failures ourselves
SESSION.headers["User-Agent"] = USER_AGENT

_fail_lock = threading.Lock()
_host_fails: dict[str, int] = defaultdict(int)
_dead_hosts: set[str] = set()


def _record(host: str, ok: bool) -> None:
    with _fail_lock:
        if ok:
            _host_fails[host] = 0
            return
        _host_fails[host] += 1
        if _host_fails[host] >= HOST_FAIL_LIMIT and host not in _dead_hosts:
            _dead_hosts.add(host)
            tqdm.write(f"  skipping {host} for the rest of this run (repeated failures)")


def fetch_image(url: str) -> np.ndarray | None:
    host = urlparse(url).netloc
    if host in _dead_hosts:
        return None
    try:
        r = SESSION.get(url, timeout=(10, 30))
    except requests.RequestException:
        _record(host, False)
        return None
    if r.status_code != 200:
        # 404 = this person has no photo there; anything else (403/429/5xx) counts against the host
        _record(host, r.status_code == 404)
        return None
    _record(host, True)
    img = cv2.imdecode(np.frombuffer(r.content, np.uint8), cv2.IMREAD_COLOR)
    if img is None or min(img.shape[:2]) < 40:
        return None
    h, w = img.shape[:2]
    scale = MAX_SIDE / max(h, w)
    if scale < 1:
        img = cv2.resize(img, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_AREA)
    return img


def save(p: dict, name: str, url: str, img: np.ndarray) -> dict:
    folder = PHOTO_DIR / p["id"]
    folder.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(folder / f"{name}.jpg"), img, [cv2.IMWRITE_JPEG_QUALITY, 92])
    return {"file": f"{p['id']}/{name}.jpg", "kind": name.split("_")[0], "source": url}


def existing(p: dict, name: str, url: str) -> dict | None:
    path = PHOTO_DIR / p["id"] / f"{name}.jpg"
    return {"file": f"{p['id']}/{name}.jpg", "kind": name.split("_")[0], "source": url} if path.exists() else None


# ---------------------------------------------------------------- official portraits (parallel)

def official(p: dict, refresh: bool) -> list[dict]:
    url = p.get("photo_url")
    if not url:
        return []
    if not refresh and (hit := existing(p, "official_0", url)):
        return [hit]
    img = fetch_image(url)
    return [save(p, "official_0", url, img)] if img is not None else []


# ---------------------------------------------------------------- Wikimedia (sequential, polite)

def commons_title(url: str) -> str:
    # http://commons.wikimedia.org/wiki/Special:FilePath/Some%20Name.jpg -> "File:Some Name.jpg"
    return "File:" + unquote(url.rsplit("/", 1)[-1])


def commons_thumbs(titles: list[str]) -> dict[str, str]:
    """Resolve titles to thumbnail URLs: 500px, or 250px for images too small for a 500px thumbnail."""
    out = _commons_thumbs(titles, 500)
    small = [t for t, u in out.items() if "/thumb/" not in u]
    if small:
        out.update({t: u for t, u in _commons_thumbs(small, 250).items() if "/thumb/" in u})
    return out


def _commons_thumbs(titles: list[str], width: int) -> dict[str, str]:
    """Resolve Commons file titles to thumbnail URLs of the given width, 50 per API call."""
    out: dict[str, str] = {}
    for i in range(0, len(titles), 50):
        chunk = titles[i:i + 50]
        try:
            r = SESSION.get(COMMONS_API, timeout=(10, 60), params={
                # 500px is plenty for face recognition, and smaller => more images come back as
                # thumbnails (unthrottled) rather than full-size originals (heavily rate-limited)
                "action": "query", "format": "json", "prop": "imageinfo", "iiprop": "url",
                "iiurlwidth": width, "titles": "|".join(chunk), "formatversion": 2,
            })
        except requests.RequestException:
            continue
        if r.status_code == 429:
            tqdm.write("  Commons API is rate-limiting us; stopping Wikimedia lookups for this run")
            break
        if r.ok:
            for page in r.json().get("query", {}).get("pages", []):
                info = (page.get("imageinfo") or [{}])[0]
                if info.get("thumburl") or info.get("url"):
                    out[page["title"]] = info.get("thumburl") or info["url"]
        time.sleep(COMMONS_DELAY)
    return out


def wikimedia(people: list[dict], refresh: bool) -> None:
    jobs = []  # (person, name, original_url)
    for p in people:
        for i, url in enumerate((p.get("wikidata") or {}).get("images", [])[:MAX_WIKI_IMAGES]):
            name = f"wikimedia_{i}"
            if not refresh and (hit := existing(p, name, url)):
                p["photos"].append(hit)
            else:
                jobs.append((p, name, url))
    if not jobs:
        return
    # Normalise the Commons title the same way the API does (underscores -> spaces).
    thumbs = commons_thumbs(sorted({commons_title(u) for _, _, u in jobs}))
    thumbs = {k.replace("_", " "): v for k, v in thumbs.items()}
    # Wikimedia serves resized thumbnails (/thumb/...) freely but rate-limits full-size originals
    # (429 + Retry-After: 600). So: thumbnails are always fetched; originals only until the first 429.
    originals_allowed = True
    skipped_originals = 0
    for p, name, url in tqdm(jobs, desc="wikimedia photos"):
        src = thumbs.get(commons_title(url).replace("_", " "))
        if not src:
            continue
        is_thumb = "/thumb/" in src
        if not is_thumb and not originals_allowed:
            skipped_originals += 1
            continue
        try:
            r = SESSION.get(src, timeout=(10, 30))
        except requests.RequestException:
            continue
        finally:
            time.sleep(COMMONS_DELAY if is_thumb else 2.0)
        if r.status_code == 429:
            if is_thumb:
                tqdm.write("  Wikimedia is rate-limiting thumbnails too; stopping. Re-run later to resume.")
                break
            originals_allowed = False
            skipped_originals += 1
            continue
        if r.status_code != 200:
            continue
        img = cv2.imdecode(np.frombuffer(r.content, np.uint8), cv2.IMREAD_COLOR)
        if img is not None and min(img.shape[:2]) >= 40:
            p["photos"].append(save(p, name, url, img))
    if skipped_originals:
        print(f"  {skipped_originals} full-size Wikimedia originals skipped (rate-limited); re-run later to fetch them")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--refresh", action="store_true")
    ap.add_argument("--workers", type=int, default=8)
    args = ap.parse_args()

    data = load_json(DATASET_PATH)
    people = data["politicians"]

    with ThreadPoolExecutor(args.workers) as ex:
        futures = {ex.submit(official, p, args.refresh): p for p in people}
        for fut in tqdm(as_completed(futures), total=len(futures), desc="official photos"):
            futures[fut]["photos"] = fut.result()

    wikimedia(people, args.refresh)
    save_json(data, DATASET_PATH)

    none = [p["id"] for p in people if not p.get("photos")]
    total = sum(len(p.get("photos", [])) for p in people)
    print(f"{total} photos for {len(people) - len(none)}/{len(people)} politicians")
    if _dead_hosts:
        print(f"Skipped hosts: {', '.join(sorted(_dead_hosts))}")
    if none:
        print(f"No usable photo for {len(none)}: {', '.join(none[:15])}{' ...' if len(none) > 15 else ''}")


if __name__ == "__main__":
    main()
