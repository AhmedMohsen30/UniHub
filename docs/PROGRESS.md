# UniHub progress log

No phase is marked implemented by this kit. Append one section after each phase. Keep the newest at the bottom. If interrupted, record a checkpoint with the exact next step. This log replaces PHASE-STATUS.md for the 21-prompt workflow including P1.5. Carry forward any real evidence from an older log before resuming.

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

## P01 — Catalog, student profile and enrollment (2026-12-31)

**Milestone 1 · D02 · `p01-catalog` · verified.** Branched from clean local `main` at `5cf76b5` in `C:\Users\jo\Desktop\UniHub`. P00 authentication, role homes and browser preferences remain in place.

**Built and contracts.** Migration `0002_academics` adds universities, faculties, departments, courses, policy versions, terms, academic profiles and enrollments. `api/auth.py` shares the existing session dependency. `api/catalog.py`, `api/academic_inputs.py` and `api/academics.py` implement the [P01 API](06-API.md#p01-implemented-contracts). Super Admin publishes, edits and archives courses independently of resources. `GET /me/academics` reads the private profile, `PATCH /me` saves it and selects a term atomically. Student routes scope term and enrollment IDs to the session. New records start at revision 1. Profile setup uses expected revision 0, later edits and archival require the current revision. Enrollment checks course revision and credits and snapshots the term policy and catalog identity.

`web/src/Onboarding.tsx` and `AcademicWorkspace.tsx` add bilingual setup, cross-department course search, official or self-study registration, mandatory or elective status, term history and admin controls. `api/seed.py` adds one explicitly synthetic university, two departments, a demo policy and CS301 Operating Systems. Seed reruns preserve edits and archives.

**Commands and observed results.** From the checkout root in PowerShell, uv was absent from PATH. Installed locally with `python -m pip install --target .local/tools uv==0.12.18 --disable-pip-version-check`. For this checkout use `$env:Path = "$PWD\.local\tools\bin;$env:Path"` in each shell including Playwright. No lockfile or global environment change.

| Check | Evidence |
|---|---|
| Installation | `uv sync --locked --python 3.11` installed 44 packages. `npm.cmd --prefix web ci --no-audit --fetch-retries=1` installed 130. From web, `npx.cmd playwright install chromium --only-shell` installed revision 1260. |
| PostgreSQL | Ran `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/database.ps1` for dev and with `-Mode test` for test, setting matching `UNIHUB_MODE`. `uv run --locked alembic upgrade head`, `uv run --locked alembic current` and `uv run --locked alembic check` reached `0002_academics (head)` with no new operations in both. `uv run --locked python -m api.seed` twice per DB reported 3 then 0 accounts. |
| API (test mode) | `uv run --locked ruff check api` passed. `uv run --locked mypy` passed 14 files. `uv run --locked pytest -q` passed 9 with the existing TestClient/httpx deprecation warning. Coverage includes invalid credits and rules, atomic rollback, replay and stale edits, alias injection, student catalog denial, foreign term/enrollment IDs, zero self-study credits and unchanged archived history. A disposable DB fixture supplies an existing grade for T04. No grade entry API was added. |
| Web | `npm.cmd --prefix web run lint`, `npm.cmd --prefix web run typecheck` and `npm.cmd --prefix web run build` passed. `npm.cmd --prefix web test` passed all 5 Chromium tests against the real local test stack. The new test publishes and edits a zero-file course, selects Other with a 57% pass threshold in summer, verifies one registration after reload, transfers, adds cross-department self-study and archives the old course. Arabic dark mode checked at 360 × 740. Stopped the test cluster with the database script and `-Mode test -Stop`. |
| Dev smoke | `uv run --locked uvicorn api.main:app --host 127.0.0.1 --port 8000` and `npm.cmd --prefix web run dev`. Through port 5173 the landing page returned 200, DB health returned ok and admin and student sessions reached their respective homes. Authenticated search returned CS301 with 3.00 credits and 0 resources. Signed out both smoke sessions. |

**Demo.** At [local UniHub](http://127.0.0.1:5173) sign in as `admin@unihub.example` with the local development seed password, add a unique course and publish. Sign out, enter as `salma@unihub.example`, open Set up profile, choose Other, enter a department and personal rules, choose summer and save. Search by code, choose Official and Elective, enroll and refresh. Try Operating Systems as self-study. Start a new academic year and choose the demo university to view the earlier term under Other terms.

**Decisions.** One registration per student/course/term across both modes. Attempts are allocated in registration order separately per mode under a student row lock. Official credits come from the catalog. Self-study stores zero. A different institution or policy needs a different term. Opening history is recorded once before the first selected term. Reported GPA remains an estimate, separate from exact points. The private Other department is free text and cannot change the catalog.

**Deferred and open.** Official mark entry, target calculations, GPA scenarios, full admin operations and resource processing are outside P01. Verified institutional scales, retake and rounding rules are still needed before using real university policies. No blocked P01 checks or remaining D02 steps.

## Design reference kit and prompt update (2026-12-31)

**Preparation only · P1.5 implementation pending.** Verified P01 at `caa67dd` on `p01-catalog`. Added [P1.5](../prompts/P01.5-design-system.md) after P01, updated the twenty original prompts, [sequence](PHASES.md), project instructions and UX links. Added [visual specifications](10-DESIGN-SYSTEM.md), [twelve source layouts, PNGs, local assets and licenses](design-references/README.md) and isolated Playwright design checks in `web/playwright.design.config.ts` and `web/tests/design/`. No changes to web application source, backend, dependency manifests, feature requirements, business rules or original tests.

**Verification from the root on Windows.** Used the P01 local uv path, existing web install and Chromium headless shell revision 1260. An initial typecheck found the Playwright snapshot flag on the wrong config object. Corrected it to the project setting and reran the checks.

- `npm.cmd --prefix web run lint`, `npm.cmd --prefix web run typecheck` and `npm.cmd --prefix web run build` passed.
- `npm.cmd --prefix web test -- --config=playwright.design.config.ts` passed 12/12 offline artwork comparisons with zero allowed differing pixels. This verifies the portable reference layouts only.
- Started and stopped the isolated database with `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/database.ps1 -Mode test` and the same command with `-Stop`. With `UNIHUB_MODE=test`, `uv run --locked alembic current` reported `0002_academics (head)`. `npm.cmd --prefix web test` passed all 5 original browser tests. With `UNIHUB_DESIGN_APP=1`, `npm.cmd --prefix web test -- --config=playwright.design.config.ts` passed 2 real sign-in layout checks covering 8 captures across two sizes, languages and themes. These check shared colors, direction, desktop rail placement and overflow. No full app screen has been certified against the twelve images.
- A local Python comparison against `git show HEAD:prompts/…` verified the original build, test and exclusion sections and completion requirements. Checked 162 local links and byte identity of all twelve PNGs and the campus art. `git diff --cached --check` passed after line-ending cleanup.

**Next unverified step.** Run P1.5 on the verified P01 base with the reference kit available. Apply the shared styling to existing screens and add actual component comparisons. Future phases own their matching states. Report any differences due to functionality, data, accessibility or rendering environment. No open product decision.

## P1.5 — Shared presentation and visual regression tests (2026-12-31)

**Milestone 1 · `p01-5-design-system` · verified.** Started from clean `f2c18e1` above P00 `5cf76b5` and P01 `caa67dd`. Verified the implemented P00/P01 screens and the isolated database at `0002_academics (head)`.

**Before the change.** Captured landing, registration, sign-in and its credentials error, student home before setup, Other onboarding, course selection, and the admin catalog with its editor at 1480 × 960. The disposable student account and existing synthetic Super Admin account exercised the real server. The PNGs and JSON in ignored `web/test-results/p15-before/` record the visible actions, labels, form fields, states and observed focus order. Desktop focus starts at Skip to content, then moves through the brand, collapse control, home link, sign-out when available, preferences and page controls. Registration proceeds through display name, email, password and submit. Onboarding keeps university, department, year, term, personal rules, opening history and save. Course selection keeps mode, requirement, enroll and cancel. Catalog management keeps add, search, edit and archive.

**Built.** Shared shell, brand, rail, navigation and header use the physical left edge in both languages. At narrow widths a native modal opens from the left, supports collapse and expand, and returns focus to the opener on close. The account name wraps in the desktop rail footer and appears above the title on mobile. The admin rail links to Course catalog under the existing `/admin` route. The same account-scoped theme and language settings still drive every screen. Shared page headings, cards, actions, explicitly associated fields, badges and status messages cover the seven existing screens, including archived term history and personal rules. Form errors remain visible while scrolling long forms. The standalone campus image has a public-entry crop and is reusable for the P07 greeting. Local Manrope, IBM Plex Sans Arabic and Lucide assets ship with their notices. [Shell](../web/src/WorkspaceShell.tsx) · [Controls](../web/src/ui.tsx) · [Campus art](../web/src/CampusArt.tsx) · [Tokens and layout](../web/src/style.css) · [Licenses](../web/public/licenses/)

**Commands and observed results.** Windows 11 Pro build 22621, Node 26.12.1, npm 11.20.0 and locked Playwright 1.66.1 with Chromium Headless Shell 161.0.8219.4 revision 1260. Used the P01 local uv path, `scripts/database.ps1 -Mode test` and `UNIHUB_MODE=test` for `uv run --locked alembic current` and `uv run --locked python -m api.seed`. The migration reported `0002_academics (head)` and the seed reported zero new synthetic accounts. Playwright launched the actual API on 8001 and Vite on 5174. Stopped the isolated test database with `scripts/database.ps1 -Mode test -Stop` after the final live run.

| Check | Result |
|---|---|
| `npm.cmd --prefix web run lint`, `npm.cmd --prefix web run typecheck`, `npm.cmd --prefix web run build` | Passed. Verified the three license notices in `web/dist/licenses/`. |
| `npm.cmd --prefix web test` | **5/5 passed.** The original 360 × 740 test now opens the modal before checking collapse and sign-out. All original assertions were retained. The final stylesheet was also checked with `--output=../.local/p15-original-final`. |
| `npm.cmd --prefix web test -- --config=playwright.design.config.ts` with `UNIHUB_DESIGN_APP=1` | **9/9 passed.** 74 individual live PNGs in ignored `web/test-results/design-app/`. English and Arabic in light and dark at 1480 × 960 and 412 × 908, plus T11 at 360 × 740. Verified loaded local font faces, heading and control sizes, no clipping, rail geometry, keyboard focus return, long mixed names, LTR codes and numeric fields, real form errors, enrollment and preserved term history. The browser request allowlist saw zero out-of-scope requests. [Live checks](../web/tests/design/workspace.visual.ts) |
| Same design command with `UNIHUB_DESIGN_APP` removed, API and database stopped | **12/12 passed** after the renderer preparation below. A second run with `--repeat-each=2 --fully-parallel --workers=2` passed **24/24**. The earlier cold run passed 2/12. A clean archive of `f2c18e1` produced byte-identical failing desktop renders in that earlier configuration. |
| `git diff --check` and scoped diff review | Passed. Changes are limited to web presentation, local assets and browser checks. API routes, payloads, validation, ownership, decimal logic, persistence and dependencies are unchanged. |

**Visual comparison.** Reviewed shared regions in ignored `web/test-results/p15-component-review.png`. Matched the 224 px desktop rail, 72 px top bar and 38 px gutter to 01 and 09. Compared the control sizes and card edges on real profile and enrollment forms with 02. The live fields use a stronger border for visibility, and the profile uses a three-column desktop grid that stacks on mobile. Compared the dark canvas, header, form and card surfaces with 03 and 12. Matched the 69 px mobile header, 18 px header insets and left menu from 11. The language switch occupies the mobile header alongside the theme switch and account avatar. Landing and the account forms use the shared identity and their own layouts.

**Offline renderer diagnosis.** In fresh Chromium Headless Shell processes on this checkout, loading the artwork immediately produced raw pixel differences inside SVG bounds while the viewport, device pixel ratio and SVG bounds stayed identical. Taking a second screenshot of the cold page reproduced the differences. Reloading the page or letting one frame complete on `about:blank` before navigation removed them. The offline test now gives Chromium that frame at the configured scale using two `requestAnimationFrame` callbacks. A fresh-process audit of each reference after this setup matched all RGBA pixels in all twelve PNGs. The original PNGs, HTML/CSS, expected geometry, screenshot assertions and zero-pixel tolerance remain intact. Diagnostic counts are in ignored `.local/p15-raster-audit.json`. [Offline test](../web/tests/design/screens.reference.ts)

**Deferred and next unverified step.** Full-frame comparisons belong to the phases that deliver the pictured dashboard and greeting, final-score calculator, reader and note preview, resource review, planner, practice, concept map, community, career and insights. The current app captures cover the corresponding shared regions. P02 final-target work is the next phase to verify. No open product decision.
