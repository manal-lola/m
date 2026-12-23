# Moneta · Software requirements specification

**T-06 | Personal finance and budget tracker | Acceptance baseline**

## 1. Problem and scope

A person who records purchases separately from a monthly budget must reconcile the two by hand. An edited date can change two months of spending, and a missing category can make an expense disappear from a report. Moneta keeps a personal ledger and calculates spending from its entries. The intended outcome is that the same records explain the transaction list, budget usage, charts and export.

The product records manually entered USD amounts. It does not move money, connect to bank accounts, convert currency or provide financial advice. Saving toward a goal is a manually maintained figure. It does not automatically debit the ledger. The welcome preview contains illustrative figures only.

### Acceptance goals

1. A new member can create an account, record an expense and trace it to a budget and a monthly report.
2. A member can correct an entry and recover from a failed load without mistaking an outage for a zero balance.
3. An administrator can inspect, correct and remove records under an explicitly identified account. Ordinary access remains scoped to the signed-in owner.

This document defines the target. [Test evidence](TEST_REPORT.md) distinguishes verified behavior from untested requirements. The starting revision was `bb23265`. Its admin tools covered accounts and counts. FR-15, the additional totals in FR-14 and FR-16 are requested changes relative to that revision. FR-04 depends on external configuration.

## 2. Roles and permissions

| Operation | Visitor | Active member | Active administrator |
|---|---|---|---|
| Public pages, appearance, language | Yes | Yes | Yes |
| Register or sign in | Yes | After logout | After logout |
| Profile, password and logout | No | Own | Own |
| Create, list, inspect, edit and delete ledger records | No | Own | Own through personal routes |
| View reports and export CSV | No | Own | Own |
| View account list and counts, edit accounts, change access | No | No | Yes, subject to FR-13 |
| Inspect, edit and delete another owner's four record types | No | No | Explicit admin routes only |
| View administration activity log | No | No | Yes |
| Read passwords or password hashes through the API | No | No | No |

A blocked account cannot use protected routes. Google is an external identity provider. An operator sets deployment configuration outside the web UI and has no implicit application role.

## 3. Functional requirements

Each row specifies a stimulus and an observable acceptance criterion. A protected operation assumes a current authenticated session unless the criterion tests access denial.

| ID | Required behavior and acceptance check |
|---|---|
| FR-01 | Opening the public URL shows the welcome page. Features, how it works and FAQs navigate to the corresponding sections. Get started opens registration and Log in opens sign-in. |
| FR-02 | Register a unique valid email, trimmed name of 2–50 characters and valid password. Return 201, a member session and ten starter categories. Reusing the email with different case returns 409. |
| FR-03 | A correct password for an active account starts a session. Members land on the personal overview and administrators land on the Admin overview. Member requests for admin pages return to the personal overview and admin APIs return 403. Incorrect credentials return 401. Logout revokes that session and its next protected request returns 401. |
| FR-04 | With a configured Google client, accept only a verified identity for that client with verified email and a matching unexpired single-use nonce. A first sign-in creates a member, a returning subject resolves the same account and an unlinked existing email returns 409. Without a client, disable the button and return 503 on a Google login attempt. |
| FR-05 | Save a valid display name and read it back after reload. Reject an invalid name. Require the current password and a different new password for a password change. Keep the calling session and revoke other sessions. |
| FR-06 | Members can list, inspect, create, replace and delete their categories. Duplicate owner/name/kind returns 409. Reject a kind change with 409 while a transaction or budget refers to the category. |
| FR-07 | Members can list, inspect, create, replace and delete transactions. Allow an uncategorized entry. Reject an unknown, foreign or wrong-kind category with 400. Removing a category clears the link and preserves the amount and kind. |
| FR-08 | Filter transactions by month, kind and text in title, category or note. Order newest date first, then highest ID. A page size of 2 over 3 matches gives two items then one. |
| FR-09 | Members can list, inspect, create, replace and delete budgets. Permit one limit per owner, expense category and month. Sum only matching expenses. Moving a purchase to another month must adjust both months. Deleting the category removes its budgets. |
| FR-10 | Members can list, inspect, create, replace and delete savings goals. Accept zero saved and a positive target. Editing saved progress leaves income and expense totals unchanged. |
| FR-11 | Show monthly income, expenses, expense groups including uncategorized entries, and six consecutive months ending in the selected month. Fill empty months with zero after a successful read. With prior net $40, income $100 and expenses $25, monthly cash flow is $75 and closing balance is $115. |
| FR-12 | Export CSV with date, type, title, category, amount and note. Transactions exports all filtered matches across pages. Reports exports the selected month. Quote fields, double embedded quotes and format amounts to two places. |
| FR-13 | Administrators can list accounts, update name, email or role, block and restore access. Reject self-blocking and self-demotion with 400. Blocking revokes existing sessions. Restoring access requires a fresh login. |
| FR-14 | The admin screen shows the counts of all accounts, active and blocked accounts, transactions, budgets, categories and savings goals. Adding one budget or goal increases its respective count by one after refresh. |
| FR-15 | List, filter, inspect, edit and delete categories, transactions, budgets and goals across accounts. Show each owner. Apply the same validation as owner edits, preserve ownership and confirm sensitive operations in the UI. A member receives 403 and a record outside the selected owner returns 404. Cross-account creation is excluded. Account and record administration actions are recorded with actor, action, target and timestamp. |
| FR-16 | When dashboard loading fails, display an error and Retry in place of financial values. Retrying after service recovery restores the requested data. A successful empty response still shows the normal empty state. |
| FR-17 | Switching English, Arabic or Simplified Chinese changes navigation labels. Arabic switches to right-to-left layout. Dark mode changes the welcome landscape and background. Reload retains language and theme on that browser. |
| FR-18 | Allow a member to hide the overview balance on the device. Toggling visibility restores the same underlying value and does not change the report. |

## 4. Non-functional requirements

| ID | Constraint | How to verify |
|---|---|---|
| NFR-01 | Every protected request requires a valid signed token, unexpired database session and active user. The current database role governs access. | Reject missing or revoked sessions with 401 and a member on admin routes with 403. An out-of-scope personal record returns 404. |
| NFR-02 | Store password hashes using bcrypt cost 12. Registration requires at least 8 characters and password changes at least 12. Both cap input at 72 UTF-8 bytes. Refuse startup with a signing secret shorter than 32 characters. | Inspect an isolated account row, check public responses omit hashes and run boundary tests with multibyte characters. |
| NFR-03 | Store USD as integer cents. Positive inputs range from 0.01 to 100,000,000 dollars with up to two decimal places. Calendar dates must exist. | Verify 12.34 becomes 1234. Reject 0.001 and 2026-02-29. Accept 2024-02-29. |
| NFR-04 | Protected session lifetime is 12 hours by default or 30 days for remembered password sessions. Google nonces expire after 600 seconds. | Compare issued and expiry times in an isolated database and verify expired sessions are denied. |
| NFR-05 | Limit JSON bodies to 64 KiB and the shared authentication limiter to 40 requests per client IP per 15 minutes per process. | In isolation, check 413 for an oversized body and 429 for request 41 during one window. |
| NFR-06 | Reopening a file database with foreign keys enabled must preserve valid rows. | Write a fixture, close, reopen, read it and run SQLite foreign_key_check. Expect no violations. |
| NFR-07 | At 320, 768 and 1440 CSS pixels the landing page must fit without horizontal document scrolling. | Check document width against viewport and open navigation in each language. |
| NFR-08 | Each JSON response carries code, message and data. Successful deletes return an empty 204. Optional pagination accepts positive integer pages and sizes 1–100. | Check the envelope on success and failure, then request sizes 0, 1, 100 and 101. |

## 5. Glossary

- **Owner** means the account referenced by a record's user_id. **Actor** means the account making the request. These can differ in FR-15.
- **Kind** identifies income or expense. The amount itself is positive.
- **Budget usage** is the sum of matching expense cents, independent of goal progress.
- **Cash flow** is income minus expenses in one month. **Closing balance** includes all months through that month.
- **JWT** is a signed session token. Its unique identifier references a revocable session.
- **Nonce** is a single-use value associating a Google response with a specific login attempt.
- **CRUD** means create, read, update and delete. **CSV** is a comma-separated text export.

## 6. Data dictionary

The [SQLite schema](../database/schema.sql) defines physical keys. INTEGER is a whole number and TEXT is a string. Fields are required unless marked nullable. In the table below, an integer ID is an auto-increment primary key. Each owner is an integer foreign key to users.id with cascading deletion. Each created_at is a TEXT timestamp defaulting to SQLite CURRENT_TIMESTAMP. All cents fields are INTEGER.

| Table | Fields and meaning | Integrity or lifecycle |
|---|---|---|
| users | id, name TEXT, email TEXT, password_hash TEXT, role TEXT, active INTEGER, created_at | Case-insensitive unique email up to 100 characters in account forms. Role defaults to user, alternative admin. Active 1, blocked 0. |
| categories | id, user_id owner, name TEXT (2–40), kind TEXT | Unique per owner, name and kind. Income or expense. |
| transactions | id, user_id owner, category_id INTEGER nullable FK, title TEXT (1–100), amount_cents, kind TEXT, date TEXT (YYYY-MM-DD), note TEXT (0–500), created_at | Positive amount. Category deletion sets FK to null. Note defaults to empty text. |
| budgets | id, user_id owner, category_id INTEGER FK, amount_cents, month TEXT (YYYY-MM) | Positive limit. Category deletion cascades. Unique owner/category/month. |
| savings_goals | id, user_id owner, name TEXT (1–100), target_cents, saved_cents, target_date TEXT nullable, created_at | Positive target. Nonnegative saved amount defaults to zero. Exposed as goals. |
| sessions_audit | id, user_id actor, action TEXT, created_at | Event label for an account action. Actor FK cascades on account deletion. |
| auth_sessions | id TEXT primary key (JWT identifier), user_id owner, expires_at INTEGER | Unix seconds. Revocation removes the row. |
| google_identities | google_sub TEXT primary key, user_id owner | Unique user_id links one provider subject to one account. |
| oauth_nonces | nonce TEXT primary key, expires_at INTEGER | Unix seconds. Consumed on use. No account FK before authentication. |

Derived fields such as spent_cents, balance_cents and category totals are calculated on read. They are excluded from stored account data. Device preferences live in browser storage. See [use cases](USE_CASES.md), [API](API.md) and [design](DESIGN.md) for the associated interactions.
