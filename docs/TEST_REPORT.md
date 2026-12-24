# Moneta test report

**Evidence status:** This report preserves historical baseline results for traceability. The authoritative latest feature-branch results are in [Role Verification](ROLE_VERIFICATION.md), [raw Node TAP output](evidence/roles/node.tap), and [browser checkpoints](evidence/roles/browser.txt). Do not add historical suite counts together or present them as one run.

## Plan and scope

Run the original suites before refactoring and repeat them after changes. Use real HTTP against Express on loopback with a fresh in-memory SQLite database and fictional accounts. Run validation separately from client request/session checks, which use simulated network responses. Keep production data out of fixtures. Release criteria are no failed or skipped checks, a successful Vite build, and explicit review of changed permissions and error states.

Baseline code **bb23265**, Node **22.24.0**, Linux, 23 December 2026. Run from the repository root after installing dependencies.

```sh
node --test --test-reporter=spec backend/tests/*.test.js frontend/tests/*.test.js
```

[Original console output](evidence/baseline.txt) records **34 passed, 0 failed, 0 skipped**. These comprise 21 HTTP cases, 7 validation unit tests and 6 client request/session tests. The environment emitted a proxy-agent warning. The HTTP fixture shares state in file order. Run the full file to reproduce it.

## Functional results

Rows follow [integration.test.js](../backend/tests/integration.test.js) in execution order. Actual values below are assertions confirmed by that run. The cases test HTTP behavior, not visual appearance.

| Case | Exercise | Expected | Actual | Result |
|---|---|---|---|---|
| F01 | Read health | Reachable service | 200 | Pass |
| F02 | Register invalid, valid, duplicate | Reject invalid and duplicate, create member | 400, 201 with user role, 409 | Pass |
| F03 | Wrong then correct password | Refuse then authenticate | 401 then 200 | Pass |
| F04 | Profile read and rename | Require login and persist name | Anonymous 401, read back Alex Updated | Pass |
| F05 | List starter categories and create expense category | At least ten and successful creation | At least ten, 201 | Pass |
| F06 | Rename category | Updated name in list | 200 and Travel present | Pass |
| F07 | Record $4.50 coffee on 20 November | Preserve date and cents | 201, 450, 2026-11-20 | Pass |
| F08 | Impossible date, negative amount, sub-cent amount | Refuse each | Three 400 responses | Pass |
| F09 | Search by month, kind and title | One November match, none in December, reject month 13 | 1, 0, 400 | Pass |
| F10 | Move purchase to December and set $5 | Move between lists | November 0, December 1 | Pass |
| F11 | Create $100 limit then raise to $120 | Show $5 spent and new limit | 500 spent, 12000 limit in cents | Pass |
| F12 | Query December summary and history | Expense $5, balance −$5, six months | 500, −500, six rows with last expense 500 | Pass |
| F13 | Add and update Holiday goal | Persist $200 saved | 20000 cents and one goal | Pass |
| F14 | Second member accesses records and admin | Hide records, deny admin | Empty list, both deletes 404, both admin reads 403 | Pass |
| F15 | Admin edits, blocks and restores a member | Revoke existing session, reject blocked login | Three users, revoked request 401, blocked login 401, restore 200 | Pass |
| F16 | Google client absent | Disable sign-in | Empty client ID and 503 | Pass |
| F17 | Delete four fixture records | Empty responses, no transactions, goals or budgets | Four 204 responses and three empty lists | Pass |
| F18 | Change name with extra role and email fields | Persist trimmed name only | Settings Verified, role and email unchanged | Pass |
| F19 | Change password then log out | Old and logged-out sessions invalid | Both 401, new password login 200 | Pass |
| F20 | Admin performs personal CRUD on four types | Creation, detail, update, delete, absent read | Each returned 201, 200, 200, 204, 404 | Pass |
| F21 | Read foreign category via personal route and paginate | Hide foreign row, reject page zero, filter correctly | 404, two page items, 400, one filtered match | Pass |

## Unit output and interpretation

[Raw output with timings](evidence/baseline.txt) includes the following validation tests. These lines omit elapsed time only.

```text
✔ money rounds a decimal to cents
✔ money accepts two decimal places
✔ money rejects sub-cent, zero and negative values
✔ date accepts leap day only in leap years
✔ date rejects impossible days
✔ month validates calendar range
✔ password enforces bcrypt byte limit
```

The rounding helper and input acceptance are distinct. The helper converts to cents, while the input validator rejects 0.001 before conversion. The six frontend checks cover token forwarding, stale responses, expiry, public login failures, network errors and JSON decoding.

## Defect register

Severity reflects impact on the demo and user, independent of suite status. These were identified by inspecting the baseline UI and route definitions. A green baseline does not test these missing paths.

| ID | Severity | Evidence and reproduction | Status at baseline |
|---|---|---|---|
| B01 | High | FR-15. Admin accounts screen has no record editor. Personal URLs correctly reject a foreign ID in F21. | Fixed locally, F22 and UI06 |
| B02 | High | FR-16. A rejected dashboard refresh clears busy state without a dedicated recovery view. Empty defaults may appear as real data. | Fixed locally, UI10 |
| B03 | Medium | FR-14. Compare the five fields in admin stats with the three visible cards. Budgets and goals are omitted. | Fixed locally, F23 and UI11 |
| C01 | Configuration | FR-04. F16 deliberately unsets the Google client. | Live provider login unverified |

No pass is claimed here for real Google consent, production user data, load tolerance or exhaustive browser compatibility. F20 is historical evidence for an administrator's own records only. The later feature-branch evidence below separately verifies administrator actions on another owner's records.

## Development branch verification: administrator scoped records

After this historical baseline, the `moneta-delivery` branch added owner-selected administrator list/detail/PUT routes for categories, transactions, budgets and savings goals, a React admin editor, and an additional HTTP integration case. The new test checks member 403 responses, anonymous 401 responses, ownership-preserving updates, wrong-owner 404 responses, unsupported create/delete, pagination, filters, and an admin correction audit entry.

On b97e091 with Node 22.24, npm test passed 29 backend tests and node --test frontend/tests/*.test.js passed 6. The Vite production build passed with a large chunk warning. These are local results.

| ID | Preconditions and steps | Expected | Observed |
|---|---|---|---|
| F22 / FR-15 | Run backend integration suite with in-memory SQLite and separate users. Exercise the scoped endpoints as described above. | Authorized edits persist and rejected operations leave other owners unchanged. | Pass, all assertions succeeded. |
| UI06 | Local production build, disposable SQLite admin with seeded categories. Log in, open Admin panel, Financial records, Categories, rename a category, save and reload, reopen the list. | New name remains visible. | Pass in Chromium on the admin's own account. Cross-user scope is tested via HTTP. |
Gap 7 regression check: all six frontend session tests, the Vite build and UI06 passed after splitting App.jsx.
Gap 8 regression check: all 29 backend cases passed after moving routes and middleware. No schema migration was needed.
Gap 9 regression check: six frontend tests, Vite build and UI06 passed after consolidating editor loading and removing unused bindings.

**UI10 / FR-16 — Pass.** With the isolated admin signed in, abort the next summary request in Chromium and reload. Expect an error with no financial cards. Restore networking and click Retry. The error appeared, zero stat cards rendered during failure and Manage accounts returned after retry. UI06, six frontend tests and the Vite build also passed.

**F23 / FR-14 — Pass.** Start with an empty owner. Verify zero totals and role checks, then create two transactions, two budgets and two goals across two months. Expected and observed system increments and owner amounts in cents were 2755 income, 425 expense, 3102 limits, 12000 target and 1025 saved. All three counts rose by two. Backend suite passed 30/30.

**UI11 — Pass.** With one local fixture account, compare system and selected account panels against the database. Both showed $625 income, $21.25 expense, $125.25 budget, $500 target and $100.75 saved. Searching for an unknown account showed the empty state and searching a partial email restored the account. UI06, UI10, six frontend tests and production build passed.

**F24 / Gap 12 — Pass.** In isolated SQLite, create an expense label. A mismatched transaction returned 400 and changing the used label to income returned 409. After deleting the label, the transaction retained 935 expense cents and a null category. The monthly summary returned 935 expense cents and zero income as expected. Backend tests passed 31/31.

**UI14 — Pass.** Start the local build with fixture data and open login. After signing in as a test administrator, visit all seven screens linked in DESIGN.md. Each rendered the expected page. In Settings select Arabic and reload, then select Chinese. The document retained RTL after refresh and switched to zh-Hans. At 390 × 844 the Chinese settings document width matched the viewport. Other devices remain unverified.

**CI16 — Pass locally.** Install from all three locks with npm ci, using --omit=dev in the backend, then run the combined Node test command and Vite build from README. Node 22.24 passed 31 backend and 6 frontend tests with no skips. The build succeeded with a bundle over 500 kB. UI06, UI10, UI11 and UI14 passed again. Container image execution is CAN'T VERIFY because this runtime lacks Docker.

**UI17 — Pass after correction.** Sign in locally, edit the Settings display name and select Dark. Both persisted after reload. Simulate a 401 on the next profile read. The login form originally appeared with the stale settings URL. After replacing the history entry, both the login form and #/login appeared. Six frontend tests, the build, UI06, UI10 and UI11 passed.

**F25, DB01, UI18 — Pass.** Against isolated SQLite, a nonexistent leap day returned 400. A valid deadline survived an update with that field omitted and cleared on explicit null. A fixture with the legacy schema reopened twice with unchanged ID, owner, name and amounts and an unset date. On a local Chromium goal detail screen, edit the deadline to 2028-02-29, save and reload. The same date appeared. The final combined suite passed 39/39 (33 backend and 6 frontend), the Vite build succeeded and UI06, UI10 and UI11 passed again.

**DB01 release check — Pass.** The migration test also opened the pre-migration SQLite snapshot read-only, confirmed the original 125 saved cents and legacy columns, and found exactly one snapshot after two startups. Combined tests passed 39/39.


## Current feature-branch verification — `feature/distinct-user-admin-modes`

**Revision:** `8e80e21` (feature branch based on main `cfe16c0`). This is a separate, later verification run; it supersedes the older local-development counts above for the USER/ADMIN workspace change. All tests use disposable/in-memory SQLite and generated demo credentials. They do not use production records.

### Current automated Node results

The checked-in [raw TAP output](evidence/roles/node.tap) ends with:

```text
# tests 54
# pass 54
# fail 0
# cancelled 0
# skipped 0
# todo 0
```

The 54 count includes nested subtests; do not describe it as 54 separate top-level test files or 54 browser cases. It includes the role workspace suite (R01–R11), money/date/month/password validation, API integration and frontend route/session checks. The seven validation unit cases remain individually identified above (money conversion/precision, invalid money, leap-year acceptance, impossible dates, month range and bcrypt byte limit).

### Current browser acceptance results

The checked-in [browser output](evidence/roles/browser.txt) records 20 successful checkpoints and ends with `BROWSER SUITE PASSED`. These cover normal and administrator login, dashboard separation, personal CRUD for all four modules, reports/settings, direct admin-route redirect, admin API 403, system totals, user management, role/block changes, owner-filtered content management, confirmed deletion, audit log and mobile admin navigation. The exact checkpoint names and outcomes are in that file; the detailed acceptance mapping is in [ROLE_VERIFICATION.md](ROLE_VERIFICATION.md).

### Current bug/defect status

| ID | Original issue | Current feature-branch status | Evidence |
|---|---|---|---|
| B01 | No administrator cross-owner record editor (FR-15) | Fixed and verified in isolated tests | R06, R08, B13, B14; `backend/tests/roles.test.js` |
| B02 | Dashboard failure could resemble zero-valued data (FR-16) | Fixed in earlier local regression; feature-branch code retains error/retry handling | UI10 in historical local report; fresh branch browser evidence does not claim a new outage-injection run |
| B03 | Admin overview omitted budget and goal counts (FR-14) | Fixed and verified in isolated tests | R06, B10, `/api/admin/stats` |
| C01 | Real Google OAuth consent depends on external configuration | Open / configuration-dependent | F16 verifies safe behavior when no client is configured; real provider consent is not verified |
| C02 | JavaScript production bundle exceeds 500 kB warning threshold | Open, non-blocking build warning | [Build output](evidence/roles/build.txt) |

**Interpretation:** The report contains more than 15 explicit functional PASS cases (F01–F21), seven named validation unit checks, a defect table, and current feature-branch automated/browser evidence. A PASS applies only to the named environment and evidence. Real Google consent, production persistence after a future deployment, load tolerance and exhaustive browser compatibility remain unverified.
