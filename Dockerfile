# Backend API image (FastAPI + InsightFace on CPU).
# Build AFTER running the pipeline, so data/politicians.json, data/face_index.npz and data/photos/ exist.
#
#   docker build -t politiscan-api .
#   docker run -p 8000:8000 -e CORS_ORIGINS=http://localhost:3000 politiscan-api
#
# Works as-is on Hugging Face Spaces (Docker SDK): set the Space's app_port to 8000.
FROM python:3.12-slim

# insightface pulls in opencv-python, which needs these shared libraries
RUN apt-get update \
 && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 \
 && rm -rf /var/lib/apt/lists/*

RUN useradd -m -u 1000 app
WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY backend/ backend/
COPY data/politicians.json data/face_index.npz data/
COPY data/photos/ data/photos/

# Download the face models at build time so containers start fast and work offline
RUN python -c "from backend.app.face_engine import FaceEngine; FaceEngine()" \
 && rm -f models/models/*.zip \
 && chown -R app:app /app

USER app
ENV PORT=8000
EXPOSE 8000
CMD ["sh", "-c", "uvicorn backend.app.main:app --host 0.0.0.0 --port ${PORT}"]
