"""In-memory nearest-neighbour search over reference face embeddings.

~1,200 politicians x ~2 photos = a few thousand 512-d vectors, so a brute-force matrix product is
both exact and fast (well under a millisecond per query). No vector database needed at this scale.
"""
from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

import numpy as np


@dataclass
class Candidate:
    politician_id: str
    score: float      # cosine similarity in [-1, 1]
    photo: str        # reference photo that matched best


class FaceIndex:
    def __init__(self, embeddings: np.ndarray, owners: np.ndarray, photos: np.ndarray):
        self.embeddings = embeddings.astype(np.float32)
        self.owners = owners
        self.photos = photos
        # map each row to a person index so we can take "best photo per person" quickly
        self.people, self.row_person = np.unique(owners, return_inverse=True)

    @classmethod
    def load(cls, path: Path) -> "FaceIndex":
        z = np.load(path, allow_pickle=False)
        return cls(z["embeddings"], z["owners"], z["photos"])

    def save(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        np.savez_compressed(path, embeddings=self.embeddings, owners=self.owners, photos=self.photos)

    def __len__(self) -> int:
        return len(self.embeddings)

    def search(self, query: np.ndarray, k: int = 3, exclude: set[str] | None = None) -> list[Candidate]:
        sims = self.embeddings @ query.astype(np.float32)
        best = np.full(len(self.people), -2.0, dtype=np.float32)
        np.maximum.at(best, self.row_person, sims)
        if exclude:
            for i, pid in enumerate(self.people):
                if pid in exclude:
                    best[i] = -2.0
        top = np.argsort(-best)[:k]
        out = []
        for pi in top:
            rows = np.where(self.row_person == pi)[0]
            r = rows[np.argmax(sims[rows])]
            out.append(Candidate(str(self.people[pi]), float(best[pi]), str(self.photos[r])))
        return out

    def person_scores(self, query: np.ndarray, politician_id: str) -> list[tuple[str, float]]:
        """Similarity of the query to each reference photo of one politician, best first."""
        rows = np.where(self.owners == politician_id)[0]
        sims = self.embeddings[rows] @ query.astype(np.float32)
        return sorted(((str(self.photos[r]), float(s)) for r, s in zip(rows, sims)), key=lambda x: -x[1])
