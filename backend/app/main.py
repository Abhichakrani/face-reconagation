"""FastAPI backend: upload a poster -> detect every face -> match against Canadian legislators.

Run locally:
    uvicorn backend.app.main:app --reload --port 8000
"""
from __future__ import annotations

import logging
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, File, Form, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from . import config
from .face_engine import FaceEngine, decode_image
from .face_index import FaceIndex
from .store import PoliticianStore

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("api")

state: dict = {}


@asynccontextmanager
async def lifespan(app: FastAPI):
    t = time.time()
    state["store"] = PoliticianStore(config.DATASET_PATH)
    state["index"] = FaceIndex.load(config.INDEX_PATH)
    state["engine"] = FaceEngine()
    log.info("ready in %.1fs: %d politicians, %d reference faces",
             time.time() - t, len(state["store"].people), len(state["index"]))
    yield
    state.clear()


app = FastAPI(title="Canadian Politician Face ID", version="1.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=config.CORS_ORIGINS, allow_methods=["GET", "POST"],
                   allow_headers=["*"])
config.PHOTO_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/photos", StaticFiles(directory=config.PHOTO_DIR), name="photos")


def _status(score: float) -> str:
    if score >= config.MATCH_THRESHOLD:
        return "match"
    if score >= config.POSSIBLE_THRESHOLD:
        return "possible"
    return "unknown"


@app.get("/api/health")
def health():
    return {"status": "ok", "politicians": len(state["store"].people), "reference_faces": len(state["index"]),
            "model": config.MODEL_NAME, "thresholds": {"match": config.MATCH_THRESHOLD,
                                                       "possible": config.POSSIBLE_THRESHOLD}}


def _read_image(file: UploadFile):
    """Read an upload into a BGR image, in memory only (never written to disk)."""
    data = file.file.read(config.MAX_UPLOAD_MB * 1024 * 1024 + 1)
    if len(data) > config.MAX_UPLOAD_MB * 1024 * 1024:
        raise HTTPException(413, f"Image larger than {config.MAX_UPLOAD_MB} MB")
    img = decode_image(data)
    if img is None:
        raise HTTPException(415, "Could not read that file as an image (JPEG, PNG or WebP)")
    return img


def _main_face(img, label: str):
    """The largest face in an image (portraits and selfies: that's the subject)."""
    faces = state["engine"].detect(img)
    if not faces:
        raise HTTPException(422, f"No face found in {label}")
    return max(faces, key=lambda f: f.area), len(faces)


def _face_json(img, face, count: int) -> dict:
    return {"image": {"width": img.shape[1], "height": img.shape[0]}, "bbox": list(face.bbox),
            "faces_found": count}


@app.post("/api/recognize")
def recognize(file: UploadFile = File(...)):
    """Detect all faces in the uploaded image and return the best politician matches for each.

    Uploaded images are processed in memory only and never written to disk.
    """
    img = _read_image(file)

    t = time.time()
    store: PoliticianStore = state["store"]
    faces = state["engine"].detect(img)
    results = []
    for face in faces:
        cands = state["index"].search(face.embedding, k=3)
        top = cands[0] if cands else None
        status = _status(top.score) if top else "unknown"
        results.append({
            "bbox": list(face.bbox),
            "det_score": round(face.det_score, 3),
            "status": status,
            "politician": store.detail(store.get(top.politician_id)) if top and status != "unknown" else None,
            "score": round(top.score, 3) if top else None,
            "matched_photo": f"/photos/{top.photo}" if top and status != "unknown" else None,
            "candidates": [
                {**store.summary(store.get(c.politician_id)), "score": round(c.score, 3), "status": _status(c.score)}
                for c in cands
            ],
        })
    # Reading order: left-to-right, top-to-bottom (by rows of faces)
    results.sort(key=lambda r: (round(r["bbox"][1] / max(1, img.shape[0] / 6)), r["bbox"][0]))
    for i, r in enumerate(results, 1):
        r["index"] = i
    return {
        "image": {"width": img.shape[1], "height": img.shape[0]},
        "faces": results,
        "elapsed_ms": int((time.time() - t) * 1000),
    }


@app.post("/api/compare")
def compare(file: UploadFile = File(...), file_b: UploadFile | None = File(None),
            politician_id: str | None = Form(None)):
    """Is the main face in `file` the same person as `politician_id` (or as the main face in `file_b`)?

    Returns the cosine similarity, a match status using the same thresholds as /api/recognize, and for
    politician comparisons the score against every reference photo plus the best matches overall.
    """
    if not politician_id and file_b is None:
        raise HTTPException(400, "Send either politician_id or a second image (file_b)")
    t = time.time()
    img_a = _read_image(file)
    face_a, n_a = _main_face(img_a, "the first image")
    out: dict = {"a": _face_json(img_a, face_a, n_a)}

    if politician_id:
        store: PoliticianStore = state["store"]
        p = store.get(politician_id)
        if not p:
            raise HTTPException(404, "Politician not found")
        refs = state["index"].person_scores(face_a.embedding, politician_id)
        if not refs:
            raise HTTPException(422, f"No reference face on file for {p['name']}, so they can't be compared")
        score = refs[0][1]
        top = state["index"].search(face_a.embedding, k=3)
        out.update({
            "politician": store.detail(p),
            "references": [{"photo": f"/photos/{ph}", "score": round(sc, 3)} for ph, sc in refs],
            "best_overall": [
                {**store.summary(store.get(c.politician_id)), "score": round(c.score, 3), "status": _status(c.score)}
                for c in top
            ],
        })
    else:
        img_b = _read_image(file_b)
        face_b, n_b = _main_face(img_b, "the second image")
        out["b"] = _face_json(img_b, face_b, n_b)
        score = float(face_a.embedding @ face_b.embedding)

    out.update({"score": round(score, 3), "status": _status(score), "elapsed_ms": int((time.time() - t) * 1000)})
    return out


@app.get("/api/politicians")
def politicians(q: str = "", legislature: str | None = None, province: str | None = None,
                party: str | None = None, limit: int = Query(48, le=200), offset: int = 0):
    total, items = state["store"].search(q, legislature, province, party, limit, offset)
    return {"total": total, "items": items}


@app.get("/api/politicians/{pid}")
def politician(pid: str):
    p = state["store"].get(pid)
    if not p:
        raise HTTPException(404, "Politician not found")
    return state["store"].detail(p)


@app.get("/api/meta")
def meta():
    return state["store"].facets()
