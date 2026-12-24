# MONETA — Personal Finance & Budget Tracker

**T-06 · Software Project Training** · Team: **Manal Kasmi**, **Sofia Atia Allah**, **Jamila Hilal**

MONETA is a full-stack personal finance application for manually recording income and expenses, categorizing transactions, setting monthly spending budgets, tracking savings goals, and reviewing financial summaries. It is a university training project, not a bank: it does **not** connect to bank accounts, transfer money, or provide investment advice. Savings-goal amounts are entered manually and do not automatically change the transaction ledger.
it also works on the phone check the link below on your phone browser.

**Live application:** https://moneta-wallet.up.railway.app/  
**Source code:** https://github.com/manal-lola/m

## Features and scope

- **Accounts and security:** registration, login, logout, profile-name and password updates; bcrypt password hashing; JWT authentication backed by revocable database sessions.
- **Personal finance:** user-scoped create, read, update and delete operations for transactions, categories, monthly budgets and savings goals.
- **Dashboard and reports:** monthly summaries, expense-category totals, six-month history, budget usage, search, filters, pagination and CSV export.
- **Separate User and Admin workspaces:** users access their own financial workspace. Administrators have a separate overview, user management, content management and activity log, and can explicitly return to their personal workspace.
- **Admin controls:** owner-attributed record inspection, editing and deletion with confirmation and audit events; role and account-status management.
- **Feedback and loading states:** loading spinners during authentication and workspace loading, disabled form submission while requests are pending, and visible error/retry feedback where implemented.
- **Category icons:** category-specific Lucide icons with a fallback icon for unrecognized or custom category names.
- **Preferences and appearance:** English, Arabic with right-to-left layout, and Simplified Chinese; persisted browser-side language and light/dark theme preferences.
- **Illustrated interface:** custom MONETA landscape and finance artwork is used in the welcome and application experience.

The public landing-page preview uses illustrative figures. Financial records and savings-goal values are entered by the user; they are not imported from a bank.

## Limits and external configuration

- Google sign-in requires a configured Google OAuth client ID. The application can report that Google sign-in is unavailable when the client is not configured. Real Google consent depends on the external provider configuration.
- Savings goals support optional target dates. Older databases receive a nullable `target_date` column during startup.
- The JavaScript production bundle exceeds Vite's 500 kB warning threshold. The recorded build succeeds, but reports this non-blocking bundle-size warning.
- Automated tests and browser checks cover the scenarios documented in the test report; they do not prove every browser, device, production-data or external OAuth scenario.

## Technology and source structure

| Layer | Technology | Main source locations |
|---|---|---|
| Browser application | React 18, Vite 6, Recharts, Lucide React | `frontend/src/` |
| API | Node.js 22+, Express 4, Zod, Helmet, CORS, express-rate-limit | `backend/src/` |
| Authentication | JWT, bcryptjs, database-backed sessions, optional Google identity verification | `backend/src/routes/auth.js`, `backend/src/middleware/http.js` |
| Database | SQLite via better-sqlite3; Drizzle ORM for record operations | `backend/src/db.js`, `backend/src/models/`, `backend/src/repositories/`, `database/schema.sql` |
| Deployment | Dockerfile and Railway service with persistent SQLite volume | `Dockerfile` |

### Important source files

- `frontend/src/App.jsx` — application routing, authentication state and workspace selection.
- `frontend/src/pages/Auth.jsx` — login, registration and authentication loading states.
- `frontend/src/pages/Dashboard.jsx` — personal User workspace.
- `frontend/src/pages/AdminDashboard.jsx` — Admin workspace.
- `frontend/src/components/CategoryIcon.jsx` — category-to-icon mapping and fallback icon.
- `frontend/src/api.js` — shared API client and session handling.
- `frontend/src/Preferences.jsx` — language, direction and theme preferences.
- `backend/src/server.js` — server startup and database initialization.
- `backend/src/app.js` — Express application setup, middleware and route registration.
- `backend/src/routes/auth.js` — authentication and account endpoints.
- `backend/src/routes/finance.js` — personal financial endpoints.
- `backend/src/routes/admin.js` — administrator endpoints.
- `backend/src/middleware/http.js` — authentication, authorization and HTTP error helpers.
- `backend/src/services/records.js` — financial record business logic.
- `backend/src/repositories/records.js` — Drizzle-backed record persistence.
- `backend/src/db.js` and `database/schema.sql` — SQLite connection and schema.

The backend uses route modules and shared middleware, services and repositories; it does not use a single `app.js controllers` directory or controller file.

## Requirements

Install **Node.js 22 or newer** and npm. For container deployment, use Docker. A modern browser with JavaScript enabled is required.

## Local installation

Clone the repository and install the locked dependencies:

```sh
git clone https://github.com/manal-lola/m.git
cd m
npm ci
npm run install:all
cp backend/.env.example backend/.env
```

On Windows PowerShell, replace the last command with:

```powershell
Copy-Item backend/.env.example backend/.env
```

Set a **private, randomly generated `JWT_SECRET` of at least 32 characters** in `backend/.env`. Do not use the example placeholder as a real signing secret.

Start the backend and frontend together:

```sh
npm run dev
```

Open **http://localhost:5173**. The backend defaults to port **4000**. Vite proxies `/api` to the backend (see `frontend/vite.config.js`). The API health endpoint is `http://localhost:4000/api/health`.

## Environment configuration

| Variable | Required? | Description |
|---|---|---|
| `JWT_SECRET` | Yes | Private signing secret; startup rejects values shorter than 32 characters. |
| `PORT` | No | API listening port; defaults to `4000`. |
| `CLIENT_ORIGIN` | For cross-origin clients | Allowed CORS origin; defaults to `http://localhost:5173`. |
| `DATABASE_PATH` | No locally; important in production | SQLite file path; local default `./moneta.db`, Docker production default `/data/moneta.db`. |
| `ADMIN_EMAIL` | Optional | Email used for first-time local/demo administrator seeding. |
| `ADMIN_PASSWORD` | Required when seeding an administrator | Password for that local/demo administrator; use a unique value. |
| `GOOGLE_CLIENT_ID` | Optional | Authorized Google OAuth web client ID. |
| `VITE_API_URL` | Optional at frontend build time | Overrides the client API base; normally `/api`. |

Never commit populated environment files, real passwords, JWT signing secrets, OAuth credentials or production database files.

### Local demo administrator — LOCAL TESTING ONLY

For a disposable local test database, the following demo account can be used:

```dotenv
ADMIN_EMAIL=demo-admin@example.test
ADMIN_PASSWORD=LocalDemoOnly-2026!
```

**These credentials are strictly for local testing. NEVER configure or use them on the live website or in Railway production.** Use a disposable local SQLite database and keep these values out of production settings, screenshots and public demonstrations.

The backend seeds an administrator at startup only when the configured email does not already exist in the users table. It does not replace the password or promote an existing account. An existing administrator can promote a registered account through Users → Edit → Role, then confirm the change.

The project owner reports that attempting to sign in to the live site with the local demo credentials failed. The connected Railway integration exposes production variable names but withholds their values, so this README does not claim an independent value-by-value comparison. Keep the demo credentials out of production regardless.

## SQLite setup and data preservation

On startup, `backend/src/db.js` opens `DATABASE_PATH`, enables foreign keys and WAL mode, and applies the idempotent `database/schema.sql` DDL. No separate migration command is currently provided. The schema includes users, categories, transactions, budgets, goals, session audit, active sessions, Google identity links and OAuth nonces.

Before upgrading a legacy `savings_goals` table, startup creates a private `.moneta-before-deadlines-*` directory beside the database and checks the `snapshot.db` copy with SQLite `integrity_check`. Failure stops the migration. Protect this copy as production data; it is stored beside the database and cannot recover a lost volume.

**Production data precaution:** the Railway service uses a persistent volume mounted at `/data`, with the database configured at `/data/moneta.db`. Do not replace the database file or remove the volume. Back up the database and verify the volume configuration before any deployment or database change. Tests use disposable or in-memory databases and must never target live user data.

## Testing and build

Run the checks from the repository root after installing dependencies:

```sh
npm test --prefix backend
node --test frontend/tests/*.test.js
npm run build --prefix frontend
```

Or run both Node test suites with one command:

```sh
node --test --test-reporter=spec backend/tests/*.test.js frontend/tests/*.test.js
```

### Recorded verification evidence

The checked-in role verification evidence records:

- **54 automated Node tests passed, 0 failed, 0 skipped.** The total includes nested subtests; it is not a count of 54 separate test files or browser cases.
- **20 browser acceptance checkpoints passed**, covering User and Admin workflows, personal record operations, role and account controls, owner-filtered admin content, audit events and mobile admin navigation.
- **Vite production build passed**, with a non-blocking warning because the minified JavaScript bundle is larger than 500 kB. The recorded output reports a 715.74 kB JavaScript bundle.

These are previously recorded results in `docs/evidence/roles/`, not a claim that the commands were rerun during this README update. See [role verification](docs/ROLE_VERIFICATION.md), [test report](docs/TEST_REPORT.md), [Node test output](docs/evidence/roles/node.tap), [browser results](docs/evidence/roles/browser.txt) and [build output](docs/evidence/roles/build.txt) for scope and raw evidence.

Automated tests use temporary or in-memory SQLite databases. They do not replace checks of real Google OAuth consent, every browser/device combination, load tolerance or production data persistence.

## Deployment — existing Railway service

The live application is hosted at https://moneta-wallet.up.railway.app/. The existing Railway production service is connected to this repository's **`main` branch**, builds the application and serves the frontend and `/api` from the Node/Express process. Its persistent volume is mounted at `/data`.

Before a deployment:

1. Run the backend tests, frontend tests and production build against the intended revision.
2. Preserve the existing Railway environment variables, especially `JWT_SECRET`, and do not copy local demo credentials into production.
3. Confirm the persistent volume remains mounted at `/data` and `DATABASE_PATH=/data/moneta.db`.
4. After deployment, check Railway logs, `/api/health`, user workflows and authorized administrator workflows.
5. Record observed results. A successful build alone does not prove that every production workflow works.

**Deployment trigger:** because the production service follows `main`, pushing a commit to `main` can trigger a Railway deployment. Review the Railway service's deployment settings before merging documentation-only changes; do not assume a README-only commit is excluded from builds.

## API reference

See the [REST API contract](docs/API.md). The base path is `/api`. Authenticated requests use `Authorization: Bearer <JWT>`. JSON responses normally use `{ "code": 0, "message": "ok", "data": ... }`; successful deletes return HTTP 204 with no body. Error responses use an HTTP-derived code/message and null data. Per-user routes must hide other users' records; administrator routes check the live database role, not merely a JWT claim.

Useful entry points include `/api/auth/register`, `/api/auth/login`, `/api/auth/me`, `/api/transactions`, `/api/budgets`, `/api/goals`, `/api/summary`, `/api/history`, `/api/admin/users` and `/api/admin/stats`. Review the API contract before adding routes or changing response shapes.

## Academic documentation and traceability

- [SRS and numbered acceptance requirements](docs/SRS.md) — FR-01–FR-18 and NFR-01–NFR-08.
- [UML use-case scenarios and diagram](docs/USE_CASES.md) — diagram in `docs/figures/use-cases.svg`.
- [Design report, architecture, ER diagram and screen designs](docs/DESIGN.md).
- [REST API documentation](docs/API.md).
- [Phase 2 and Phase 3 requirements traceability matrix](docs/DEVELOPMENT.md).
- [Test plan, results, limitations and defect register](docs/TEST_REPORT.md).
- [Recorded historical baseline output](docs/evidence/baseline.txt).
- [SQLite schema](database/schema.sql).
- [Project plan](docs/PROJECT_PLAN.md).

## Credits and licenses

The application uses the following direct open-source dependencies. License identifiers below are taken from the checked-in package-lock metadata; consult each upstream project and its license file for the full terms.

| Library | Use | License |
|---|---|---|
| React and React DOM | UI framework | MIT |
| Vite and @vitejs/plugin-react | Frontend build tooling | MIT |
| Recharts | Charts and data visualizations | MIT |
| Lucide React | Interface and category icons | ISC |
| Express | HTTP server and API routing | MIT |
| better-sqlite3 | SQLite driver | MIT |
| Drizzle ORM | Database query/ORM layer | Apache-2.0 |
| Zod | Request/data validation | MIT |
| bcryptjs | Password hashing | MIT |
| jsonwebtoken | JWT handling | MIT |
| Helmet | HTTP security headers | MIT |
| CORS | Cross-origin request middleware | MIT |
| express-rate-limit | Request rate limiting | MIT |
| dotenv | Environment configuration | BSD-2-Clause |
| Google Auth Library | Google identity verification | Apache-2.0 |
| Bodoni Moda and DM Sans (Fontsource packages) | Typography | SIL Open Font License 1.1 |
| concurrently | Local development process runner | MIT |

**Artwork:** MONETA includes locally stored artwork files in `frontend/public/`, including `finance-background.webp`, `moneta-hills.webp`, `moneta-night.webp`, `moneta-river.webp`, `moneta-welcome.webp` and related assets. The artwork source and original attribution are **not documented in the repository**. No external creator, website or license is claimed here.

No additional borrowed source-code attribution is documented in the repository. Review the source and asset provenance before redistributing the project or its artwork. The repository does not currently provide a top-level project license; third-party dependency licenses do not automatically license MONETA itself.

## Team

| Member | Name | Role |
|---|---|---|
| 1 | Manal Kasmi | |
| 2 | Sofia Atia Allah | |
| 3 | Jamila Hilal | |

### AI assistance and contribution evidence

AI assistance was used for development, refactoring, tests, troubleshooting, documentation and the capture of local browser examples. The screen images use isolated test fixtures. AI-assisted work and automated commits do not establish an individual student's contribution. Assess individual work using attributable commits, reviews and each student's explanation.
