@echo off
REM Deploy the FastAPI backend to Google Cloud Run. Run from the repo root:
REM     deploy\deploy_cloud_run.cmd https://your-app.vercel.app
REM Needs: gcloud CLI installed, `gcloud auth login`, and `gcloud config set project <PROJECT_ID>`.
REM Re-run the same command to redeploy.

if "%~1"=="" (
  echo Usage: deploy\deploy_cloud_run.cmd https://your-app.vercel.app
  exit /b 1
)

REM --memory 2Gi       InsightFace models + face index need ~1-1.5 GB
REM --min-instances 0  scale to zero when idle (stays in the free tier)
REM --max-instances 2  hard cap so traffic spikes cannot run up a bill
REM --concurrency 4    face recognition is CPU-heavy; queue extra requests instead of overloading one instance
REM --cpu-boost        faster cold starts while the models load
gcloud run deploy politiscan-api ^
  --source . ^
  --region us-central1 ^
  --allow-unauthenticated ^
  --memory 2Gi ^
  --cpu 1 ^
  --min-instances 0 ^
  --max-instances 2 ^
  --concurrency 4 ^
  --cpu-boost ^
  --timeout 60 ^
  --set-env-vars "CORS_ORIGINS=%~1"
