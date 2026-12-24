# MONETA — Personal Finance & Budget Tracker

**T-06 · Software Project Training** · React/Vite frontend · Node.js/Express REST API · SQLite/Drizzle ORM

MONETA is a full-stack application for manually recording income and expenses, categorizing transactions, setting monthly spending budgets, tracking savings goals, and reviewing financial summaries. It is a university training project, not a bank: it does **not** connect to bank accounts, transfer money, or provide investment advice. Savings-goal amounts are entered manually and do not automatically change the transaction ledger.

**Deployed site:** https://moneta-web-production-171d6927.up.railway.app/
**Source:** https://github.com/manal-lola/m
**Role-workspace branch:** `feature/distinct-user-admin-modes` (not deployed); **default branch:** `main`.

> **Role-workspace verification on this branch** — 54 combined Node tests and 20 browser checkpoints passed in isolated test databases. The production build passed with a bundle-size warning. See [role acceptance evidence](docs/ROLE_VERIFICATION.md) for raw results, screenshots and reproducible steps; [the test report](docs/TEST_REPORT.md) retains historical baselines.

## Features and current scope

- **Accounts:** registration, login, logout, profile-name and password updates; password hashes are stored with bcrypt; JWTs are tied to revocable database-backed sessions.
- **Personal records:** user-scoped create/read/update/delete operations for transactions, categories, monthly budgets, and savings goals, with input validation.
- **Dashboard and reports:** monthly summaries, expense-category totals, six-month history, budget usage, search/filter, pagination, and CSV export. Financial values are derived from stored records; the *public landing-page preview* displays explicitly illustrative figures.
- **Separate role workspaces:** normal accounts sign in to their personal dashboard. Administrators sign in to a dedicated Admin workspace with Overview, Users, Content, Activity log and Settings. The admin console supports owner-attributed record inspection, edits and deletion, with confirmation and audit events. Admins can explicitly open their personal workspace. [Role acceptance evidence and setup guide](docs/ROLE_VERIFICATION.md).
- **Appearance:** English, Arabic with RTL, and Simplified Chinese; persisted browser-side theme and language; illustrated light/dark landing experience.

**Limits** — Google login requires a configured client ID. Real OAuth consent, production deployment of this branch and production data persistence are CAN’T VERIFY. Savings goals support optional target dates. Older databases receive a nullable target_date column on first startup.

## Technology and structure

| Layer | Technology | Location |
|---|---|---|
| Browser | React 18, Vite 6, Recharts, Lucide React, Fetch API | `frontend/` |
| API | Node.js 22+, Express 4, Zod validation, Helmet, CORS, express-rate-limit | `backend/src/` |
| Identity | JWT, bcryptjs, database-backed sessions, optional Google identity verification | `backend/src/routes/auth.js` and `backend/src/middleware/http.js` |
| Persistence | SQLite via better-sqlite3, Drizzle ORM for record operations, parameterized SQL reporting | `backend/src/db.js`, `backend/src/models/`, `backend/src/repositories/`, `database/schema.sql` |
| Deployment | Multi-stage Dockerfile on Railway, SQLite file on configured persistent volume | `Dockerfile` |

Relevant source: `frontend/src/App.jsx` coordinates routing and authentication; dedicated pages live in `frontend/src/pages/`; `Welcome.jsx` and `Preferences.jsx` handle the welcome experience and localization. The backend has `app.js` controllers plus record services and repositories.

## Requirements

Install **Node.js 22 or newer** and npm. For container deployment, use Docker; Railway hosts the existing deployment. A browser that supports modern JavaScript is required.

### Local installation

```sh
git clone https://github.com/manal-lola/m.git
cd m
git switch feature/distinct-user-admin-modes
npm ci
npm run install:all
cp backend/.env.example backend/.env
```

On Windows PowerShell, replace the final command with `Copy-Item backend/.env.example backend/.env`. Configure a **random, private `JWT_SECRET` of at least 32 characters** in the new file. Do not use the example placeholder outside disposable local testing. The backend reads environment variables via dotenv.

Start the backend and frontend together:

```sh
npm run dev
```

Open **http://localhost:5173**. The backend defaults to port **4000**. Vite proxies `/api` to that backend (see `frontend/vite.config.js`). For the REST health endpoint, request `http://localhost:4000/api/health`.

### Environment configuration

| Variable | Required? | Description |
|---|---|---|
| `JWT_SECRET` | Yes | Strong signing secret; startup rejects values shorter than 32 characters. |
| `PORT` | No | API listening port, default `4000`; Railway normally sets this. |
| `CLIENT_ORIGIN` | For cross-origin clients | Allowed CORS origin, default `http://localhost:5173`. |
| `DATABASE_PATH` | No locally; important for Railway | SQLite file path. Default `./moneta.db`; Docker production default `/data/moneta.db`. |
| `ADMIN_EMAIL` | Optional | Email for **first-time demo administrator creation** at server startup. |
| `ADMIN_PASSWORD` | Required if seeding admin | Strong unique password, 12+ characters and at most 72 UTF-8 bytes. |
| `GOOGLE_CLIENT_ID` | Optional | Authorized Google OAuth web client ID; without it Google login stays unavailable. |
| `VITE_API_URL` | Optional at frontend build time | Overrides the client API base; normally `/api`. |

Never commit a populated `.env`, JWT secret, administrator credentials, OAuth credentials, or production database file.

### SQLite setup and preservation

On startup, `backend/src/db.js` opens `DATABASE_PATH`, enables foreign keys and WAL mode, and applies the idempotent `database/schema.sql` DDL. No separate migration command is currently provided. The schema defines users, categories, transactions, budgets, goals, session audit, active sessions, Google identity links, and OAuth nonces.

Before upgrading a legacy savings_goals table, startup creates a private .moneta-before-deadlines-* directory beside the database and checks the snapshot.db copy with SQLite integrity_check. Failure stops the migration. Protect this copy as production data. It shares the same volume and cannot recover a lost volume.

**Production precaution:** A persistent mounted volume must contain `/data/moneta.db`. A fresh/ephemeral file would appear as an empty database; replacing the file or removing the volume would endanger user data. Back up the file and verify volume configuration before any deployment or database change. Tests use `:memory:` and must never point at the live database.

### First-time demo administrator

Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` as local or protected Railway environment variables before startup. The server creates an administrator **only if that email is not already in the users table**. It does not overwrite the password or promote an existing account. An existing administrator can promote a registered account from Users → Edit → Role, then confirm the change. The promoted account must sign in again. Railway uses the same variables in the service Variables tab; keep them private. See the [role setup and verification guide](docs/ROLE_VERIFICATION.md) for exact steps. Confirm correct role using an isolated local/demo database; do not use real user data in the demo. Never expose admin credentials in screenshots or submissions.

## Testing and development checks

Run after installing dependencies:

```sh
npm test --prefix backend
node --test frontend/tests/*.test.js
npm run build --prefix frontend
```

Or run the combined tests from the repository root:

```sh
node --test --test-reporter=spec backend/tests/*.test.js frontend/tests/*.test.js
```

The backend suite exercises real HTTP endpoints against temporary in-memory SQLite; frontend tests simulate request/session network behavior. They are **not** substitutes for interactive browser, responsiveness, accessibility, real OAuth, Railway health, or production persistence checks. Keep test IDs, steps, actual assertions, and evidence in `docs/TEST_REPORT.md`. The existing Docker build runs backend tests, frontend tests, and a Vite build before producing its runtime image.

## Deployment (existing Railway service)

The checked-in `Dockerfile` builds dependencies, executes tests, builds `frontend/dist`, and starts `backend/src/server.js`. The Node/Express process serves the built frontend and `/api` endpoints.

1. Confirm which GitHub **branch** the existing Railway service deploys; the repository's `main` and `moneta-delivery` are not the same branch.
2. Verify the Railway volume is mounted at `/data`, with `DATABASE_PATH=/data/moneta.db`, and preserve the existing SQLite file.
3. Preserve protected variables, especially `JWT_SECRET` and any seeded admin or Google settings. Do not paste their values into GitHub.
4. Run the test/build commands above against the intended revision before approving a deployment.
5. Deploy through the **existing** Railway service. Check its logs, `/api/health`, unauthenticated routes, authenticated user workflows, and authorized admin workflows **after** deployment. Record real observed results; a successful build alone is not proof of successful deployment.

There is no claim here that the latest development-branch revision is deployed, that production health was just checked, or that every browser workflow has passed.

## API reference

See [REST API contract](docs/API.md). The base path is `/api`. Authenticated requests use `Authorization: Bearer <JWT>`. JSON responses normally use `{ "code": 0, "message": "ok", "data": ... }`; successful deletes return 204 with no body. Error responses use an HTTP-derived code/message and null data. Per-user routes must hide other users' records; administrator routes check the live database role, not merely a JWT claim.

Useful entry points include `/api/auth/register`, `/api/auth/login`, `/api/auth/me`, `/api/transactions`, `/api/budgets`, `/api/goals`, `/api/summary`, `/api/history`, `/api/admin/users` and `/api/admin/stats`. Review the contract before adding routes or changing output shapes.

## Academic documentation and traceability

- [SRS and numbered acceptance requirements](docs/SRS.md) — FR-01–FR-18 and NFR-01–NFR-08.
- [UML use-case scenarios and diagram](docs/USE_CASES.md) — diagram in `docs/figures/use-cases.svg`.
- [Design report, architecture, ER diagram, and screen designs](docs/DESIGN.md).
- [REST API documentation](docs/API.md).
- [Phase 2 and Phase 3 requirements traceability matrix](docs/DEVELOPMENT.md).
- [Test plan, results, limitations, and defect register](docs/TEST_REPORT.md).
- [Recorded historical baseline output](docs/evidence/baseline.txt).
- [Original physical SQLite schema](database/schema.sql).
- [Delivery plan](docs/PROJECT_PLAN.md).

### AI assistance and contribution evidence

AI assistance was used for development, refactoring, tests, troubleshooting, documentation and the capture of local browser examples. The screen images use isolated test fixtures. AI-assisted work and automated commits do not establish an individual student's contribution. Assess individual work using attributable commits, reviews and each student's explanation.

### Delivery checklist

1. **Gap 5: README** — this installation/operations/documentation guide.
2. **Gap 6: admin records** — code and additional HTTP test are committed; local HTTP and category editing checks passed. Production verification remains open.
3. **Gap 7** — App handles navigation and session state. Pages, shared components, dashboard loading and formatting live in frontend/src/{pages,components,hooks,utils}. The API client stays in api.js.
4. **Gap 8** — backend/src/app.js assembles the API. routes/ groups authentication, finance and administrator handlers. middleware/http.js handles sessions and errors. schemas.js validates records. services/ and repositories/ handle record mutations and shared queries.
5. **Gap 9** — removed unused imports and redundant profile state. Admin list loads and retries now share one cancellable effect.
6. **Gap 10** — loading, failure and retry views protect against misleading financial defaults. See UI10.
7. **Gap 11** — account search and all-month financial totals for the system and each selected owner. See F23 and UI11.
8. **Gap 12** — the design report explains optional category references and the 3NF exception. F24 verifies that deletion preserves direction.
9. **Gap 13** — retain custom components by project owner decision.
10. **Gap 14** — eight local browser screens and navigation flow in the design report.
11. **Gap 15** — retired the V3–V6 status notes. The AI-use disclosure above applies to this branch.
12. **Gap 16** — root, frontend and backend dependency versions are locked. Use npm ci in each package. The Docker build installs the two application packages from their locks.
