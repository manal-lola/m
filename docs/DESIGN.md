# D-2 Design report — Moneta (T-06)
## 1. Scope and technology
A personal finance tracker that allows registered users to record expenses/income, categorize records, manage budget limits, track savings, review reports and edit account settings. Administrators additionally manage user access, roles and account information. They do not receive passwords or unrestricted access to private financial records.

| Tier | Stack | Responsibility |
|---|---|---|
| Presentation | React 18, Vite, Lucide, Recharts, Fetch | Components, guarded hash routing, forms, charts and feedback |
| Business | Node.js, Express, Zod, JWT, bcrypt | Controllers, middleware, validation, record services and access rules |
| Data | SQLite on persistent Railway volume, Drizzle ORM, prepared SQL | Entity mapping, FK integrity, CRUD, aggregate reporting |

**UI decision (Gap 13).** Keep the existing React controls, custom CSS, Lucide icons and Recharts. The project owner approved retaining these components because the UI library is a recommendation. This preserves the illustrated theme, RTL layout and existing interaction patterns without a second styling system.

SQLite is the existing deployed relational database; the course's example stack uses MySQL/PostgreSQL. SQLite is retained to avoid a destructive migration. Core record commands and individual reads use Drizzle ORM; aggregate and list queries use parameterized SQL.

```mermaid
flowchart TD
  Browser["React / Vite browser"]
  Controller["Express REST controllers + JWT / role middleware"]
  Service["Business record service: validation, ownership, cents"]
  Repository["Drizzle record repository / prepared report queries"]
  Database[("Persistent SQLite database")]
  Browser -->|HTTPS JSON / Bearer JWT| Controller
  Controller --> Service
  Service --> Repository
  Repository --> Database
```

## 2. Database design
Conceptual entities: User, Category, Transaction, Budget, SavingsGoal, AuditEvent, AuthSession, GoogleIdentity and OAuthNonce. Each entity represents a single concern. The logical ER diagram shows primary keys, foreign keys and cardinality.

```mermaid
erDiagram
  USERS ||--o{ CATEGORIES : owns
  USERS ||--o{ TRANSACTIONS : records
  USERS ||--o{ BUDGETS : owns
  USERS ||--o{ SAVINGS_GOALS : sets
  USERS ||--o{ SESSIONS_AUDIT : generates
  USERS ||--o{ AUTH_SESSIONS : authorizes
  USERS ||--o| GOOGLE_IDENTITIES : links
  CATEGORIES o|--o{ TRANSACTIONS : classifies
  CATEGORIES ||--o{ BUDGETS : limits
  USERS {
    int id PK
    text name
    text email UK
    text password_hash
    text role
    int active
    text created_at
  }
  CATEGORIES {
    int id PK
    int user_id FK
    text name
    text kind
  }
  TRANSACTIONS {
    int id PK
    int user_id FK
    int category_id FK
    text title
    int amount_cents
    text kind
    text date
    text note
    text created_at
  }
  BUDGETS {
    int id PK
    int user_id FK
    int category_id FK
    int amount_cents
    text month
  }
  SAVINGS_GOALS {
    int id PK
    int user_id FK
    text name
    int target_cents
    int saved_cents
    text created_at
  }
  SESSIONS_AUDIT {
    int id PK
    int user_id FK
    text action
    text created_at
  }
  AUTH_SESSIONS {
    text id PK
    int user_id FK
    int expires_at
  }
  GOOGLE_IDENTITIES {
    text google_sub PK
    int user_id FK
  }
  OAUTH_NONCES {
    text nonce PK
    int expires_at
  }
```

### Physical schema and normalization
The authoritative DDL is [database/schema.sql](../database/schema.sql). Eight tables participate in the related model; the ninth, oauth_nonces, is short-lived replay protection. Primary keys identify rows, foreign keys enforce parent links, and unique constraints prevent duplicate email, per-user category/type and per-category/month budget. Values are atomic (1NF); single-column primary keys avoid partial dependencies (2NF). Category labels and user names are not duplicated in business records; calculated balance/spending totals are not stored (3NF design objective). Ownership is deliberately repeated on categorized records for tenant scoping and to support uncategorized transactions; the service checks owner and type before writes. This is a documented controlled redundancy, not a claim of strict 3NF in every relation.

| Table | Physical rules and indexes |
|---|---|
| users | integer PK; unique case-insensitive email; bcrypt hash; user/admin role; active default 1 |
| categories | integer PK; non-null user FK; unique (user_id,name,kind); kind income/expense |
| transactions | integer PK; user FK; optional category FK; positive integer cents; date ISO YYYY-MM-DD; indexes user/date and category |
| budgets | integer PK; user and category FK; positive cents; month YYYY-MM; unique user/category/month; indexes user/month and category |
| savings_goals | integer PK; user FK indexed; target positive; saved nonnegative; timestamps |
| sessions_audit | integer PK; user FK indexed; action and timestamp |
| auth_sessions | UUID text PK; user FK indexed; expiry Unix seconds |
| google_identities | Google subject text PK; unique user FK |
| oauth_nonces | unique random nonce PK and expiry Unix seconds |

User deletion cascades dependent data; deleting a category clears transaction category references and removes dependent budgets. All money is integer cents; API form input is expressed in decimal dollars. Foreign keys enabled each connection; WAL and Railway volume preserve existing data. The schema is idempotent; V7 adds indexes without dropping any data.

### Why transactions retain their direction (Gap 12)

A transaction records the direction of cash flow. A category restricts which direction can be assigned to that label. For categorized rows, category_id determines the allowed kind, although it does not identify a unique transaction. Keeping both fields introduces a transitive dependency in that subset. Strict 3NF across the entire physical schema remains unproven.

The category foreign key is optional and uses ON DELETE SET NULL. An uncategorized payment must still reduce the balance, even after its label disappears. Deriving direction solely from categories would lose that information. We retain the existing fields and avoid rewriting any ledger data.

The record service checks the category owner and kind on transaction writes and blocks direction changes for used categories with HTTP 409. Both member and administrator updates use this service. Direct SQL writes bypass that application rule. F24 checks that deleting a label preserves the expense and monthly totals. A future strict decomposition could move optional category assignments into a linking table, with an explicit consistency check and a verified migration.

## 3. REST design
See [API.md](API.md). JSON envelope is consistently `{code,message,data}`, with HTTP status codes and 204 for successful DELETE. JWT credentials are sent in Authorization; protected access checks live user role, active flag and revocable session record.

## 4. UI design and page flow
```mermaid
flowchart LR
 Home --> Register
 Home --> Login
 Register --> Overview
 Login --> Overview
 Overview --> Transactions
 Transactions --> Detail
 Detail --> Form
 Form --> Success
 Success --> Transactions
 Transactions --> Form
 Overview --> Budgets
 Overview --> Goals
 Overview --> Categories
 Overview --> Reports
 Overview --> Settings
 Overview -->|admin only| Admin
 Admin --> AccountEdit
```

### Five-plus screen wireframes
```
WELCOME                     LOGIN / REGISTER
+----------------------+    +----------------------+
| Moneta    links  CTA |    | Moneta    Back home  |
| Large serif heading  |    |  Form                |
| Description    image |    |  Name (register)     |
| Get started   How to |    |  Email / password    |
| Features / FAQ       |    |  Submit / switch     |
+----------------------+    +----------------------+

TRANSACTION LIST             RECORD DETAIL
+----------------------+    +----------------------+
| Nav  Month   + New   |    | Transaction details X|
| Search | Type | Sort |    | Title                |
| Name | Date | Amount |    | Type / amount / date |
| ...    Edit Delete   |    | Category / note      |
| Prev  Page  Next     |    | Close           Edit |
+----------------------+    +----------------------+

CREATE / EDIT FORM           CONFIRMATION / SUCCESS
+----------------------+    +----------------------+
| New transaction   X  |    | Saved successfully   |
| Title / type         |    | Updated list         |
| Amount / category    |    | Fresh totals         |
| Date / note          |    | Continue / new record|
| Cancel       Save    |    | Error if save fails  |
+----------------------+    +----------------------+

DASHBOARD                    ADMIN PANEL
+----------------------+    +----------------------+
| Navigation | Month   |    | Users / Active / Tx |
| Balance | In | Out   |    | Name | Email | Role |
| Cash flow | Pie      |    | Status  Edit Block  |
| Recent | Budgets     |    | Restore account      |
+----------------------+    +----------------------+
```
Additional implemented screens: monthly budgets, saving goals, categories, reports, settings, and account edit. Consistent components, loading and empty states; forms validate client-side and server-side. Account and record details are access-controlled. Destructive record removal requires confirmation.

## 5. Design acceptance
- 3-tier architecture and ER diagram documented.
- 9 total SQL tables, 8 related; primary keys, foreign keys, uniqueness and query indexes.
- REST contract with more than 12 endpoints, consistent responses and method/status mapping.
- 8 wireframes plus navigation flow.
- Source and design reports committed to GitHub. Partner participation and timeline must be evidenced by genuine commits, not manufactured.
