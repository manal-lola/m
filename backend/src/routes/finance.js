import { safe, id } from "../middleware/http.js";
import { recordSchemas } from "../schemas.js";
import { validMonth } from "../validation.js";
import { paginate } from "../services/records.js";
import { transactionSelect, budgetSelect } from "../repositories/selects.js";
export function financeRoutes(app, { db, auth, records }) {
  app.get(
    "/api/categories",
    auth,
    safe((req, res) =>
      res.json(
        paginate(
          db
            .prepare(
              "SELECT * FROM categories WHERE user_id=? ORDER BY kind,name",
            )
            .all(req.user.id)
            .filter(
              (c) =>
                !req.query.search ||
                c.name
                  .toLowerCase()
                  .includes(String(req.query.search).toLowerCase()),
            ),
          req.query,
        ),
      ),
    ),
  );
  app.get(
    "/api/transactions",
    auth,
    safe((req, res) => {
      let query = transactionSelect + " WHERE t.user_id=?";
      const args = [req.user.id];
      if (req.query.kind) {
        if (!["income", "expense"].includes(req.query.kind))
          return res.status(400).json({ error: "Invalid kind" });
        query += " AND t.kind=?";
        args.push(req.query.kind);
      }
      if (req.query.month !== undefined) {
        if (!validMonth(req.query.month))
          return res.status(400).json({ error: "Invalid month" });
        query += " AND substr(t.date,1,7)=?";
        args.push(req.query.month);
      }
      if (req.query.search) {
        query += " AND (t.title LIKE ? OR t.note LIKE ? OR c.name LIKE ?)";
        const s = "%" + String(req.query.search).slice(0, 80) + "%";
        args.push(s, s, s);
      }
      res.json(
        paginate(
          db.prepare(query + " ORDER BY t.date DESC,t.id DESC").all(...args),
          req.query,
        ),
      );
    }),
  );
  app.get(
    "/api/budgets",
    auth,
    safe((req, res) => {
      let query = budgetSelect + " WHERE b.user_id=?",
        params = [req.user.id];
      if (req.query.month !== undefined) {
        if (!validMonth(req.query.month))
          return res.status(400).json({ error: "Invalid month" });
        query += " AND b.month=?";
        params.push(req.query.month);
      }
      res.json(
        paginate(
          db
            .prepare(query + " ORDER BY b.month DESC,c.name")
            .all(...params)
            .filter(
              (b) =>
                !req.query.search ||
                b.category
                  .toLowerCase()
                  .includes(String(req.query.search).toLowerCase()),
            ),
          req.query,
        ),
      );
    }),
  );
  app.get(
    "/api/summary",
    auth,
    safe((req, res) => {
      if (req.query.month !== undefined && !validMonth(req.query.month))
        return res.status(400).json({ error: "Invalid month" });
      const month = req.query.month || new Date().toISOString().slice(0, 7);
      const totals = db
        .prepare(
          `SELECT kind,COALESCE(SUM(amount_cents),0) total FROM transactions WHERE user_id=? AND substr(date,1,7)=? GROUP BY kind`,
        )
        .all(req.user.id, month);
      const byCategory = db
        .prepare(
          `SELECT COALESCE(c.name,'Uncategorized') category,SUM(t.amount_cents) total FROM transactions t LEFT JOIN categories c ON t.category_id=c.id WHERE t.user_id=? AND t.kind='expense' AND substr(t.date,1,7)=? GROUP BY COALESCE(c.name,'Uncategorized') ORDER BY total DESC`,
        )
        .all(req.user.id, month);
      const balance = db
        .prepare(
          "SELECT COALESCE(SUM(CASE WHEN kind='income' THEN amount_cents ELSE -amount_cents END),0) total FROM transactions WHERE user_id=? AND substr(date,1,7)<=?",
        )
        .get(req.user.id, month).total;
      res.json({
        month,
        balance_cents: balance,
        income_cents: totals.find((t) => t.kind === "income")?.total || 0,
        expense_cents: totals.find((t) => t.kind === "expense")?.total || 0,
        by_category: byCategory,
      });
    }),
  );
  app.get(
    "/api/history",
    auth,
    safe((req, res) => {
      const month = req.query.month;
      if (!validMonth(month))
        return res.status(400).json({ error: "Invalid month" });
      const rows = [];
      for (let i = 5; i >= 0; i--) {
        const d = new Date(month + "-01T00:00:00Z");
        d.setUTCMonth(d.getUTCMonth() - i);
        const m = d.toISOString().slice(0, 7);
        const totals = db
          .prepare(
            "SELECT kind,SUM(amount_cents) total FROM transactions WHERE user_id=? AND substr(date,1,7)=? GROUP BY kind",
          )
          .all(req.user.id, m);
        rows.push({
          month: m,
          income_cents: totals.find((t) => t.kind === "income")?.total || 0,
          expense_cents: totals.find((t) => t.kind === "expense")?.total || 0,
        });
      }
      res.json(rows);
    }),
  );
  app.get(
    "/api/goals",
    auth,
    safe((req, res) =>
      res.json(
        paginate(
          db
            .prepare(
              "SELECT * FROM savings_goals WHERE user_id=? ORDER BY id DESC",
            )
            .all(req.user.id)
            .filter(
              (g) =>
                !req.query.search ||
                g.name
                  .toLowerCase()
                  .includes(String(req.query.search).toLowerCase()),
            ),
          req.query,
        ),
      ),
    ),
  );
  // Shared REST controllers: validate input, delegate business operations, handle status.
  for (const [type, schema] of Object.entries(recordSchemas)) {
    const path = "/api/" + type,
      item = path + "/:id";
    app.get(
      item,
      auth,
      safe((req, res) => {
        const row = records.detail(type, req.user.id, id(req));
        return row
          ? res.json(row)
          : res.status(404).json({ error: "Record not found" });
      }),
    );
    app.post(
      path,
      auth,
      safe((req, res) =>
        res
          .status(201)
          .json(records.create(type, req.user.id, schema.parse(req.body))),
      ),
    );
    app.put(
      item,
      auth,
      safe((req, res) => {
        const row = records.update(
          type,
          req.user.id,
          id(req),
          schema.parse(req.body),
        );
        return row
          ? res.json(row)
          : res.status(404).json({ error: "Record not found" });
      }),
    );
    app.delete(
      item,
      auth,
      safe((req, res) =>
        records.delete(type, req.user.id, id(req))
          ? res.status(204).end()
          : res.status(404).json({ error: "Record not found" }),
      ),
    );
  }
}
