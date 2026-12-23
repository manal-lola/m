import { usePreferences } from "../Preferences.jsx";
import { fmt } from "../utils/format.js";
export function FinancialTotals({ totals, selected = false }) {
  const { tr } = usePreferences();
  if (!totals) return null;
  return (
    <section className="finance-totals">
      <h3>
        {tr(
          selected
            ? "Selected account · All months"
            : "All accounts · All months",
        )}
      </h3>
      <dl>
        {[
          ["Income", fmt(totals.income_cents)],
          ["Expenses", fmt(totals.expense_cents)],
          ["Budgets", totals.budgets],
          ["Budget limits", fmt(totals.budget_cents)],
          ["Savings goals", totals.goals],
          ["Goal targets", fmt(totals.target_cents)],
          ["Saved", fmt(totals.saved_cents)],
        ].map(([key, value]) => (
          <div key={key}>
            <dt>{tr(key)}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
