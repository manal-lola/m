# MONETA — Personal Finance & Budget Tracker

**T-06 · Software Project Training** · React/Vite frontend · Node.js/Express REST API · SQLite/Drizzle ORM

MONETA is a full-stack application for manually recording income and expenses, categorizing transactions, setting monthly spending budgets, tracking savings goals, and reviewing financial summaries. It is a university training project, not a bank: it does **not** connect to bank accounts, transfer money, or provide investment advice. Savings-goal amounts are entered manually and do not automatically change the transaction ledger.

**Deployed site:** https://moneta-web-production-171d6927.up.railway.app/  
**Source:** https://github.com/manal-lola/m  
**Development branch:** `moneta-delivery` (academic documentation and further delivery work); **default branch:** `main`.

> **Verification status:** The committed baseline under `docs/evidence/baseline.txt` records 34 passing tests on 23 December 2026 against an isolated test database at revision `bb23265`. That is historical evidence, **not** a claim that tests were re-run in the current environment or that production/browser behavior is fully verified. Consult `docs/TEST_REPORT.md` for coverage and omissions.

## Features and current scope

- **Accounts:** registration, login, logout, profile-name and password updates; password hashes are stored with bcrypt; JWTs are tied to revocable database-backed sessions.
- **Personal records:** user-scoped create/read/update/delete operations for transactions, categories, monthly budgets, and savings goals, with input validation.
- **Dashboard and reports:** monthly summaries, expense-category totals, six-month history, budget usage, search/filter, pagination, and CSV export. Financial values are derived from stored records; the *public landing-page preview* displays explicitly illustrative figures.
- **Administrator:** user listing and account management (name, email, role, active/blocked state), plus aggregate counts from the REST API. **Cross-user financial-record list/detail/edit APIs and a basic administrator editor have been added on the development branch, with local HTTP and Chromium evidence in docs/TEST_REPORT.md** (FR-15 / Gap 6).
- **Appearance:** English, Arabic with RTL, and Simplified Chinese; persisted browser-side theme and language; illustrated light/dark landing experience.

**Known incompleteness:** The dashboard lacks a dedicated failed-load/retry view (FR-16), and the current administrator interface does not show all available budget/goal count fields. Other UX, security, and end-to-end behaviors require further testing. Do not treat an existing screen or API contract as evidence that every workflow passed.

## Technology and structure

| Layer | Technology | Location |
|---|---|---|
| Browser | React 18, Vite 6, Recharts, Lucide React, Fetch API | `frontend/` |
| API | Node.js 22+, Express 4, Zod validation, Helmet, CORS, express-rate-limit | `backend/src/` |
| Identity | JWT, bcryptjs, database-backed sessions, optional Google identity verification | `backend/src/app.js` |
| Persistence | SQLite via better-sqlite3, Drizzle ORM for record operations, parameterized SQL reporting | `backend/src/db.js`, `backend/src/models/`, `backend/src/repositories/`, `database/schema.sql` |
| Deployment | Multi-stage Dockerfile on Railway, SQLite file on configured persistent volume | `Dockerfile` |

Relevant source: `frontend/src/App.jsx` contains the current app/dashboard pages; `Welcome.jsx` and `Preferences.jsx` handle the welcome experience and localization. The backend has `app.js` controllers plus record services and repositories. These are still candidates for the architecture refactoring in Gaps 7 and 8.

## Requirements

Install **Node.js 22 or newer** and npm. For container deployment, use Docker; Railway hosts the existing deployment. A browser that supports modern JavaScript is required.

### Local installation

```sh
git clone https://github.com/manal-lola/m.git
cd m
git switch moneta-delivery
npm install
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

**Production precaution:** A persistent mounted volume must contain `/data/moneta.db`. A fresh/ephemeral file would appear as an empty database; replacing the file or removing the volume would endanger user data. Back up the file and verify volume configuration before any deployment or database change. Tests use `:memory:` and must never point at the live database.

### First-time demo administrator

Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` as local or protected Railway environment variables before startup. The server creates an administrator **only if that email is not already in the users table**. It does not overwrite the password or promote an existing account. Confirm correct role using an isolated local/demo database; do not use real user data in the demo. Never expose admin credentials in screenshots or submissions.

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
- [Design report, architecture, ER diagram, and wireframes](docs/DESIGN.md).
- [REST API documentation](docs/API.md).
- [Development acceptance checkpoints](docs/DEVELOPMENT.md).
- [Test plan, results, limitations, and defect register](docs/TEST_REPORT.md).
- [Recorded historical baseline output](docs/evidence/baseline.txt).
- [Original physical SQLite schema](database/schema.sql).
- [Delivery plan](docs/PROJECT_PLAN.md).

**Formal course compliance requires direct review of both university documents:** *Software Project Training — Phase 2 Design (v2)* and *Software Project Training — Phase 3 Development (v2)*. Their full authoritative contents are not included in this repository. Until supplied, the repository notes are a working interpretation; a complete requirement-by-requirement course traceability matrix cannot be validated.

### Open delivery work (ordered)

1. **Gap 5: README** — this installation/operations/documentation guide.
2. **Gap 6: admin records** — code and additional HTTP test are committed; local HTTP and category editing checks passed. Production verification remains open.
3. **Gap 7** — App handles navigation and session state. Pages, shared components, dashboard loading and formatting live in frontend/src/{pages,components,hooks,utils}. The API client stays in api.js.
4. **Gap 8** — backend/src/app.js assembles the API. routes/ groups authentication, finance and administrator handlers. middleware/http.js handles sessions and errors. schemas.js validates records. services/ and repositories/ handle record mutations and shared queries.
5. **Gap 9** — removed unused imports and redundant profile state. Admin list loads and retries now share one cancellable effect.
6. **Gap 10** — loading, failure and retry views protect against misleading financial defaults. See UI10.
7. **Gap 11: admin totals** — display and test budgets/goals counts and any authorized totals required by course documents.
8. **Gaps 12–16:** recover exact scope from the original checklist/course materials; **do not invent requirements**.

The course presentation file itself was not located in the inspected repository tree; obtain it separately for a genuine Gap 4 review. Genuine team contribution evidence must come from real GitHub history, not fabricated commits.

## References and acknowledgments

Implementation technologies: [React](https://react.dev/), [Vite](https://vite.dev/), [Express](https://expressjs.com/), [SQLite](https://sqlite.org/docs.html), [Drizzle ORM](https://orm.drizzle.team/), [Zod](https://zod.dev/), [JSON Web Tokens (RFC 7519)](https://www.rfc-editor.org/rfc/rfc7519), and [OWASP authentication guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html).

These are background/technology references, **not** citations asserting course compliance or independent security certification. Student contributors should be acknowledged according to verifiable contributions and the university's rules.
