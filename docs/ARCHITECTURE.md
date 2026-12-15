# DataMind Architecture Overview

## Core Architectural Boundary

DataMind separates **analytical computation** from **interactive presentation**:

1. **Python Backend (`backend/app/`)**:
   - Owns all file parsing, type detection, statistical profiling, cleaning pipelines, machine learning training/evaluation, chart data computation, AI tool validation/execution, and PDF/Excel report generation.
   - Enforces authentication via cryptographic JWT verification (`app/core/security.py`), ownership checks (`assert_resource_owner`), rate limiting (`app/core/rate_limit.py`), and size/row limits (`app/config.py`).
2. **PostgreSQL Persistence (`app/database/`)**:
   - Stores user identities, logical datasets, immutable `dataset_versions` (with SHA-256 hashes and JSONB schemas), `analysis_jobs`, `chat_sessions` / `chat_messages`, `saved_charts`, `ml_models`, `reports`, and `audit_logs`.
   - Enforces multi-tenant isolation in Supabase via `backend/supabase/rls_policies.sql`.
3. **React + TypeScript Frontend (`frontend/src/`)**:
   - Consumes typed REST endpoints under `/api/v1` via Axios and validates API payloads at runtime with Zod.
   - Manages server state with TanStack Query and client theme/layout preferences with Zustand.

## Planned Execution Flow for Analytical Modules

- **Ingestion -> Versioning**: Uploaded files are validated by inspected content (never trusting filename/MIME alone), hashed, stored privately, and recorded as `version_number = 1`.
- **Cleaning -> Immutability**: Every cleaning pipeline reads the active version, computes a transformed DataFrame in Python, writes a new artifact, and advances `datasets.active_version_id`.
- **AI Analyst -> Allowlisted Tools**: User questions pass schema metadata + bounded summaries to OpenRouter, which selects an allowlisted tool and Pydantic-validated arguments. Python executes the calculation and returns verified figures for explanation.
