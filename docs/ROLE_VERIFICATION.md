# USER and ADMIN workspaces — acceptance evidence

**Scope:** feature/distinct-user-admin-modes, based on main at cfe16c0. All tests use disposable SQLite databases with generated passwords. No production records, credentials, variables, schema, deployment or main-branch changes are involved.

## What changed

The previous version used a shared personal dashboard and added an administrator menu item only if the signed-in account already had the admin role. Registration created normal users. Merely logging in with an email named "admin" did not grant privileges. The old admin interface had account listing/search and owner-scoped viewing/editing, but lacked a dedicated landing page, global content management with owner labels, record deletion and a dedicated audit log.

Now a normal login routes to `/#/app/overview`; an admin login routes to `/#/admin/overview`. A separate navigation and visible Admin badge distinguish admin mode. Existing accounts, personal records, SQLite schema, custom components, themes and languages are retained. All privileged API routes check the database-backed session and live role. Role changes and blocking revoke sessions; subsequent requests require reauthentication.

## Acceptance matrix

The IDs below reference real test assertions, not just proposed checks. PASS refers to the test environment and this branch only.

| Requirement | Result | Evidence |
|---|---|---|
| Normal user login opens own dashboard; User indicator | PASS | B01, R12 |
| Transactions — own create, view, edit and delete | PASS | B05, B09, R02–R03, R09 |
| Budgets — own create, view, edit and delete | PASS | B06, B09, R02–R03, R09 |
| Goals — own create, view, edit and delete | PASS | B07, B09, R02–R03, R09 |
| Categories — own create, view, edit and delete | PASS | B04, B09, R02–R03, R09 |
| Own reports and settings | PASS | B08, R04 |
| No admin navigation/page in user mode | PASS | B01, B03 |
| Direct admin URL redirects normal user | PASS | B03, R13 (hash links and server path) |
| Protected admin API denies ordinary user (403) and anonymous request (401) | PASS | B03, R05 |
| Admin login opens dedicated dashboard, admin navigation and visible badge | PASS | B02, R12, R14 |
| Admin overview — system-wide user and record counts; financial totals | PASS | B10, R06 |
| Admin users — search | PASS | B11 |
| Admin users — view and edit | PASS | B11, R07 |
| Admin users — promote and demote | PASS | B12, R10 |
| Admin users — block and unblock; blocked login rejected | PASS | B12, R10 |
| Admin content — list across owners, identify and filter owner | PASS | B13, R06 |
| Admin content — view, edit, delete transactions | PASS | B14-transactions, R08 |
| Admin content — view, edit, delete budgets | PASS | B14-budgets, R08 |
| Admin content — view, edit, delete goals | PASS | B14-goals, R08 |
| Admin content — view, edit, delete categories | PASS | B14-categories, R08 |
| Activity log — actor, action, target, time | PASS | B15, R11 |
| Confirm sensitive changes; cancel role change and deletion without applying | PASS | B09, B12, B14 |
| Admin cannot block or demote self in UI or through API | PASS | B11, R07 |
| Server-side authorization and cross-owner access rejected, not just hidden buttons | PASS | R03, R05, R07, R10 |
| Existing UI style/custom components and personal workspace retained | PASS | Private browser captures, B16, B17; mobile menu smoke check |
| No schema change or production data mutation from this work | PASS | Source diff, isolated test DBs |
| Preservation of existing production records after a future deployment | CAN'T VERIFY | No deployment or live-data test authorized |
| Two-account end-to-end demo in test database | PASS | B01–B17, R01–R14 |

In the HTTP fixture, scope enforcement returns 404 for attempts to read, edit or delete another owner's personal resources. Own reports show $15.00, the admin's personal reports show $90.00, and the aggregate is $105.00. The browser fixture independently checks personal expenses of $15.00 and counts of two users, two transactions, two budgets, 22 categories (including seeded defaults), and two goals.

The audit intentionally includes successful admin account/record detail views and mutations, with actor and referenced IDs. It does not log every read of an aggregate or list, and older session-audit events remain in the database. Existing category deletion behavior is preserved: transactions retain their amount/direction but lose their category reference, and dependent budgets are deleted. The UI warns about that effect before deletion.

## Reproducible test output and screenshots

- [Raw Node test output](evidence/roles/node.tap)
- [Browser test output](evidence/roles/browser.txt)
- [Vite production build output](evidence/roles/build.txt) (passes; bundle-size warning)
- [HTTP role integration tests](../backend/tests/roles.test.js)
- [Routing unit tests](../frontend/tests/routes.test.js)
- [Browser verification script](../scripts/verify_roles.py)

The browser runner produces real captures in `docs/evidence/roles/`: user overview and transactions, admin overview, users, content, activity, and mobile menu. These generated JPEGs are intentionally excluded from Git. The captured evidence is delivered privately to the project owner. The raw text results and reproducible browser test are checked in.

To rerun the Node and browser checks from the repository root (Node 22+, Python and Chromium needed):

```sh
npm ci
npm run install:all
node --test --test-reporter=tap backend/tests/*.test.js frontend/tests/*.test.js
npm run build --prefix frontend
python -m pip install playwright
python -m playwright install chromium
python scripts/verify_roles.py
```

Optional environment variables `NODE_BIN` and `CHROMIUM_PATH` specify custom executables. The browser script generates fresh credentials, chooses a free port, creates a temporary database, seeds the demo administrator via environment variables, registers the demo user through the app, exercises real HTTP and browser interactions, takes screenshots, and removes the temporary database. It never prints credentials or bearer tokens. The Node integration suite uses in-memory SQLite independently.

## Manual testing: local

1. Clone the project, then switch to `feature/distinct-user-admin-modes`. Install dependencies using the first two commands above.
2. Copy `backend/.env.example` to `backend/.env`. In this ignored file, set a new random JWT secret of at least 32 characters, `DATABASE_PATH=./role-demo.db` (a fresh disposable DB), `ADMIN_EMAIL=demo-admin@example.test` and `ADMIN_PASSWORD` to a strong unique password you choose privately (12+ characters, at most 72 UTF-8 bytes). Never put a populated .env or your passwords on GitHub. Do not point this test at an existing database.
3. From the repository root run `npm run dev`. Open http://localhost:5173/#/register. Register **Demo User** with email `demo-user@example.test` and a different private password.
4. Sign out; go to http://localhost:5173/#/login and sign in with the demo user. The User dashboard opens.
5. Click **Categories → Add category**, select expense, enter a test name, and save. Click the new category name → Edit record → Save changes. Then **Transactions → New transaction**, fill a title, date, amount and category, save; click the record name and edit. **Budgets → Set a budget**, select category and amount, save; click the budget and edit. **Savings goals → New goal**, fill name, target and saved amount, save; click the goal and edit. Click Reports to see your own records; click Settings to see/edit your own profile. Delete each record using its delete control and confirmation (delete category last), then create one of each again for the admin test. There must be no Admin menu.
6. With the user still logged in, type http://localhost:5173/#/admin/users or http://localhost:5173/admin/activity in the address bar: the app redirects to the user's overview. The automated tests also send the actual user bearer token to every admin endpoint and assert HTTP 403. Do not paste a real token into feedback or screenshots.
7. In a separate browser profile or private window, open http://localhost:5173/#/login and sign in using the demo administrator you configured. The Admin dashboard opens, with **Admin** visible at the top and admin-only menu on the left. Click Overview to see system-wide totals.
8. Click **Users**, search for Demo User or their email, click View, then Edit account (or Edit directly from the row). Change the name and save. To test role changes: edit the role to Admin, save, cancel the confirmation and verify it stays User. Repeat and accept. Sign the demo user in again to see their admin workspace. Back in the original admin account, return the demo user's role to User and confirm. Click Block and confirm; the demo user cannot log in. Click Unblock and confirm; login works again. Try editing your own admin row: Role is disabled and Block is disabled; server tests additionally reject forged requests with 400.
9. Click **Content → Transactions / Budgets / Categories / Savings goals**. The list includes an Owner column. Filter by Demo User (or search by owner), click View, Edit record, Save changes and confirm. Delete via Delete, cancel once, then confirm. Repeat for each type; delete categories last to avoid cascading budget deletion. Create an admin-owned sample in **Personal workspace** if you want to compare two owners, then use **Admin workspace** to return.
10. Click **Activity log** and review the account and content entries. Each records the action, admin actor, timestamp and affected target. The user account must never see this page.

## How an account becomes administrator on Railway

This branch has not been deployed. The exact UI above applies only after a separately approved deployment.

- A public registration always creates a user. An existing admin can edit a registered account and select Admin, then save/confirm. A promoted user must sign in again. The preexisting main version has shared admin navigation, not the new standalone dashboard.
- If there is no working administrator, the existing server supports first-time admin bootstrap: in Railway open the existing project → MONETA web service → Variables, use protected `ADMIN_EMAIL` (a previously unused address) and `ADMIN_PASSWORD` (a privately chosen secure password). On an approved service restart/deploy, startup creates that account if the email does not exist. This is not an existing-account password reset or promotion. If an admin already exists, do not create an unnecessary new one. To preserve live data, retain the existing volume, database path and JWT secret; do not modify production variables or restart without authorization. Prefer testing in a separate environment. The authorization and tests here do not cover live production identities, persistence, or Railway deployment.
