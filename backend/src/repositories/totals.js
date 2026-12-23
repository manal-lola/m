// Aggregate independently so multiple goals cannot multiply a user's transactions.
export function financialTotals(db, owner = null) {
  const scope = owner === null ? "" : " WHERE user_id=?";
  const args = owner === null ? [] : [owner];
  const read = (sql) => db.prepare(sql + scope).get(...args);
  return {
    ...read(`SELECT COUNT(*) transactions,
 COALESCE(SUM(CASE WHEN kind='income' THEN amount_cents END),0) income_cents,
 COALESCE(SUM(CASE WHEN kind='expense' THEN amount_cents END),0) expense_cents FROM transactions`),
    ...read(
      "SELECT COUNT(*) budgets, COALESCE(SUM(amount_cents),0) budget_cents FROM budgets",
    ),
    ...read(
      "SELECT COUNT(*) goals, COALESCE(SUM(target_cents),0) target_cents, COALESCE(SUM(saved_cents),0) saved_cents FROM savings_goals",
    ),
  };
}
