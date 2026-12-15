# DataMind

**AI-powered, Python-first data intelligence and analytics SaaS platform.**

DataMind enables analysts, researchers, students, and business teams to upload CSV, Excel, and JSON datasets, inspect data quality, perform versioned cleaning transformations, explore statistical relationships, ask natural-language analytical questions backed by verified Python computations, train predictive machine learning models, build interactive visualizations, and export executive PDF and Excel reports.

---

## Architecture Principles

- **Python-First Analytical Engine:** All data ingestion, statistical profiling, cleaning, correlation/trend calculations, allowlisted AI tool execution, ML pipelines, chart series generation, and PDF/Excel report compilation run in Python (`FastAPI`, `Pandas`, `NumPy`, `SciPy`, `Scikit-learn`, `XGBoost`, `Plotly`, `OpenPyXL`, `ReportLab`).
- **No Fabricated Results:** Zero hardcoded metrics, simulated predictions, or unverified LLM math. Every numerical finding originates from verified Python execution.
- **Security by Design:** Verified Supabase JWT authentication, strict `owner_id` authorization checks, PostgreSQL Row Level Security policies, private object storage, no arbitrary `eval`/`exec`/SQL execution from LLM output, and explicit upload/row bounds.
- **Versioned Immutability:** Original uploaded datasets are preserved; cleaning operations create new immutable `dataset_versions` rows.

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Backend** | Python 3.12+, FastAPI, Uvicorn, Pydantic v2, SQLAlchemy 2.0 (Async), Alembic, HTTPX, PyJWT |
| **Analytics & ML** | Pandas, NumPy, SciPy, Scikit-learn, XGBoost, Plotly, OpenPyXL, ReportLab |
| **Database & Auth/Storage** | PostgreSQL 16, Supabase Auth & Private Storage (with local storage fallback for dev) |
| **AI Provider** | OpenRouter API (`openrouter/free` default, configurable) |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS v4, TanStack Query, Zustand, React Router, Axios, Zod, Framer Motion, Lucide React |
| **Testing** | Pytest, pytest-asyncio, pytest-cov, Hypothesis, Ruff, Vitest, React Testing Library |

---

## Monorepo Layout

```text
DataMind/
├── backend/
│   ├── alembic/              # Database migrations
│   ├── app/
│   │   ├── api/v1/           # Versioned FastAPI routes & Pydantic schemas
│   │   ├── core/             # Config, logging, exceptions, JWT security, rate limiting
│   │   ├── database/         # SQLAlchemy 2.0 models & async session management
│   │   ├── services/         # Health, capability registry, and overview services
│   │   └── ...               # Modules A–F domain packages (Milestones 1–6)
│   ├── supabase/             # Row Level Security (RLS) policy scripts
│   ├── tests/                # Unit, integration, and security test suites
│   ├── alembic.ini
│   ├── pyproject.toml
│   └── .env.example
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── app/              # Providers, router, root App
│   │   ├── components/       # Design system UI primitives & status components
│   │   ├── hooks/            # React Query & theme hooks
│   │   ├── layouts/          # Responsive dark-first / light AppShell
│   │   ├── pages/            # Overview, module placeholders, Settings
│   │   ├── services/         # Typed Axios + Zod API client
│   │   ├── stores/           # Zustand UI state
│   │   ├── styles/           # Design tokens & Tailwind v4 globals
│   │   └── types/            # Shared TypeScript & Zod schemas
│   ├── package.json
│   └── .env.example
├── docs/
│   ├── ARCHITECTURE.md
│   └── LOCAL_SETUP.md
├── sample_datasets/
├── docker-compose.yml
└── DEVELOPMENT_STATUS.md
```

---

## Quick Start (Local Development)

See [`docs/LOCAL_SETUP.md`](./docs/LOCAL_SETUP.md) for complete prerequisites (including macOS `libomp` for XGBoost and PostgreSQL setup).

### 1. Start PostgreSQL & Apply Migrations

```bash
# Ensure PostgreSQL 16 is running and database `datamind` + `datamind_test` exist
cd backend
cp .env.example .env
python3 -m venv .venv
source .venv/bin/activate
pip install -e ".[dev]"
alembic upgrade head
```

### 2. Run the FastAPI Backend

```bash
cd backend
.venv/bin/uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Verify health endpoint: `http://127.0.0.1:8000/api/v1/health`

### 3. Run the React Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

### 4. Run Automated Tests & Linting

```bash
# Backend lint + tests
cd backend
.venv/bin/ruff check app tests
.venv/bin/pytest -v --cov=app

# Frontend typecheck, unit tests, and production build
cd frontend
npm run lint
npm test
npm run build
```

---

## Current Milestone Status

Currently at **Milestone 1 + Sample Datasets & Drag/Drop Ingestion** (with Milestone 0 foundation complete): monorepo structure, FastAPI core, PostgreSQL 10-table schema + Alembic migrations, Supabase RLS policies, JWT auth verification, real CSV/XLSX/XLS/JSON file ingestion & statistical profiling, Sample Datasets (read-only preview, original download, HTML5 drag-and-drop & fallback import), Editorial Intelligence dark/light UI, and automated backend + frontend test suites. See [`DEVELOPMENT_STATUS.md`](./DEVELOPMENT_STATUS.md) and [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md) for deployment instructions (`render.yaml`, `railway.toml`, GitHub Pages workflow).

## Deployment

- **Frontend (GitHub Pages):** `https://samarthgudoorkar-max.github.io/DataMind/` (deployed via [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml))
- **Backend + Database (Render / Railway):** One-click deployment specs in [`render.yaml`](./render.yaml), [`railway.toml`](./railway.toml), and [`deploy/Dockerfile.api`](./deploy/Dockerfile.api). Set GitHub Actions variable `VITE_API_BASE_URL` to connect the live API to GitHub Pages. See [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md).
