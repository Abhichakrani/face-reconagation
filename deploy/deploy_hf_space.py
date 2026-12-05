"""Deploy the FastAPI backend to a Hugging Face Space (Docker SDK).

The Space gets only what the Dockerfile needs: Dockerfile, requirements.txt, backend/, and the
pipeline outputs in data/ (which are git-ignored, so they never reach GitHub). Large/binary files are
uploaded through Hugging Face's LFS/Xet storage automatically.

Usage (run from the repo root, after the pipeline has produced data/):
    pip install -U huggingface_hub
    hf auth login                       # paste a token with "write" access
    python deploy/deploy_hf_space.py <username>/<space-name> --cors https://your-app.vercel.app

Re-run the same command to redeploy. Files removed locally are removed from the Space too.
"""
from __future__ import annotations

import argparse
import shutil
import sys
import tempfile
from pathlib import Path

from huggingface_hub import HfApi

ROOT = Path(__file__).resolve().parents[1]
SPACE_README = Path(__file__).resolve().parent / "huggingface" / "README.md"

# (source relative to repo root, destination in the Space)
FILES = [
    ("Dockerfile", "Dockerfile"),
    (".dockerignore", ".dockerignore"),
    ("requirements.txt", "requirements.txt"),
    ("data/politicians.json", "data/politicians.json"),
    ("data/face_index.npz", "data/face_index.npz"),
]
DIRS = [("backend", "backend"), ("data/photos", "data/photos")]


def stage(dest: Path) -> None:
    missing = [src for src, _ in FILES + DIRS if not (ROOT / src).exists()]
    if missing:
        sys.exit(f"Missing {', '.join(missing)}. Run the data pipeline first (see README).")
    for src, dst in FILES:
        (dest / dst).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(ROOT / src, dest / dst)
    for src, dst in DIRS:
        shutil.copytree(ROOT / src, dest / dst, ignore=shutil.ignore_patterns("__pycache__", "*.pyc"))
    shutil.copy2(SPACE_README, dest / "README.md")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("space", help="Space id, e.g. yourname/politiscan-api")
    parser.add_argument("--cors", help="Comma-separated allowed origins (your Vercel URL). "
                                       "Stored as the Space variable CORS_ORIGINS.")
    parser.add_argument("--private", action="store_true", help="Create the Space as private")
    args = parser.parse_args()

    api = HfApi()
    api.create_repo(args.space, repo_type="space", space_sdk="docker", private=args.private, exist_ok=True)
    print(f"Space ready: https://huggingface.co/spaces/{args.space}")

    if args.cors:
        api.add_space_variable(args.space, "CORS_ORIGINS", args.cors)
        print(f"CORS_ORIGINS = {args.cors}")

    with tempfile.TemporaryDirectory() as tmp:
        stage(Path(tmp))
        print("Uploading (first upload sends ~100 MB of photos, this can take a few minutes)...")
        api.upload_folder(repo_id=args.space, repo_type="space", folder_path=tmp,
                          delete_patterns="*", commit_message="Deploy backend")

    owner, name = args.space.split("/", 1)
    url = f"https://{owner}-{name}.hf.space".lower().replace("_", "-").replace(".", "-")
    print(f"\nUploaded. The Space is now building (about 5-10 min). Watch the logs at:\n"
          f"  https://huggingface.co/spaces/{args.space}\n"
          f"When it says Running, check:  {url}/api/health\n"
          f"Then set NEXT_PUBLIC_API_URL={url} in Vercel.")


if __name__ == "__main__":
    main()
