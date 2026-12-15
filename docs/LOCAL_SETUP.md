# Local Setup Guide

## Prerequisites

- **Python 3.12+** (tested on Python 3.14.6)
- **Node.js 20+** and `npm`
- **PostgreSQL 16** running locally (or Docker + Docker Compose)
- **macOS Only (`xgboost` OpenMP runtime):**
  ```bash
  brew install libomp
  ```

---

## Option A: Native Local Setup (Recommended on macOS without Docker)

### 1. Create Local PostgreSQL Role & Databases

```bash
psql -d postgres -c "CREATE USER datamind WITH PASSWORD 'datamind';"
psql -d postgres -c "CREATE DATABASE datamind OWNER datamind;"
psql -d postgres -c "CREATE DATABASE datamind_test OWNER datamind;"
```

### 2. Backend Setup & Database Migration

```bash
cd backend
cp .env.example .env
python3 -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"
alembic upgrade head
```

Start the FastAPI server:

```bash
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

### 3. Frontend Setup

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Visit `http://localhost:5173`. The Overview page will automatically probe `http://localhost:8000/api/v1/health` and `http://localhost:8000/api/v1/system/capabilities`.

---

## Option B: Docker Compose

```bash
docker compose up --build
```

Docker Compose launches `postgres` (port 5432), `backend` (port 8000), and `frontend` (port 5173). Apply Alembic migrations inside the backend container once healthy:

```bash
docker compose exec backend alembic upgrade head
```

---

## Supabase Production Integration

1. Create a Supabase project and private storage bucket `datamind-datasets`.
2. Run `alembic upgrade head` against the Supabase PostgreSQL connection string.
3. Apply `backend/supabase/rls_policies.sql` in the Supabase SQL Editor.
4. Populate `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`, and `OPENROUTER_API_KEY` in `backend/.env` (never expose service-role or OpenRouter keys to `frontend/.env`).
