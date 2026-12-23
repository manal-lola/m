import { financialTotals } from "../repositories/totals.js";
import { safe, id } from "../middleware/http.js";
import { recordSchemas } from "../schemas.js";
import { validMonth } from "../validation.js";
import { paginate } from "../services/records.js";
import { transactionSelect, budgetSelect } from "../repositories/selects.js";
import { z } from "zod";
export function adminRoutes(app, { db, auth, records, admin }) {
  app.get("/api/admin/stats", auth, admin, (_req, res) =>
    res.json({
      users: db.prepare("SELECT COUNT(*) n FROM users").get().n,
      active: db.prepare("SELECT COUNT(*) n FROM users WHERE active=1").get().n,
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
      const result = db
        .prepare(
          "UPDATE users SET active=COALESCE(?,active),role=COALESCE(?,role),name=COALESCE(?,name),email=COALESCE(?,email) WHERE id=?",
        )
        .run(
          d.active === undefined ? null : Number(d.active),
          d.role ?? null,
          d.name ?? null,
          d.email ?? null,
          target,
        );
      if (!result.changes)
        return res.status(404).json({ error: "User not found" });
      if (d.active === false || (target !== req.user.id && (d.email || d.role)))
        db.prepare("DELETE FROM auth_sessions WHERE user_id=?").run(target);
      db.prepare("INSERT INTO sessions_audit(user_id,action) VALUES (?,?)").run(
        req.user.id,
        "admin_update:" + target,
      );
      res.json(
        db
          .prepare("SELECT id,name,email,role,active FROM users WHERE id=?")
          .get(target),
      );
    }),
  );
  // Explicit administrator read/update access for one selected owner's financial records.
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
        return row
          ? res.json(row)
          : res.status(404).json({ error: "Record not found" });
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
        const row = records.update(
          type,
          owner,
          recordId,
          schema.parse(req.body),
        );
        db.prepare(
          "INSERT INTO sessions_audit(user_id,action) VALUES (?,?)",
        ).run(
          req.user.id,
          "admin_record_update:" + type + ":" + owner + ":" + recordId,
        );
        return res.json(row);
      }),
    );
  }
}
