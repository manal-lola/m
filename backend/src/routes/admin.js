import { financialTotals } from "../repositories/totals.js";
import { safe, id } from "../middleware/http.js";
import { recordSchemas } from "../schemas.js";
import { validMonth } from "../validation.js";
import { paginate } from "../services/records.js";
import { transactionSelect, budgetSelect } from "../repositories/selects.js";
import { z } from "zod";
// Static SQL sources only. The type is checked before selecting a query.
const recordLists = {
  categories: "SELECT * FROM categories ORDER BY kind,name,id",
  transactions: transactionSelect + " ORDER BY t.date DESC,t.id DESC",
  budgets: budgetSelect + " ORDER BY b.month DESC,b.id DESC",
  goals: "SELECT * FROM savings_goals ORDER BY id DESC",
};

export function adminRoutes(app, { db, auth, records, admin }) {
  const audit = (actor, action) =>
    db
      .prepare("INSERT INTO sessions_audit(user_id,action) VALUES (?,?)")
      .run(actor, action);
  const userDetail = (id) =>
    db
      .prepare(
        "SELECT id,name,email,role,active,created_at FROM users WHERE id=?",
      )
      .get(id);

  app.get("/api/admin/stats", auth, admin, (_req, res) =>
    res.json({
      users: db.prepare("SELECT COUNT(*) n FROM users").get().n,
      active: db.prepare("SELECT COUNT(*) n FROM users WHERE active=1").get().n,
      categories: db.prepare("SELECT COUNT(*) n FROM categories").get().n,
      ...financialTotals(db),
    }),
  );
  app.get("/api/admin/users", auth, admin, (_req, res) =>
    res.json(
      db
        .prepare(
          "SELECT id,name,email,role,active,created_at FROM users ORDER BY id DESC",
        )
        .all(),
    ),
  );
  app.get(
    "/api/admin/users/:id",
    auth,
    admin,
    safe((req, res) => {
      const account = userDetail(id(req));
      if (!account) return res.status(404).json({ error: "User not found" });
      audit(req.user.id, "admin_user_view:" + account.id);
      return res.json(account);
    }),
  );
  app.get(
    "/api/admin/activity",
    auth,
    admin,
    safe((req, res) => {
      const rows = db
        .prepare(
          `SELECT a.id,a.user_id AS actor_id,u.name AS actor_name,
      a.action,a.created_at FROM sessions_audit a JOIN users u ON a.user_id=u.id
      WHERE substr(a.action,1,6)='admin_' ORDER BY a.id DESC`,
        )
        .all();
      return res.json(paginate(rows, req.query));
    }),
  );
  app.get(
    "/api/admin/records/:type",
    auth,
    admin,
    safe((req, res) => {
      const type = req.params.type;
      if (!Object.hasOwn(recordLists, type))
        return res.status(404).json({ error: "Record type not found" });
      const owner =
        req.query.owner === undefined ? null : Number(req.query.owner);
      if (
        owner !== null &&
        (!Number.isSafeInteger(owner) ||
          owner < 1 ||
          Array.isArray(req.query.owner))
      ) {
        return res.status(400).json({ error: "Invalid owner" });
      }
      const search = String(req.query.search ?? "")
        .trim()
        .toLowerCase();
      const rows = db
        .prepare(
          `SELECT r.*,u.name AS owner_name,u.email AS owner_email
      FROM (${recordLists[type]}) r JOIN users u ON r.user_id=u.id
      ORDER BY r.id DESC`,
        )
        .all()
        .filter((r) => owner === null || r.user_id === owner)
        .filter(
          (r) =>
            !search ||
            [
              r.title,
              r.name,
              r.category,
              r.owner_name,
              r.owner_email,
              r.note,
            ].some((v) =>
              String(v ?? "")
                .toLowerCase()
                .includes(search),
            ),
        );
      return res.json(paginate(rows, req.query));
    }),
  );
  app.patch(
    "/api/admin/users/:id",
    auth,
    admin,
    safe((req, res) => {
      const d = z
        .object({
          active: z.boolean().optional(),
          role: z.enum(["user", "admin"]).optional(),
          name: z.string().trim().min(2).max(50).optional(),
          email: z
            .string()
            .email()
            .max(100)
            .transform((s) => s.toLowerCase())
            .optional(),
        })
        .refine((x) => Object.keys(x).length > 0)
        .parse(req.body);
      const target = id(req);
      if (target === req.user.id && (d.active === false || d.role === "user"))
        return res
          .status(400)
          .json({ error: "Cannot remove your own admin access" });
      const before = userDetail(target);
      if (!before) return res.status(404).json({ error: "User not found" });
      const updated = db.transaction(() => {
        db.prepare(
          "UPDATE users SET active=COALESCE(?,active),role=COALESCE(?,role),name=COALESCE(?,name),email=COALESCE(?,email) WHERE id=?",
        ).run(
          d.active === undefined ? null : Number(d.active),
          d.role ?? null,
          d.name ?? null,
          d.email ?? null,
          target,
        );
        const after = userDetail(target);
        if (
          before.active !== after.active ||
          before.role !== after.role ||
          (target !== req.user.id && before.email !== after.email)
        ) {
          db.prepare("DELETE FROM auth_sessions WHERE user_id=?").run(target);
        }
        const changes = [];
        if (before.role !== after.role) changes.push("role=" + after.role);
        if (before.active !== after.active)
          changes.push(after.active ? "unblocked" : "blocked");
        if (before.name !== after.name) changes.push("name");
        if (before.email !== after.email) changes.push("email");
        if (changes.length)
          audit(
            req.user.id,
            "admin_user_update:" + target + ":" + changes.join(","),
          );
        return after;
      })();
      return res.json(updated);
    }),
  );
  // Explicit administrator read/update/delete access for one selected owner's financial records.
  // Every route checks the current actor's administrator role before accessing data.
  const adminOwner = (req) => {
    const n = Number(req.params.userId);
    if (!Number.isSafeInteger(n) || n < 1) throw new Error("Invalid ID");
    return db.prepare("SELECT id FROM users WHERE id=?").get(n)?.id ?? null;
  };
  app.get(
    "/api/admin/users/:userId/totals",
    auth,
    admin,
    safe((req, res) => {
      const owner = adminOwner(req);
      if (owner === null)
        return res.status(404).json({ error: "User not found" });
      res.json(financialTotals(db, owner));
    }),
  );
  const adminRecordId = (req) => {
    const n = Number(req.params.recordId);
    if (!Number.isSafeInteger(n) || n < 1) throw new Error("Invalid ID");
    return n;
  };
  for (const [type, schema] of Object.entries(recordSchemas)) {
    const root = "/api/admin/users/:userId/" + type;
    const listSql = {
      categories: "SELECT * FROM categories WHERE user_id=? ORDER BY kind,name",
      transactions:
        transactionSelect + " WHERE t.user_id=? ORDER BY t.date DESC,t.id DESC",
      budgets: budgetSelect + " WHERE b.user_id=? ORDER BY b.month DESC,c.name",
      goals: "SELECT * FROM savings_goals WHERE user_id=? ORDER BY id DESC",
    }[type];
    app.get(
      root,
      auth,
      admin,
      safe((req, res) => {
        const owner = adminOwner(req);
        if (owner === null)
          return res.status(404).json({ error: "User not found" });
        // Resolve each detail via the owner's scoped service, including derived budget usage.
        let rows = db.prepare(listSql).all(owner);
        const search = String(req.query.search ?? "").toLowerCase();
        if (search)
          rows = rows.filter((row) =>
            String(row.name ?? row.title ?? row.category ?? "")
              .toLowerCase()
              .includes(search),
          );
        if (type === "transactions") {
          if (req.query.month !== undefined) {
            if (!validMonth(req.query.month))
              return res.status(400).json({ error: "Invalid month" });
            rows = rows.filter(
              (row) => row.date.slice(0, 7) === req.query.month,
            );
          }
          if (req.query.kind !== undefined) {
            if (!["income", "expense"].includes(req.query.kind))
              return res.status(400).json({ error: "Invalid kind" });
            rows = rows.filter((row) => row.kind === req.query.kind);
          }
        }
        if (type === "budgets" && req.query.month !== undefined) {
          if (!validMonth(req.query.month))
            return res.status(400).json({ error: "Invalid month" });
          rows = rows.filter((row) => row.month === req.query.month);
        }
        return res.json(paginate(rows, req.query));
      }),
    );
    app.get(
      root + "/:recordId",
      auth,
      admin,
      safe((req, res) => {
        const owner = adminOwner(req);
        if (owner === null)
          return res.status(404).json({ error: "User not found" });
        const row = records.detail(type, owner, adminRecordId(req));
        if (!row) return res.status(404).json({ error: "Record not found" });
        audit(
          req.user.id,
          "admin_record_view:" + type + ":" + owner + ":" + row.id,
        );
        return res.json(row);
      }),
    );
    app.put(
      root + "/:recordId",
      auth,
      admin,
      safe((req, res) => {
        const owner = adminOwner(req);
        if (owner === null)
          return res.status(404).json({ error: "User not found" });
        const recordId = adminRecordId(req);
        // Do not leak which other owner possesses an out-of-scope record.
        if (!records.detail(type, owner, recordId))
          return res.status(404).json({ error: "Record not found" });
        const row = db.transaction(() => {
          const changed = records.update(
            type,
            owner,
            recordId,
            schema.parse(req.body),
          );
          audit(
            req.user.id,
            "admin_record_update:" + type + ":" + owner + ":" + recordId,
          );
          return changed;
        })();
        return res.json(row);
      }),
    );
    app.delete(
      root + "/:recordId",
      auth,
      admin,
      safe((req, res) => {
        const owner = adminOwner(req);
        if (owner === null)
          return res.status(404).json({ error: "User not found" });
        const recordId = adminRecordId(req);
        const removed = db.transaction(() => {
          if (!records.delete(type, owner, recordId)) return false;
          audit(
            req.user.id,
            "admin_record_delete:" + type + ":" + owner + ":" + recordId,
          );
          return true;
        })();
        return removed
          ? res.status(204).end()
          : res.status(404).json({ error: "Record not found" });
      }),
    );
  }
}
