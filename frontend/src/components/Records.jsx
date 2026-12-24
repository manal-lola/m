import { usePreferences } from "../Preferences.jsx";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  ArrowDownLeft,
  Check,
  Trash2,
  X,
  Pencil,
} from "lucide-react";
import { request } from "../api";
import { MonthPicker, Empty } from "../components/Common.jsx";
import { fmt, today } from "../utils/format.js";
import { CategoryIcon } from "./CategoryIcon.jsx";
export function TransactionTable({
  rows,
  edit,
  remove,
  view,
  compact = false,
}) {
  const { tr, lang } = usePreferences();
  return (
    <div className="table-scroll">
      <table className="data-table">
        <thead>
          <tr>
            <th>{tr("Transaction")}</th>
            <th>{tr("Category")}</th>
            <th>{tr("Date")}</th>
            <th>{tr("Amount")}</th>
            <th aria-label={tr("Actions")}></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((t) => (
            <tr key={t.id}>
              <td>
                <div className="transaction-name">
                  <span className={"transaction-icon " + t.kind}>
                    {t.kind === "income" ? (
                      <ArrowDownLeft size={18} />
                    ) : (
                      <ArrowUpRight size={18} />
                    )}
                  </span>
                  <button className="record-link" onClick={() => view(t)}>
                    {t.title}
                  </button>
                </div>
              </td>
              <td><span className="category-label"><CategoryIcon name={t.category} />{t.category || tr("Uncategorized")}</span></td>
              <td>
                {new Date(t.date + "T12:00:00").toLocaleDateString(lang, {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </td>
              <td
                className={
                  t.kind === "income" ? "amount-income" : "amount-expense"
                }
              >
                {t.kind === "income" ? "+" : "−"}
                {fmt(t.amount_cents)}
              </td>
              <td>
                <div className="row-actions">
                  <button
                    aria-label={tr("Edit") + " " + t.title}
                    onClick={() => edit(t)}
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    aria-label={tr("Delete") + " " + t.title}
                    onClick={() => remove(t.id)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && (
        <Empty
          text={tr("Nothing here yet. Add a transaction to get started.")}
        />
      )}
    </div>
  );
}
export function RecordDetail({ detail, busy, close, edit }) {
  const { tr } = usePreferences();
  const { type, item, owner } = detail;
  useEffect(() => {
    const key = (e) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const labels = {
    transactions: tr("Transaction"),
    budgets: tr("Budget"),
    goals: tr("Savings goal"),
    categories: tr("Category"),
  };
  const entries = item
    ? type === "transactions"
      ? [
          [tr("Type"), item.kind === "income" ? tr("Income") : tr("Expense")],
          [tr("Category"), item.category || tr("Uncategorized")],
          [tr("Amount"), fmt(item.amount_cents)],
          [tr("Date"), item.date],
          [tr("Note"), item.note || tr("No note")],
        ]
      : type === "budgets"
        ? [
            [tr("Month"), item.month],
            [tr("Limit"), fmt(item.amount_cents)],
            [tr("Spent"), fmt(item.spent_cents)],
            [tr("Remaining"), fmt(item.amount_cents - item.spent_cents)],
          ]
        : type === "goals"
          ? [
              [tr("Target"), fmt(item.target_cents)],
              [tr("Target date"), item.target_date || "—"],
              [tr("Saved"), fmt(item.saved_cents)],
              [
                tr("Remaining"),
                fmt(Math.max(0, item.target_cents - item.saved_cents)),
              ],
            ]
          : [
              [
                tr("Type"),
                item.kind === "income" ? tr("Income") : tr("Expense"),
              ],
            ]
    : [];
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <section
        className="modal record-detail"
        role="dialog"
        aria-modal="true"
        aria-labelledby="detail-title"
      >
        <div className="detail-head">
          <span>
            {labels[type]} {tr("details")}
          </span>
          <button
            className="icon-btn"
            aria-label={tr("Close detail")}
            onClick={close}
          >
            <X size={18} />
          </button>
        </div>
        {busy ? (
          <p role="status">{tr("Loading record…")}</p>
        ) : (
          item && (
            <>
              <h2 id="detail-title">
                {item.title || item.name || item.category}
              </h2>
              <dl>
                {owner && (
                  <div>
                    <dt>{tr("Owner")}</dt>
                    <dd>{owner}</dd>
                  </div>
                )}
                {entries.map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{label === tr("Category") && item.category ? <span className="category-label"><CategoryIcon name={item.category} />{value}</span> : value}</dd>
                  </div>
                ))}
              </dl>
              <div className="modal-actions">
                <button className="btn btn-cancel" onClick={close}>
                  {tr("Close")}
                </button>
                <button className="btn btn-dark" onClick={edit}>
                  <Pencil size={16} /> {tr("Edit record")}
                </button>
              </div>
            </>
          )
        )}
      </section>
    </div>
  );
}
export function RecordModal({
  modal,
  month,
  categories,
  close,
  saved,
  tell,
  basePath = "",
  confirmSave = false,
}) {
  const { tr } = usePreferences();
  const { type, item } = modal;
  const isTx = type === "transactions",
    isBudget = type === "budgets",
    isCat = type === "categories",
    isGoal = type === "goals";
  const [deadline, setDeadline] = useState(item?.target_date || "");
  const [goalSaved, setGoalSaved] = useState(
    String((item?.saved_cents || 0) / 100),
  );
  const [title, setTitle] = useState(item?.title || item?.name || ""),
    [kind, setKind] = useState(item?.kind || "expense"),
    [amount, setAmount] = useState(
      item?.amount_cents || item?.target_cents
        ? String((item.amount_cents || item.target_cents) / 100)
        : "",
    ),
    [category, setCategory] = useState(String(item?.category_id || "")),
    [date, setDate] = useState(
      item?.date || (today().startsWith(month) ? today() : month + "-01"),
    ),
    [budgetMonth, setBudgetMonth] = useState(item?.month || month),
    [note, setNote] = useState(item?.note || ""),
    [busy, setBusy] = useState(false);
  const available = categories.filter(
    (c) => c.kind === (isBudget ? "expense" : kind),
  );
  async function save(e) {
    e.preventDefault();
    if (
      busy ||
      (confirmSave &&
        !window.confirm(tr("Save changes to this account’s financial record?")))
    )
      return;
    setBusy(true);
    try {
      const body = isGoal
        ? {
            name: title,
            target: Number(amount),
            saved: Number(goalSaved),
            target_date: deadline || null,
          }
        : isCat
          ? { name: title, kind }
          : isBudget
            ? {
                category_id: Number(category),
                amount: Number(amount),
                month: budgetMonth,
              }
            : {
                title,
                kind,
                amount: Number(amount),
                category_id: category ? Number(category) : null,
                date,
                note,
              };
      const result = await request(
        basePath + "/" + type + (item ? "/" + item.id : ""),
        {
          method: item ? "PUT" : "POST",
          body,
        },
      );
      saved(result);
    } catch (e) {
      tell(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="modal" role="dialog" aria-modal="true">
        <div className="modal-head">
          <div>
            <span className="eyebrow">
              {modal.owner || tr("YOUR MONEY SPACE")}
            </span>
            <h2>
              {item ? tr("Edit") : tr("Add")}{" "}
              {isTx
                ? tr("Transaction")
                : isBudget
                  ? tr("Budget")
                  : isGoal
                    ? tr("Savings goal")
                    : tr("Category")}
            </h2>
          </div>
          <button className="modal-close" onClick={close}>
            <X size={20} />
          </button>
        </div>
        <form onSubmit={save}>
          {!isBudget && (
            <label>
              {isCat
                ? tr("Category name")
                : isGoal
                  ? tr("Goal name")
                  : tr("What was it for?")}
              <input
                required
                maxLength={isCat ? 40 : 100}
                minLength={isCat ? 2 : 1}
                placeholder={
                  isCat ? tr("e.g. Subscriptions") : tr("e.g. Groceries")
                }
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
          )}
          {!isBudget && !isGoal && (
            <label>
              {tr("Type")}
              <select
                value={kind}
                onChange={(e) => {
                  setKind(e.target.value);
                  setCategory("");
                }}
              >
                <option value="expense">{tr("Expense")}</option>
                <option value="income">{tr("Income")}</option>
              </select>
            </label>
          )}
          {!isCat && (
            <>
              <label>
                {isGoal ? tr("Target amount (USD)") : tr("Amount (USD)")}
                <input
                  required
                  type="number"
                  min="0.01"
                  max="100000000"
                  step="0.01"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </label>
              {isGoal ? (
                <>
                  <label>
                    {tr("Target date")}
                    <input
                      type="date"
                      value={deadline}
                      onChange={(e) => setDeadline(e.target.value)}
                    />
                  </label>
                  <label>
                    {tr("Saved amount (USD)")}
                    <input
                      required
                      type="number"
                      min="0"
                      max="100000000"
                      step="0.01"
                      value={goalSaved}
                      onChange={(e) => setGoalSaved(e.target.value)}
                    />
                  </label>
                </>
              ) : (
                <>
                  <label>
                    <span className="category-label"><CategoryIcon name={available.find((c) => String(c.id) === String(category))?.name} />{tr("Category")}</span>
                    <select
                      aria-label={tr("Category")}
                      value={category}
                      required={isBudget}
                      onChange={(e) => setCategory(e.target.value)}
                    >
                      <option value="">
                        {isBudget
                          ? tr("Choose a category")
                          : tr("Uncategorized")}
                      </option>
                      {available.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  {isTx ? (
                    <>
                      <label>
                        {tr("Date")}
                        <input
                          required
                          type="date"
                          value={date}
                          onChange={(e) => setDate(e.target.value)}
                        />
                      </label>
                      <label>
                        {tr("Note (optional)")}
                        <textarea
                          rows={2}
                          maxLength={500}
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                          placeholder={tr("A little detail...")}
                        />
                      </label>
                    </>
                  ) : (
                    <label>
                      {tr("Budget month")}
                      <MonthPicker
                        label={tr("Budget month")}
                        value={budgetMonth}
                        onChange={setBudgetMonth}
                      />
                    </label>
                  )}
                </>
              )}
            </>
          )}
          <div className="modal-actions">
            <button type="button" className="btn btn-cancel" onClick={close}>
              {tr("Cancel")}
            </button>
            <button disabled={busy} className="btn btn-dark" type="submit">
              {busy ? tr("Saving...") : tr("Save changes")} <Check size={17} />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
