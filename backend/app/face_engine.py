"""Face detection + embedding, wrapping InsightFace's buffalo_l models (SCRFD detector + ArcFace R50).

NOTE: InsightFace's pretrained models are released for non-commercial research use only.
"""
from __future__ import annotations

import logging
import warnings
from dataclasses import dataclass

import cv2
import numpy as np

from . import config

log = logging.getLogger(__name__)


@dataclass
class DetectedFace:
    bbox: tuple[int, int, int, int]  # x1, y1, x2, y2 in original image pixels
    det_score: float
    embedding: np.ndarray            # (512,) float32, L2-normalised

    @property
    def size(self) -> int:
        return min(self.bbox[2] - self.bbox[0], self.bbox[3] - self.bbox[1])

    @property
    def area(self) -> int:
        return (self.bbox[2] - self.bbox[0]) * (self.bbox[3] - self.bbox[1])


class FaceEngine:
    def __init__(self, model_dir=config.MODEL_DIR, model_name=config.MODEL_NAME):
        from insightface.app import FaceAnalysis
        from insightface.utils import face_align

        warnings.filterwarnings("ignore", category=FutureWarning, module="insightface")
        self._align = face_align
        self.app = FaceAnalysis(
            name=model_name, root=str(model_dir),
            allowed_modules=["detection", "recognition"], providers=["CPUExecutionProvider"],
        )
        # Default det sizes are multi-scale (128 and 640), which helps with both big and tiny faces.
        self.app.prepare(ctx_id=-1, det_thresh=0.45)
        self.rec = self.app.models["recognition"]

    def detect(self, img: np.ndarray, min_score: float = config.MIN_DET_SCORE,
               min_size: int = config.MIN_FACE_PX, max_faces: int = config.MAX_FACES) -> list[DetectedFace]:
        """Detect every face in a BGR image and return flip-averaged ArcFace embeddings."""
        bboxes, kpss = self.app.det_model.detect(img)
        if bboxes is None or len(bboxes) == 0:
            return []
        h, w = img.shape[:2]
        keep = []
        for bbox, kps in zip(bboxes, kpss):
            x1, y1, x2, y2 = (int(round(v)) for v in bbox[:4])
            x1, y1, x2, y2 = max(0, x1), max(0, y1), min(w, x2), min(h, y2)
            if bbox[4] < min_score or min(x2 - x1, y2 - y1) < min_size:
                continue
            keep.append(((x1, y1, x2, y2), float(bbox[4]), kps))
        keep.sort(key=lambda k: -(k[0][2] - k[0][0]) * (k[0][3] - k[0][1]))  # biggest faces first
        keep = keep[:max_faces]
        if not keep:
            return []

        size = self.rec.input_size[0]
        crops = []
        for _, _, kps in keep:
            crop = self._align.norm_crop(img, landmark=kps, image_size=size)
            crops += [crop, cv2.flip(crop, 1)]  # original + mirror -> more stable embedding
        feats = self.rec.get_feat(crops).reshape(len(keep), 2, -1).sum(axis=1)
        feats /= np.linalg.norm(feats, axis=1, keepdims=True) + 1e-9
        return [DetectedFace(bbox=b, det_score=s, embedding=f.astype(np.float32))
                for (b, s, _), f in zip(keep, feats)]


def decode_image(data: bytes, max_side: int = 2000) -> np.ndarray | None:
    """Decode uploaded bytes into a BGR image, downscaling very large images."""
    img = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
    if img is None:
        return None
    h, w = img.shape[:2]
    scale = max_side / max(h, w)
    if scale < 1:
        img = cv2.resize(img, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_AREA)
    return img
