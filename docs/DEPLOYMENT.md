# Deploying DataMind

DataMind splits its static React presentation layer from its Python analytical engine and PostgreSQL database:

- **Frontend (GitHub Pages):** Automatically built and published to `https://samarthgudoorkar-max.github.io/DataMind/` via [`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml).
- **Backend (Render or Railway):** Deployed using [`deploy/Dockerfile.api`](../deploy/Dockerfile.api), [`render.yaml`](../render.yaml), or [`railway.toml`](../railway.toml) with PostgreSQL and `/api/v1/health` verification.

---

## 1. Deploy the Python API + PostgreSQL

Because GitHub Pages only serves static files, interactive features (authentication, dataset upload/ingestion, sample preview/download, and Python statistical profiling) require a live backend URL.

### Option A: Render Blueprint (Recommended Free Tier)

1. In Render, choose **New + -> Blueprint** and select `samarthgudoorkar-max/DataMind`.
2. Render reads [`render.yaml`](../render.yaml) to provision:
   - `datamind-db` (managed PostgreSQL database)
   - `datamind-api` (Docker web service built from `deploy/Dockerfile.api` running `alembic upgrade head && uvicorn app.main:app`)
3. Optionally configure `OPENROUTER_API_KEY` or Supabase Storage credentials in the Render dashboard.
4. Once `https://<your-render-service>.onrender.com/api/v1/health` returns `{"status":"healthy"}`, copy its API base URL (`https://<your-render-service>.onrender.com/api/v1`).

### Option B: Railway

1. Create a Railway project from `samarthgudoorkar-max/DataMind` and attach a PostgreSQL plugin.
2. Railway automatically picks up [`railway.toml`](../railway.toml) and [`deploy/Dockerfile.api`](../deploy/Dockerfile.api).
3. Set `DATABASE_URL` (linked from Postgres), `LOCAL_JWT_SECRET`, and `CORS_ORIGINS=https://samarthgudoorkar-max.github.io`.

---

## 2. Connect the GitHub Pages Frontend to Your Live API

1. Open GitHub Repository **Settings -> Secrets and variables -> Actions -> Variables**.
2. Add a repository variable named `VITE_API_BASE_URL` set to your deployed backend URL, for example:
   ```text
   https://datamind-api.onrender.com/api/v1
   ```
3. Re-run the **Deploy Frontend to GitHub Pages** workflow in the **Actions** tab so Vite compiles the bundle with `VITE_API_BASE_URL` baked in.
4. Verify your backend `CORS_ORIGINS` includes `https://samarthgudoorkar-max.github.io`.
