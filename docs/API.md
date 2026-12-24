# Moneta REST API contract (V7)
Base path: /api. JSON body and response. All money inputs are numeric decimal USD (e.g. 12.50), stored and returned in integer cents. Dates YYYY-MM-DD and months YYYY-MM.

## HTTP conventions
Success: `{"code":0,"message":"ok","data":{...}}` (or array). Errors: `{"code":40000,"message":"Invalid input","data":null}`. The numeric error code is HTTP status multiplied by 100. Successful DELETE returns HTTP 204 without a body. Use 200 GET/PUT/PATCH, 201 POST creation, 400 bad input, 401 missing/expired credentials, 403 denied role, 404 nonexistent or another user's record (avoids revealing its existence), 409 conflict, 429 rate limit, 500 unexpected error.

Send `Authorization: Bearer <JWT>` for all protected endpoints; no password or hash is returned. Logout and password changes revoke applicable database-backed sessions. Role is verified from current database state, never trusted solely from JWT claims.

## Contract table
| Method | Path | Auth | Parameters/body | Success data/status |
|---|---|---|---|---|
| GET | /health | public | — | {ok}, 200 |
| POST | /auth/register | public | name,email,password,remember? | user,token; 201 |
| POST | /auth/login | public | email,password,remember? | user,token; 200 |
| GET | /auth/google/config | public | — | clientId,nonce if configured; 200 |
| POST | /auth/google | public | credential,nonce | verified user,token; 200 |
| GET | /auth/me | user/admin | — | user; 200 |
| PATCH | /auth/me | user/admin | name | user; 200 |
| PATCH | /auth/password | user/admin | currentPassword,newPassword | ok; 200 |
| POST | /auth/logout | user/admin | — | ok; 200 |
| GET | /categories | user/admin | search?,page?,pageSize? | category array or page |
| GET | /categories/:id | user/admin | id | category |
| POST | /categories | user/admin | name,kind | category; 201 |
| PUT | /categories/:id | user/admin | name,kind | category |
| DELETE | /categories/:id | user/admin | id | 204 |
| GET | /transactions | user/admin | month?,kind?,search?,page?,pageSize? | transaction array or page |
| GET | /transactions/:id | user/admin | id | transaction |
| POST | /transactions | user/admin | title,amount,kind,category_id?,date,note? | transaction; 201 |
| PUT | /transactions/:id | user/admin | title,amount,kind,category_id?,date,note? | transaction |
| DELETE | /transactions/:id | user/admin | id | 204 |
| GET | /budgets | user/admin | month?,search?,page?,pageSize? | budget array or page |
| GET | /budgets/:id | user/admin | id | budget,spent_cents |
| POST | /budgets | user/admin | category_id,amount,month | budget; 201 |
| PUT | /budgets/:id | user/admin | category_id,amount,month | budget |
| DELETE | /budgets/:id | user/admin | id | 204 |
| GET | /goals | user/admin | search?,page?,pageSize? | goal array or page |
| GET | /goals/:id | user/admin | id | goal |
| POST | /goals | user/admin | name,target,saved,target_date? | goal; 201 |
| PUT | /goals/:id | user/admin | name,target,saved,target_date? | goal |
| DELETE | /goals/:id | user/admin | id | 204 |
| GET | /summary | user/admin | month? | balance_cents,income_cents,expense_cents,by_category,month |
| GET | /history | user/admin | month | six monthly income/expense totals |
| GET | /admin/users | admin | — | user list (no hashes) |
| GET | /admin/users/:id | admin | id | account details (no hashes) |
| GET | /admin/activity | admin | page?,pageSize? | admin audit events, actor and UTC timestamp |
| GET | /admin/records/:type | admin | type=categories/transactions/budgets/goals; owner?,search?,page?,pageSize? | records including owner_name, owner_email, user_id |
| GET | /admin/stats | admin | — | users, active and system financial totals |
| GET | /admin/users/:userId/totals | admin | positive userId | selected owner financial totals, 404 if absent |
| PATCH | /admin/users/:id | admin | name?,email?,role?,active? | updated account |
| GET | /admin/users/:userId/categories | admin | search?,page?,pageSize? | selected owner's categories |
| GET | /admin/users/:userId/transactions | admin | month?,kind?,search?,page?,pageSize? | selected owner's transactions |
| GET | /admin/users/:userId/budgets | admin | month?,search?,page?,pageSize? | selected owner's budgets and spent totals |
| GET | /admin/users/:userId/goals | admin | search?,page?,pageSize? | selected owner's goals |
| GET | /admin/users/:userId/:type/:recordId | admin | type=categories/transactions/budgets/goals | selected owner's single record |
| PUT | /admin/users/:userId/:type/:recordId | admin | original entity's full update schema | corrected record; owner preserved |
| DELETE | /admin/users/:userId/:type/:recordId | admin | type and positive owner/record IDs | 204; 404 on owner mismatch |


The original personal/account contract has 34 REST endpoints. The administrator extension provides account and record reads, owner-filtered global lists, record updates and deletions, and an activity log. Every entity supports personal CRUD. Only admins can manage other accounts or records. Cross-user POST is intentionally unavailable. A non-admin gets 403 and an out-of-scope record returns 404. Account role, block status and email changes for other accounts revoke affected sessions. The server rejects self-blocking and self-demotion. Admin edits and deletes are logged atomically with the mutation. Deleting a category retains its transactions (uncategorized) and removes its budgets, consistent with the original SQLite foreign keys. The UI explicitly warns about this consequence.

### Optional pagination
On four module lists, specifying page or pageSize returns:
```json
{"code":0,"message":"ok","data":{"items":[],"page":1,"pageSize":10,"total":0,"totalPages":0}}
```
page >= 1 and pageSize 1–100. Without page parameters, lists return arrays for full exports. Transactions are sorted newest first, with kind/month/search filters. Search also supported for categories, budgets and goals.

### Example
`POST /api/transactions`
```json
{"title":"Coffee","amount":4.5,"kind":"expense","category_id":3,"date":"2026-12-23","note":"Cafe"}
```
201:
```json
{"code":0,"message":"ok","data":{"id":11,"user_id":1,"category_id":3,"title":"Coffee","amount_cents":450,"kind":"expense","date":"2026-12-23","note":"Cafe","created_at":"2026-12-23 09:00:00","category":"Food & drinks"}}
```
IDs and timestamps are illustrative. Categories must belong to the signed-in account and match the transaction type. Budgets must reference an expense category. Positive amounts with <=2 decimal places are accepted. Category type cannot change if linked records exist. Google identity is only enabled with an authorized Google OAuth client; no bypass or dummy success.
Financial totals span all months, including blocked accounts for system totals. Counts are transactions, budgets and goals. USD cents fields are income_cents, expense_cents, budget_cents (sum of limits), target_cents and saved_cents. Missing records contribute zero. Savings and budgets do not change ledger income or expenses.

Goal target_date accepts an ISO calendar day (YYYY-MM-DD). Omit it on update to retain the old value, or send null to clear. The same rule applies to administrator edits.
