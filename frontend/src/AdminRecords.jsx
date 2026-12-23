import { FinancialTotals } from "./components/FinancialTotals.jsx";
import { useEffect, useState } from "react";
import { request } from "./api";
import { usePreferences } from "./Preferences.jsx";

const types = ["transactions", "budgets", "goals", "categories"];
const money = (cents) => Number(cents / 100).toFixed(2);
function fields(type, row) {
  if (type === "transactions")
    return {
      title: row.title,
      amount: money(row.amount_cents),
      kind: row.kind,
      date: row.date,
      category_id: row.category_id ?? "",
      note: row.note ?? "",
    };
  if (type === "budgets")
    return {
      category_id: row.category_id ?? "",
      amount: money(row.amount_cents),
      month: row.month,
    };
  if (type === "goals")
    return {
      name: row.name,
      target: money(row.target_cents),
      target_date: row.target_date || "",
      saved: money(row.saved_cents),
    };
  return { name: row.name, kind: row.kind };
}
export default function AdminRecords({
  owner,
  onClose,
  onSaved,
  type,
  setType,
}) {
  const { tr } = usePreferences();
  const [totals, setTotals] = useState(null);
  const [rows, setRows] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});
  const [saving, setSaving] = useState(false);
  const base = "/admin/users/" + owner.id;
  const [revision, setRevision] = useState(0);
  const load = () => setRevision((current) => current + 1);
  useEffect(() => {
    let active = true;
    setRows([]);
    setError("");
    setEditing(null);
    setLoading(true);
    const itemsRequest = request(base + "/" + type);
    Promise.all([
      itemsRequest,
      request(base + "/totals"),
      type === "categories" ? itemsRequest : request(base + "/categories"),
    ])
      .then(([items, stats, cats]) => {
        if (active) {
          setTotals(stats);
          setRows(Array.isArray(items) ? items : items.items);
          setCategories(Array.isArray(cats) ? cats : cats.items);
        }
      })
      .catch((e) => {
        if (active) {
          setRows([]);
          setError(e.message);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [base, type, revision]);
  function begin(row) {
    setEditing(row);
    setForm(fields(type, row));
    setError("");
  }
  async function save(e) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const body = { ...form };
      if (type === "transactions") {
        body.amount = Number(body.amount);
        body.category_id = body.category_id ? Number(body.category_id) : null;
      }
      if (type === "budgets") {
        body.amount = Number(body.amount);
        body.category_id = Number(body.category_id);
      }
      if (type === "goals") {
        body.target_date = body.target_date || null;
        body.target = Number(body.target);
        body.saved = Number(body.saved);
      }
      await request(base + "/" + type + "/" + editing.id, {
        method: "PUT",
        body,
      });
      setEditing(null);
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }
  const set = (key, value) =>
    setForm((current) => ({ ...current, [key]: value }));
  const applicable = categories.filter((c) =>
    type === "budgets" ? c.kind === "expense" : c.kind === form.kind,
  );
  return (
    <section
      className="dash-card"
      aria-label="Selected account financial records"
      style={{ marginTop: 20 }}
    >
      <div
        className="row-actions"
        style={{
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
        }}
      >
        <div>
          <h3 style={{ marginBottom: 4 }}>
            {tr("Financial records")}: {owner.name}
          </h3>
          <small>{owner.email}</small>
        </div>
        <button type="button" className="table-action" onClick={onClose}>
          {tr("Close")}
        </button>
      </div>
      {!loading && !error && <FinancialTotals selected totals={totals} />}
      <div
        className="row-actions"
        style={{ margin: "16px 0", flexWrap: "wrap" }}
        role="group"
        aria-label="Record type"
      >
        {types.map((t) => (
          <button
            type="button"
            key={t}
            className={t === type ? "btn btn-dark" : "table-action"}
            aria-pressed={t === type}
            disabled={saving}
            onClick={() => setType(t)}
          >
            {tr(t[0].toUpperCase() + t.slice(1))}
          </button>
        ))}
      </div>
      {error && (
        <div role="alert">
          <p>{error}</p>
          <button type="button" className="table-action" onClick={load}>
            {tr("Retry")}
          </button>
        </div>
      )}
      {loading ? (
        <p role="status">{tr("Loading your financial data…")}</p>
      ) : !error && rows.length === 0 ? (
        <p>{tr("No records found.")}</p>
      ) : (
        !error && (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{tr("Record")}</th>
                  <th>{tr("Details")}</th>
                  <th>{tr("Amount")}</th>
                  <th>{tr("Action")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      {row.title ??
                        row.name ??
                        row.category ??
                        "Record " + row.id}
                    </td>
                    <td>{row.date ?? row.month ?? row.kind ?? "—"}</td>
                    <td>
                      {type === "transactions"
                        ? money(row.amount_cents)
                        : type === "budgets"
                          ? money(row.amount_cents)
                          : type === "goals"
                            ? money(row.saved_cents) +
                              " / " +
                              money(row.target_cents)
                            : "—"}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="table-action"
                        onClick={() => begin(row)}
                      >
                        {tr("Edit")}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}
      {editing && (
        <form
          onSubmit={save}
          className="settings-card"
          style={{ marginTop: 20 }}
        >
          <h3>
            {tr("Edit")} #{editing.id}
          </h3>
          {(type === "categories" || type === "goals") && (
            <label>
              {tr("Name")}
              <input
                required
                maxLength={type === "goals" ? 100 : 40}
                minLength={type === "goals" ? 1 : 2}
                value={form.name}
                onChange={(e) => set("name", e.target.value)}
              />
            </label>
          )}
          {type === "transactions" && (
            <label>
              {tr("Title")}
              <input
                required
                maxLength={100}
                value={form.title}
                onChange={(e) => set("title", e.target.value)}
              />
            </label>
          )}
          {(type === "transactions" || type === "categories") && (
            <label>
              {tr("Type")}
              <select
                value={form.kind}
                onChange={(e) => set("kind", e.target.value)}
              >
                <option value="income">{tr("Income")}</option>
                <option value="expense">{tr("Expense")}</option>
              </select>
            </label>
          )}
          {(type === "transactions" || type === "budgets") && (
            <label>
              {tr("Category")}
              <select
                required={type === "budgets"}
                value={form.category_id}
                onChange={(e) => set("category_id", e.target.value)}
              >
                <option value="">{tr("Uncategorized")}</option>
                {applicable.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {(type === "transactions" || type === "budgets") && (
            <label>
              {tr("Amount")}
              <input
                required
                type="number"
                step="0.01"
                min="0.01"
                value={form.amount}
                onChange={(e) => set("amount", e.target.value)}
              />
            </label>
          )}
          {type === "transactions" && (
            <>
              <label>
                {tr("Date")}
                <input
                  type="date"
                  required
                  value={form.date}
                  onChange={(e) => set("date", e.target.value)}
                />
              </label>
              <label>
                {tr("Note")}
                <textarea
                  maxLength={500}
                  value={form.note}
                  onChange={(e) => set("note", e.target.value)}
                />
              </label>
            </>
          )}
          {type === "budgets" && (
            <label>
              {tr("Month")}
              <input
                type="month"
                required
                value={form.month}
                onChange={(e) => set("month", e.target.value)}
              />
            </label>
          )}
          {type === "goals" && (
            <>
              <label>
                {tr("Target date")}
                <input
                  type="date"
                  value={form.target_date}
                  onChange={(e) => set("target_date", e.target.value)}
                />
              </label>
              <label>
                {tr("Target amount")}
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={form.target}
                  onChange={(e) => set("target", e.target.value)}
                />
              </label>
              <label>
                {tr("Saved amount")}
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={form.saved}
                  onChange={(e) => set("saved", e.target.value)}
                />
              </label>
            </>
          )}
          <div className="modal-actions">
            <button
              type="button"
              className="btn btn-cancel"
              onClick={() => setEditing(null)}
            >
              {tr("Cancel")}
            </button>
            <button className="btn btn-dark" type="submit" disabled={saving}>
              {saving ? tr("Saving…") : tr("Save")}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
