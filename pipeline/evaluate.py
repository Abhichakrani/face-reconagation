"""Step 4: measure accuracy and pick match thresholds from data instead of guessing.

Two experiments on the face index, using politicians who have 2+ reference faces
(usually an official portrait + a Wikimedia photo taken in different conditions — a fair proxy
for posters):

  * Closed set (person IS in the database): hold out one photo, search with it against
    everything else. Measures rank-1 accuracy and how often the right person clears a threshold.
  * Open set (person is NOT in the database): remove ALL of that person's photos, search with
    their face. Any result above the threshold is a false identification.

Usage:
    python -m pipeline.evaluate
"""
from __future__ import annotations

from collections import defaultdict

import numpy as np

from backend.app.face_index import FaceIndex
from pipeline.common import DATA_DIR, save_json

THRESHOLDS = [round(t, 2) for t in np.arange(0.20, 0.62, 0.02)]


def main() -> None:
    idx = FaceIndex.load(DATA_DIR / "face_index.npz")
    E, owners = idx.embeddings, idx.owners
    rows_by_person: dict[str, list[int]] = defaultdict(list)
    for i, o in enumerate(owners):
        rows_by_person[str(o)].append(i)
    multi = {p: rows for p, rows in rows_by_person.items() if len(rows) >= 2}
    print(f"{len(idx)} reference faces, {len(rows_by_person)} people, {len(multi)} with 2+ faces (test set)")

    person_of_row = np.array([str(o) for o in owners])
    closed, open_ = [], []
    for person, rows in multi.items():
        for r in rows:
            sims = E @ E[r]
            # closed set: drop only the query photo
            s = sims.copy()
            s[r] = -2
            best_row = int(np.argmax(s))
            closed.append((person_of_row[best_row] == person, float(s[best_row])))
            # open set: drop every photo of this person
            s[rows] = -2
            open_.append(float(s.max()))

    closed_arr = np.array([c for c, _ in closed])
    closed_scores = np.array([s for _, s in closed])
    open_scores = np.array(open_)
    rank1 = closed_arr.mean()

    table = []
    for t in THRESHOLDS:
        tpir = float(np.mean(closed_arr & (closed_scores >= t)))   # right person, accepted
        wrong = float(np.mean(~closed_arr & (closed_scores >= t)))  # wrong person, accepted
        fpir = float(np.mean(open_scores >= t))                     # stranger accepted as someone
        table.append({"threshold": t, "true_positive_rate": tpir, "misidentification_rate": wrong,
                      "false_positive_rate_unknown": fpir})

    def first(cond):
        return next((row["threshold"] for row in table if cond(row)), None)

    rec_match = first(lambda r: r["false_positive_rate_unknown"] <= 0.01)
    rec_possible = first(lambda r: r["false_positive_rate_unknown"] <= 0.10)

    print(f"\nRank-1 accuracy (closed set): {rank1:.1%}  over {len(closed)} queries")
    print(f"Genuine top-1 score: median {np.median(closed_scores[closed_arr]):.3f}")
    print(f"Unknown-person top-1 score: median {np.median(open_scores):.3f}, 99th pct {np.percentile(open_scores, 99):.3f}")
    print("\n thresh   TPIR    wrong-ID   unknown->FP")
    for row in table:
        print(f"  {row['threshold']:.2f}   {row['true_positive_rate']:6.1%}   {row['misidentification_rate']:6.1%}"
              f"     {row['false_positive_rate_unknown']:6.1%}")
    print(f"\nRecommended MATCH_THRESHOLD    = {rec_match}  (<=1% of unknown faces wrongly matched)")
    print(f"Recommended POSSIBLE_THRESHOLD = {rec_possible}  (<=10% of unknown faces flagged as possible)")

    save_json({
        "queries": len(closed), "people": len(multi), "rank1_accuracy": rank1,
        "genuine_median": float(np.median(closed_scores[closed_arr])),
        "unknown_median": float(np.median(open_scores)),
        "unknown_p99": float(np.percentile(open_scores, 99)),
        "recommended": {"match": rec_match, "possible": rec_possible},
        "table": table,
    }, DATA_DIR / "eval_report.json")


if __name__ == "__main__":
    main()
