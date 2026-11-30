# PolitiScan — Canadian politician face search

Upload a campaign poster, flyer or news photo → every face is detected and matched against **~1,200 sitting
Canadian legislators**: all MPs, senators, and members of the 13 provincial & territorial legislatures. Each face
gets a profile card with party, riding, age, education, occupation, contact details and source links.

> Portfolio project. Not affiliated with any government or legislature.

## Architecture

```
┌──────────────────────── data pipeline (offline, Python) ────────────────────────┐
│ Represent API ─┐                                                                │
│ Senate site   ─┼─► build_dataset ─► politicians.json ─► download_photos ─►      │
│ NL / NU sites ─┤        ▲                                 photos/<id>/*.jpg     │
│ Wikidata      ─┘ (DOB, education, occupation, extra photos)        │            │
│                                                                    ▼            │
│                         evaluate ◄── face_index.npz ◄── build_index (InsightFace)│
└─────────────────────────────────────────────────────────────────────────────────┘
                                        │
             ┌──────────────────────────▼──────────────────────────┐
             │ FastAPI backend (backend/app)                       │
             │  POST /api/recognize   poster → faces + matches     │
             │  GET  /api/politicians search / filter              │
             │  GET  /api/politicians/{id}, /api/meta, /photos/*   │
             └──────────────────────────▲──────────────────────────┘
                                        │ JSON
             ┌──────────────────────────┴──────────────────────────┐
             │ Next.js frontend (frontend/)                        │
             │  Scan page · Directory · Profile pages · About      │
             └─────────────────────────────────────────────────────┘
```

**Face recognition:** InsightFace `buffalo_l` — SCRFD-10G detector (multi-scale, finds small faces) + ArcFace
ResNet-50 (512-d embeddings). Each face embedding is the average of the face and its mirror image. Matching is exact
brute-force cosine similarity (a few thousand vectors → sub-millisecond; no vector DB needed).

**Open-set by design:** a face below the threshold is reported as *Not recognised* instead of being forced onto
the nearest politician. Thresholds are chosen from measured data (`pipeline/evaluate.py`), not guessed.

## Coverage

| Legislature | Source |
|---|---|
| House of Commons (343) | Represent API |
| Senate | sencanada.ca (photos fall back to Wikimedia if the site is unreachable) |
| ON, QC, BC, AB, SK, MB, NS, NB, PE, NT, YT | Represent API |
| Newfoundland & Labrador | assembly.nl.ca (Represent's NL data predates the Oct 2025 election) |
| Nunavut | assembly.nu.ca (not in Represent) |
| Enrichment for all | Wikidata: date of birth, birthplace, education, occupation, Commons photos |

## Quick start (Windows / macOS / Linux)

Requires Python 3.11+ and Node 20+.

```bash
# 1. Python environment
python -m venv .venv
.venv/Scripts/activate            # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt

# 2. Build the data (≈15–20 min, mostly polite rate-limited downloads)
python -m pipeline.build_dataset      # → data/politicians.json
python -m pipeline.download_photos    # → data/photos/
python -m pipeline.build_index        # → data/face_index.npz (downloads the ~280 MB model once)
python -m pipeline.evaluate           # accuracy report + recommended thresholds

# 3. Backend
uvicorn backend.app.main:app --port 8000

# 4. Frontend (new terminal)
cd frontend
cp .env.example .env.local
npm install
npm run dev                           # → http://localhost:3000
```

Partial refresh of one legislature: `python -m pipeline.build_dataset --only hoc senate`.

## Accuracy

<!-- EVAL_START -->
Measured with `python -m pipeline.evaluate` on the 379 politicians who have 2+ reference photos (760 queries;
one photo held out and searched against everything else, usually official portrait vs. Wikimedia photo):

| Metric | Result |
|---|---|
| Rank-1 accuracy (person is in the database) | **99.9%** |
| Correct match accepted at threshold 0.40 | 99.3% |
| Unknown person wrongly matched at 0.40 | 0.3% |
| Median similarity — same person / unknown person | 0.715 / 0.221 |

Real posters (edited, stylised, small faces) are harder than this benchmark; treat these as upper bounds.
<!-- EVAL_END -->

## Deployment

* **Backend** → any Docker host. `docker build -t politiscan-api .` after running the pipeline (the image bakes in
  the data and models). On Hugging Face Spaces (Docker SDK, free CPU tier) set `app_port: 8000` and
  `CORS_ORIGINS=https://<your-frontend>`.
* **Frontend** → Vercel: import the `frontend/` folder and set `NEXT_PUBLIC_API_URL` to the backend URL.

## Known gaps

* **Yukon:** Represent still lists the pre-November-2025 assembly and yukonassembly.ca blocks automated requests,
  so Yukon members are out of date.
* **Senate photos:** sencanada.ca rate-limits aggressively; when unreachable, senators without a Wikimedia photo
  can't be matched.
* Represent data for other legislatures may lag by-elections; re-run the pipeline periodically.
* Asset/liability *values* and criminal records are intentionally not shown: Canada has no equivalent of India's
  candidate affidavits, and inferring them from news is a defamation risk.

## Privacy & licences

* Uploaded images are processed in memory and never stored or logged.
* Only public office holders are in the database; the system cannot identify private individuals.
* InsightFace pretrained models are licensed for **non-commercial research use only**. Swap the model before any
  commercial use.
* Official portraits belong to their legislatures; Wikimedia images are under their Commons licences.

## Project layout

```
pipeline/            data collection, photo download, face indexing, evaluation
  sources/           one module per data source (represent, senate, nunavut, nl_assembly, wikidata)
backend/app/         FastAPI app, face engine, index, data store
frontend/src/        Next.js app (app router) + components
data/                generated (git-ignored)
models/              downloaded face models (git-ignored)
```
