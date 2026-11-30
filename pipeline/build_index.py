"""Step 3: turn reference photos into a face index (data/face_index.npz).

For every politician:
  * official portrait -> take the largest face
  * Wikimedia photos  -> may contain several people, so we only accept the face that clearly matches
    the official portrait (or, with no portrait, a single dominant face)

Usage:
    python -m pipeline.build_index
"""
from __future__ import annotations

import cv2
import numpy as np
from tqdm import tqdm

from backend.app.face_engine import DetectedFace, FaceEngine
from backend.app.face_index import FaceIndex
from pipeline.common import DATASET_PATH, PHOTO_DIR, load_json, save_json

SAME_PERSON_MIN_SIM = 0.35  # a Wikimedia face must be at least this similar to the official portrait


def dominant_face(faces: list[DetectedFace]) -> DetectedFace | None:
    if not faces:
        return None
    faces = sorted(faces, key=lambda f: -f.area)
    if len(faces) == 1 or faces[0].area >= 2.0 * faces[1].area:
        return faces[0]
    return None


def main() -> None:
    data = load_json(DATASET_PATH)
    people = data["politicians"]
    engine = FaceEngine()

    embs, owners, photos = [], [], []
    no_face = []
    for p in tqdm(people, desc="faces"):
        refs: list[np.ndarray] = []
        used = []
        for ph in sorted(p.get("photos", []), key=lambda x: x["kind"] != "official"):
            img = cv2.imread(str(PHOTO_DIR / ph["file"]))
            if img is None:
                continue
            # portraits can be small (official MP photos are ~140x230), so allow small faces here
            faces = engine.detect(img, min_score=0.5, min_size=20)
            if ph["kind"] == "official" or not refs:
                face = dominant_face(faces)
            else:
                sims = [float(f.embedding @ refs[0]) for f in faces]
                face = faces[int(np.argmax(sims))] if sims and max(sims) >= SAME_PERSON_MIN_SIM else None
            if face is None:
                continue
            refs.append(face.embedding)
            used.append(ph["file"])
            embs.append(face.embedding)
            owners.append(p["id"])
            photos.append(ph["file"])
        p["reference_faces"] = len(refs)
        p["primary_photo"] = used[0] if used else (p["photos"][0]["file"] if p.get("photos") else None)
        if not refs:
            no_face.append(p["id"])

    index = FaceIndex(np.stack(embs), np.array(owners), np.array(photos))
    index.save(DATASET_PATH.parent / "face_index.npz")
    save_json(data, DATASET_PATH)

    covered = len(people) - len(no_face)
    print(f"\nIndexed {len(index)} reference faces for {covered}/{len(people)} politicians")
    multi = sum(1 for p in people if p.get("reference_faces", 0) >= 2)
    print(f"{multi} politicians have 2+ reference faces")
    if no_face:
        print(f"No usable face for {len(no_face)}: {', '.join(no_face[:20])}{' ...' if len(no_face) > 20 else ''}")


if __name__ == "__main__":
    main()
