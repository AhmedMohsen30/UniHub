# 04 · Proposed technical architecture

Preserve compatible code already in the team's repositories. If starting from scratch use one web client and one modular Python API. The boundaries below are logical and independent of Git layout. No deployment or paid provider is assumed.

| Layer | Proposed default | Boundary |
|---|---|---|
| Web | React, TypeScript, Vite, React Router, i18n, PDF.js | Forms, reader context, navigation, accessibility, no authoritative calculations |
| API | Python, FastAPI, Pydantic, SQLAlchemy, Alembic | Session owner, validation, academic rules, publishing, API contracts |
| Storage | PostgreSQL and local file storage | Structured records and file references, isolated areas by purpose |
| Ingestion | Python worker using a database job table and a PDF text extractor | Page extraction, review, indexing, idempotent retry |
| Retrieval | Start with lexical ranking per approved page, compare multilingual embeddings on held-out queries | Avoid a dedicated vector service at demo scale |
| ML | scikit-learn training scripts and versioned model artifacts | Offline training and small CPU inference |
| Generation | Swappable adapter for a local model or a configured online service | Supports unavailable state and mock responses only during tests |
| Tests | pytest, Vitest and Playwright when compatible with existing tooling | Domain, service, UI and full local scenario |

## Service map

```mermaid
flowchart TD
  UI["Student and admin web client"] --> API["FastAPI"]
  API --> AC["Academic calculations"]
  API --> AI["Assistant and study tools"]
  API --> PUB["Catalog and review"]
  PUB --> JOB["Extraction and indexing jobs"]
  JOB --> IDX["Approved page index"]
  AI --> IDX
  AI --> ML["Local classifiers"]
  AI --> LLM["Generation adapter"]
  AI --> AC
  AC --> DB["PostgreSQL"]
  PUB --> DB
  AI --> DB
```

## Local operating contract

1. Discover actual package managers, Python version, PostgreSQL instance, ports, environment handling and current migrations before adding scaffolding. Use an isolated UniHub database. Never reset unrelated databases.
2. Define environment examples for database URL, file root, provider mode, model artifact paths and optional provider configuration. Use no real credentials in examples. Keep local datasets and model binaries outside source control unless explicitly intended for sharing.
3. Document exact commands for dependency installation, migrations, repeatable synthetic seed, API, worker, web client and tests as the implementation takes shape. Seed twice without duplicate users or content.
4. Expose local health for API, storage, worker heartbeat, inference and generation separately. Academic functions, reader, notes and search remain usable if generation fails. Record which components are unavailable.
5. Benchmark a small candidate on the available 4 GB VRAM laptop before selecting an LLM. Measure time to first answer, working memory, citation support and response consistency. Queue heavy jobs sequentially initially. Do not assume free API capacity or always-on Internet.

## Suggested code boundaries

Web features map to the routes in [03](03-UX.md). Keep server modules for accounts, academics, catalog, study, assessments, planning, community, career, admin and assistant. Separate pure grading functions from database access. Call application services from the assistant through the same validations as the web forms. Use transactions for confirmation and attempt submission. Generate a small API client from the agreed schema if the stack permits. Avoid independent copies of formulas and template constants.

Use one job per resource version and processor version. A retry replaces incomplete derived rows for that version only. Publish atomically after review. Store errors in admin-visible job state. Keep old source versions for historical citation lookup subject to ongoing approval. For external generation send only the minimum relevant allowed excerpts and question context. Do not send private academic history or entire attachments as a default.
