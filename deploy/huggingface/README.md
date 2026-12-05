---
title: PolitiScan API
emoji: 🗳️
colorFrom: red
colorTo: gray
sdk: docker
app_port: 8000
pinned: false
short_description: FastAPI + InsightFace backend for PolitiScan
---

# PolitiScan API

Backend for PolitiScan: detects faces in an uploaded image and matches them against Canadian legislators.

- Health check: `/api/health`
- Interactive docs: `/docs`

Deployed from the main repo with `python deploy/deploy_hf_space.py`. Do not edit files here directly;
they are overwritten on every deploy.
