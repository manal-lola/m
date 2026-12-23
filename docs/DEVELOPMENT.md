# MONETA · Phase 2 and Phase 3 traceability

**Current role-workspace acceptance** — see [ROLE_VERIFICATION.md](ROLE_VERIFICATION.md) for reproducible local role tests on the separate feature branch, including global content deletion and administrator activity. The following table preserves the earlier course delivery baseline.

This review uses the course criteria supplied by the project owner on 24 December 2026. Evidence refers to the moneta-delivery branch through a933aea and isolated local tests. A pass applies to the stated check. CAN'T VERIFY identifies evidence outside this review.

## Phase 2 · Design

| Requirement | Evidence | Result |
|---|---|---|
| Separate frontend, backend and persistence tiers with REST/JSON | [Architecture](DESIGN.md), frontend/src/api.js, backend/src/app.js and database/schema.sql. Chromium UI14 used Express and SQLite. | Pass |
| Five or more tables, keys, indexes, ER diagram and physical schema | [Schema](../database/schema.sql) has nine tables and explicit relationship indexes. [ER diagram](DESIGN.md) and [data dictionary](SRS.md) describe ownership and sessions. DB01 verifies reopening an older database. | Pass |
| Third normal form | [Gap 12 decision](DESIGN.md) and F24 explain the dependency between optional category and direction. Owner identifiers are also retained for scoping. | Documented exception. Strict 3NF is CAN'T VERIFY. |
| API table covering 12 or more endpoints | [Method, path, parameters and response](API.md) covers 47 method/path combinations when the two generic administrator rows are expanded. Five public and 42 protected. | Pass |
| At least five screens and their flow | [Eight screen designs and navigation](DESIGN.md), UI14, commit 62bdeca | Pass |
| Design work on GitHub | See commits 1d00457, 519120d, 77ddaf0 and 62bdeca on moneta-delivery. | Pass |

## Phase 3 · Development

| Requirement | Source and verification | Result |
|---|---|---|
| JWT, bcrypt and protected routes | backend/src/routes/auth.js and middleware/http.js in the same source directory. Integration tests cover login, protected profile, session revocation and administrator permissions. | Pass locally |
| Controller, service, data access and ORM | backend/src/routes/finance.js dispatches record mutations to services/records.js, which uses repositories/records.js and Drizzle models. Lists, reporting and some account handlers still use prepared SQL directly. | Pass for core CRUD. Uniform separation across every route is CAN'T VERIFY. |
| CRUD on at least three modules with validation, pagination and search/filter | Categories, transactions, budgets and goals use schemas.js and services/records.js. Integration cases exercise dates, input errors, owner scope, query filters, pagination and details. | Pass locally |
| Shared JSON format, error handling and statuses | app.js wraps JSON, middleware/http.js maps errors. The API table identifies bodyless 204 deletes. Session and HTTP tests check envelopes and errors. | Pass for tested cases |
| Five or more API pages and guarded navigation | frontend/src/App.jsx, utils/routes.js, pages/Dashboard.jsx, hooks/useDashboard.js. UI14 visited overview, transactions, budgets, goals, reports, settings and admin. F22 verifies server permissions. | Pass locally |
| Fetch, central URL, CORS or proxy and 401 redirect | frontend/src/api.js, frontend/vite.config.js and backend/src/app.js. UI17 verified the login URL and form. Six request tests cover session handling. | Pass locally |
| Form validation and loading, failure, retry and empty views | components/Records.jsx and pages/Settings.jsx under frontend/src. UI10 aborted a request, UI11 exercised empty search and UI17 verified profile changes. | Pass for tested flows |
| Registration, login and both roles performing personal CRUD | backend/tests/integration.test.js covers registration, login and CRUD. Administrators are seeded or promoted. Public registration creates ordinary users. UI06 and UI18 cover edits in Chromium. | Pass at API level. Every action in both roles in a browser is CAN'T VERIFY. |
| Feature branches and at least 20 meaningful commits | Verified main and moneta-delivery, 47 commits through a933aea. Distinct changes include schema, validation, middleware, ORM, CRUD, session handling, navigation, dashboard, settings, reports, testing and design. Review git log --oneline moneta-delivery. | Commit threshold met. Separate per-feature branch history is CAN'T VERIFY. |
| All members contribute | Git author labels and AI-assisted changes cannot prove which student performed each task. | CAN'T VERIFY |

## Reproduction and release status

Use the [installation guide](../README.md), then run the combined Node suite and Vite build. See the [test report](TEST_REPORT.md) and [captured test output](evidence/development.tap). The local build passed with a JavaScript chunk over 500 kB. The public Railway landing page and health endpoint responded, but the observed script differed from the local bundle. The deployed revision, persistence after production restart and real Google consent are CAN'T VERIFY from those public checks.
