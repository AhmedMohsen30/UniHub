# UniHub progress log

No phase is marked implemented by this kit. Append one section after each phase. Keep the newest at the bottom. If interrupted, record a checkpoint with the exact next step. This log replaces PHASE-STATUS.md for the 20-prompt workflow. Carry forward any real evidence from an older log before resuming.

## Template

```text
## Pxx - <title> (YYYY-MM-DD)
Milestone / ticket / branch:
Status: verified / partial / blocked
Built:
Key files, migrations and contracts:
Commands and observed results:
Manual demo:
Decisions made beyond the specification:
Deferred / follow-ups:
Open questions:
Next unverified step:
```

## P00 — Local scaffold, sign-in and bilingual shell (2026-12-31)

**Milestone 1 · D01 · `p00-foundation` · verified.** Started from a clean `main` containing the specification kit. There were no app directories, migrations, package manifests or earlier implementation decisions. The PostgreSQL binaries were installed locally. Docker Desktop's engine was offline.

**Workspace and tools.** Repository root `C:\Coding\Antigravity\UniHub\UniHub`. Python dependencies and commands run from the root, managed by uv 0.12.18 and `uv.lock` using CPython 3.11.9 in `.venv`. FastAPI 0.170.8, Uvicorn 0.58.0, SQLAlchemy 2.0.59, Alembic 1.20.1, psycopg 3.3.11. Web package root `web/`, npm 12.2.3 with `web/package-lock.json`, Node 26.13.1, React 19.3.1, Vite 7.3.8, TypeScript 5.9.3, Playwright 1.66.1. PostgreSQL 18.7 binaries at `C:\Program Files\PostgreSQL\18\bin`.

**Local contracts and decisions**

- `scripts/database.ps1` initializes separate, loopback-only SCRAM clusters in `.local/dev/pgdata` and `.local/test/pgdata`. Database names are `unihub_dev` (55432) and `unihub_test` (55433). The script generates private settings in ignored `.env` and `.env.test`. Dev is the default. Set `UNIHUB_MODE=test` for test migrations and fixtures. See `.env.example` for configuration keys.
- `api/migrations/versions/0001_accounts.py` creates users, a student profile keyed by user ID, and expiring login sessions. `api/seed.py` inserts absent synthetic accounts by unique email and creates associated student profiles in the same transaction. Existing account names, roles and passwords survive reruns.
- `api/main.py` serves JSON under `/api/v1`. Student-only registration at `POST /register` signs in on success (201). Duplicate email returns 409, privileged role input 422. `POST /sessions` signs in, `GET /me` resolves the owner, and `DELETE /sessions` revokes the session (204). Passwords use Argon2. The HTTP-only, SameSite=Strict cookie contains an opaque random token with an eight-hour lifetime. The database stores the token digest. Wrong credentials or an expired session return 401. Wrong-role access to `GET /admin` or `GET /dashboard` returns 403.
- `web/src/App.tsx` serves landing, registration, sign-in and the two role homes. Homes show empty states. Language and theme are browser-local preferences scoped by account, initialized from guest preferences on first use. The rail stays on the left across languages. Vite proxies API requests on the same origin.

**Commands and observed results** (PowerShell from repository root, complete copyable sequence in [README](../README.md))

| Check | Commands and evidence |
|---|---|
| Install | `uv sync --locked --python 3.11` checked 44 installed packages. `npm.cmd --prefix web ci` installed 130 packages from the lockfile. From `web/`, `npx.cmd playwright install chromium --only-shell` installed Chromium headless shell revision 1260. |
| Storage and seed | Ran `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/database.ps1` for dev and with `-Mode test` for test. Ran `uv run --locked alembic upgrade head` and `uv run --locked python -m api.seed` twice per database (two seed runs after each upgrade). Both reported 3 created, then 0. `uv run --locked alembic current` reported `0001_accounts (head)`. `uv run --locked alembic check` detected no new upgrade operations. |
| Live dev startup | Started Uvicorn (`uv run --locked uvicorn api.main:app --host 127.0.0.1 --port 8000`, equivalently the environment's Python with `-m uvicorn`) and `npm.cmd --prefix web run dev`. HTTP checks via 5173 returned the landing page, API and DB health. Each seeded account signed in, fetched its protected home and logged out. |
| Backend | `uv run --locked ruff check api`, `uv run --locked mypy` passed. `uv run --locked pytest -q` passed 5 cases against PostgreSQL, covering seed preservation, registration, wrong role, duplicate email, bad password, expiry, revoked token reuse and an unreachable DB. TestClient emitted an httpx deprecation warning. |
| Web | `npm.cmd --prefix web run lint`, `npm.cmd --prefix web run typecheck`, `npm.cmd --prefix web run build` passed. Vite emitted `web/dist/`. `npm.cmd --prefix web test` passed 4 Chromium cases on the test stack, covering both destinations, logout, invalid credentials, contrast, independent account preferences after reload, keyboard navigation, mixed Arabic/English name and T11 at 360 × 740. |
| Outage and recovery | With the in-process FastAPI TestClient connected to the actual test cluster, ran the database script with `-Mode test -Stop`, then restarted it. `GET /health/db` returned 200 → 503 → 200. `GET /health` stayed 200 during the outage. Stopped the test cluster after checking recovery. |

**Demo.** Open [local UniHub](http://127.0.0.1:5173). Use `salma@unihub.example` or `omar@unihub.example` for the student dashboard and `admin@unihub.example` for administration. Read the generated demo password from the development settings. Switch language and theme, refresh, sign out and enter the other home.

**Deferred scope and open questions.** Academic profile fields, dashboard widgets, admin curation, library, workers, inference and generation belong to later tickets. No outstanding P00 check or open decision.
