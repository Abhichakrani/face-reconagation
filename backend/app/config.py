"""Central configuration. Override any value with an environment variable of the same name."""
from __future__ import annotations

import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def _path(name: str, default: Path) -> Path:
    return Path(os.environ.get(name, default))


DATA_DIR = _path("DATA_DIR", ROOT / "data")
MODEL_DIR = _path("MODEL_DIR", ROOT / "models")
DATASET_PATH = DATA_DIR / "politicians.json"
PHOTO_DIR = DATA_DIR / "photos"
INDEX_PATH = DATA_DIR / "face_index.npz"

MODEL_NAME = os.environ.get("MODEL_NAME", "buffalo_l")

# Cosine-similarity thresholds for ArcFace embeddings (tuned in pipeline/evaluate.py).
#   score >= MATCH_THRESHOLD     -> confident match
#   score >= POSSIBLE_THRESHOLD  -> "possible match", shown with a warning
#   below                        -> "Unknown"
MATCH_THRESHOLD = float(os.environ.get("MATCH_THRESHOLD", 0.40))
POSSIBLE_THRESHOLD = float(os.environ.get("POSSIBLE_THRESHOLD", 0.30))

MIN_DET_SCORE = float(os.environ.get("MIN_DET_SCORE", 0.55))  # ignore weak face detections
MIN_FACE_PX = int(os.environ.get("MIN_FACE_PX", 24))           # ignore faces smaller than this
MAX_UPLOAD_MB = int(os.environ.get("MAX_UPLOAD_MB", 12))
MAX_FACES = int(os.environ.get("MAX_FACES", 40))

CORS_ORIGINS = [o for o in os.environ.get("CORS_ORIGINS", "http://localhost:3000").split(",") if o]
