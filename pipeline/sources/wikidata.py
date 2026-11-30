"""Wikidata enrichment: date of birth, birthplace, education, occupations, Wikipedia link, extra photos.

Strategy:
  1. For each legislature's Wikidata "position held" item, list everyone who held it since 2015.
  2. Match those people to our records by normalised name (within the same legislature only).
  3. Fetch details for the matched Wikidata items in batches.
"""
from __future__ import annotations

import time

from pipeline.common import SESSION, name_keys

ENDPOINT = "https://query.wikidata.org/sparql"


def sparql(query: str) -> list[dict]:
    for attempt in range(5):
        r = SESSION.get(ENDPOINT, params={"query": query, "format": "json"}, timeout=120,
                        headers={"Accept": "application/sparql-results+json"})
        if r.status_code == 429:
            time.sleep(int(r.headers.get("Retry-After", 10)))
            continue
        r.raise_for_status()
        time.sleep(1.0)  # be polite to the public endpoint
        return [{k: v["value"] for k, v in row.items()} for row in r.json()["results"]["bindings"]]
    raise RuntimeError("Wikidata SPARQL rate limit not clearing")


def _qid(uri: str) -> str:
    return uri.rsplit("/", 1)[-1]


def candidates_for_position(position_qid: str) -> dict[str, dict]:
    """People who held the position with no end date or an end date >= 2015."""
    q = f"""
    SELECT ?p ?label ?alt (MAX(?cur) AS ?current) WHERE {{
      ?p p:P39 ?st . ?st ps:P39 wd:{position_qid} .
      OPTIONAL {{ ?st pq:P582 ?end }}
      FILTER(!BOUND(?end) || YEAR(?end) >= 2015)
      BIND(IF(BOUND(?end), 0, 1) AS ?cur)
      ?p rdfs:label ?label . FILTER(LANG(?label) IN ("en", "fr"))
      OPTIONAL {{ ?p skos:altLabel ?alt . FILTER(LANG(?alt) IN ("en", "fr")) }}
    }} GROUP BY ?p ?label ?alt
    """
    people: dict[str, dict] = {}
    for row in sparql(q):
        qid = _qid(row["p"])
        person = people.setdefault(qid, {"names": set(), "current": False})
        person["names"].add(row["label"])
        if row.get("alt"):
            person["names"].add(row["alt"])
        person["current"] |= row.get("current") == "1"
    return people


def match(records: list[dict], position_qid: str) -> dict[int, str]:
    """Return {record index -> QID} for confident, unambiguous name matches."""
    people = candidates_for_position(position_qid)
    index: dict[str, set[str]] = {}
    for qid, p in people.items():
        for n in p["names"]:
            for k in name_keys(n):
                index.setdefault(k, set()).add(qid)

    result = {}
    for i, rec in enumerate(records):
        hits: set[str] = set()
        for k in name_keys(rec["name"]):
            hits |= index.get(k, set())
        if len(hits) > 1:  # prefer people currently holding the seat
            current = {q for q in hits if people[q]["current"]}
            hits = current if len(current) == 1 else hits
        if len(hits) == 1:
            result[i] = next(iter(hits))
    return result


def match_by_label(records: list[dict], indices: list[int], batch_size: int = 80) -> dict[int, str]:
    """Fallback for records the position-based match missed (Wikidata's provincial seat data is patchy).

    Looks for humans whose exact English/French label equals the record's name, who are Canadian
    citizens and either held some position or are listed as politicians. Only accepts names with
    exactly one such person. (Avoid P106/P279* subclass paths here - they make the query ~20x slower.)
    """
    result: dict[int, str] = {}
    for start in range(0, len(indices), batch_size):
        chunk = indices[start:start + batch_size]
        labels = {records[i]["name"]: i for i in chunk}
        esc = lambda s: s.replace("\\", "\\\\").replace('"', '\\"')  # noqa: E731
        values = " ".join(f'"{esc(n)}"@en "{esc(n)}"@fr' for n in labels)
        q = f"""
        SELECT ?label ?p WHERE {{
          VALUES ?label {{ {values} }}
          ?p rdfs:label ?label ; wdt:P31 wd:Q5 ; wdt:P27 wd:Q16 .
          FILTER EXISTS {{ {{ ?p wdt:P39 ?anyPosition }} UNION {{ ?p wdt:P106 wd:Q82955 }} }}
        }}
        """
        hits: dict[str, set[str]] = {}
        for row in sparql(q):
            hits.setdefault(row["label"], set()).add(_qid(row["p"]))
        for name, qids in hits.items():
            if len(qids) == 1 and name in labels:
                result[labels[name]] = next(iter(qids))
    return result


def details(qids: list[str], batch_size: int = 150) -> dict[str, dict]:
    out: dict[str, dict] = {}
    for start in range(0, len(qids), batch_size):
        values = " ".join(f"wd:{q}" for q in qids[start:start + batch_size])
        q = f"""
        SELECT ?p (SAMPLE(?dob) AS ?dob) (SAMPLE(?birthplaceLabel) AS ?birthplace)
               (GROUP_CONCAT(DISTINCT ?eduLabel; separator="|") AS ?education)
               (GROUP_CONCAT(DISTINCT ?occLabel; separator="|") AS ?occupations)
               (GROUP_CONCAT(DISTINCT STR(?img); separator="|") AS ?images)
               (SAMPLE(?commonscat) AS ?commonscat) (SAMPLE(?article) AS ?wikipedia)
               (SAMPLE(?desc) AS ?description)
        WHERE {{
          VALUES ?p {{ {values} }}
          OPTIONAL {{ ?p wdt:P569 ?dob }}
          OPTIONAL {{ ?p wdt:P19 ?bp . ?bp rdfs:label ?birthplaceLabel . FILTER(LANG(?birthplaceLabel) = "en") }}
          OPTIONAL {{ ?p wdt:P69 ?edu . ?edu rdfs:label ?eduLabel . FILTER(LANG(?eduLabel) = "en") }}
          OPTIONAL {{ ?p wdt:P106 ?occ . ?occ rdfs:label ?occLabel . FILTER(LANG(?occLabel) = "en") }}
          OPTIONAL {{ ?p wdt:P18 ?img }}
          OPTIONAL {{ ?p wdt:P373 ?commonscat }}
          OPTIONAL {{ ?article schema:about ?p ; schema:isPartOf <https://en.wikipedia.org/> }}
          OPTIONAL {{ ?p schema:description ?desc . FILTER(LANG(?desc) = "en") }}
        }} GROUP BY ?p
        """
        for row in sparql(q):
            split = lambda key: sorted({s for s in (row.get(key) or "").split("|") if s})  # noqa: E731
            out[_qid(row["p"])] = {
                "qid": _qid(row["p"]),
                "url": row["p"],
                "date_of_birth": (row.get("dob") or "")[:10] or None,
                "birthplace": row.get("birthplace"),
                "education": split("education"),
                "occupations": split("occupations"),
                "images": split("images"),
                "commons_category": row.get("commonscat"),
                "wikipedia": row.get("wikipedia"),
                "description": row.get("description"),
            }
    return out
