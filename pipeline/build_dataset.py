"""Step 1 of the pipeline: fetch every sitting legislator (and big-city council) in Canada and write
data/politicians.json.

Usage:
    python -m pipeline.build_dataset                 # everything
    python -m pipeline.build_dataset --only hoc senate
    python -m pipeline.build_dataset --level municipal   # just the city councils
    python -m pipeline.build_dataset --no-wikidata   # skip enrichment (faster)
"""
from __future__ import annotations

import argparse
from datetime import datetime, timezone

from pipeline.common import DATASET_PATH, PROVINCE_NAMES, RAW_DIR, load_json, save_json, slugify
from pipeline.legislatures import LEGISLATURES, Legislature
from pipeline.sources import nl_assembly, nunavut, represent, senate, wikidata

FETCHERS = {"represent": represent.fetch, "senate": senate.fetch, "nunavut": nunavut.fetch,
            "nl_assembly": nl_assembly.fetch}
# Extra per-legislature sources that fill gaps in the main source (e.g. missing photos).
SUPPLEMENTS: dict = {}


def build_legislature(leg: Legislature, use_wikidata: bool) -> list[dict]:
    raw_path = RAW_DIR / f"{leg.key}.json"
    try:
        records = FETCHERS[leg.source](leg)
        save_json(records, raw_path)
    except Exception as e:
        if not raw_path.exists():
            raise
        print(f"    source unreachable ({type(e).__name__}); using cached copy from last run")
        records = load_json(raw_path)
        for r in records:
            r.pop("wikidata", None)
            r["sources"] = [s for s in r["sources"] if s["label"] != "Wikidata"]

    if leg.key in SUPPLEMENTS:
        try:
            print(f"    supplement: filled {SUPPLEMENTS[leg.key](records)}/{len(records)}")
        except Exception as e:
            print(f"    supplement: FAILED ({e})")

    if use_wikidata and leg.wikidata_position and records:
        try:
            matches = wikidata.match(records, leg.wikidata_position)
            missing = [i for i in range(len(records)) if i not in matches]
            if missing:
                matches.update(wikidata.match_by_label(records, missing))
            info = wikidata.details(sorted(set(matches.values())))
            for i, qid in matches.items():
                if qid in info:
                    records[i]["wikidata"] = info[qid]
                    records[i]["sources"].append({"label": "Wikidata", "url": info[qid]["url"]})
            print(f"    wikidata: matched {len(matches)}/{len(records)}")
        except Exception as e:  # enrichment is optional; never lose the core data over it
            print(f"    wikidata: FAILED ({e}); continuing without enrichment")

    for r in records:
        r["legislature"] = leg.key
        r["legislature_name"] = leg.name
        r["legislature_short"] = leg.short
        r["level"] = leg.level
        r["province_name"] = PROVINCE_NAMES.get(r.get("province") or "")
    return records


def assign_ids(people: list[dict]) -> None:
    seen: set[str] = set()
    for p in people:
        base = f"{p['legislature']}-{slugify(p['name'])}"
        pid = base
        if pid in seen:  # two members with the same name in one chamber
            pid = f"{base}-{slugify(p.get('district') or 'x')}"
        seen.add(pid)
        p["id"] = pid


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", nargs="*", help="legislature keys, e.g. hoc senate on")
    ap.add_argument("--level", nargs="*", help="federal provincial territorial municipal")
    ap.add_argument("--no-wikidata", action="store_true")
    args = ap.parse_args()
    if args.level:
        args.only = (args.only or []) + [l.key for l in LEGISLATURES if l.level in args.level]

    people: list[dict] = []
    for leg in LEGISLATURES:
        if args.only and leg.key not in args.only:
            continue
        print(f"[{leg.key}] {leg.name}")
        try:
            recs = build_legislature(leg, use_wikidata=not args.no_wikidata)
        except Exception as e:
            print(f"    FAILED: {e}")
            continue
        no_photo = sum(1 for r in recs if not r.get("photo_url"))
        print(f"    {len(recs)} members ({no_photo} without photo)")
        people.extend(recs)

    if args.only and DATASET_PATH.exists():
        # partial rebuild: keep every other legislature from the existing dataset
        kept = [p for p in load_json(DATASET_PATH)["politicians"] if p["legislature"] not in args.only]
        print(f"Kept {len(kept)} politicians from other legislatures in the existing dataset")
        people = kept + people

    assign_ids(people)
    save_json({
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "count": len(people),
        "politicians": people,
    }, DATASET_PATH)
    print(f"\nWrote {len(people)} politicians -> {DATASET_PATH}")


if __name__ == "__main__":
    main()
