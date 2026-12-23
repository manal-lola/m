export const transactionSelect =
  "SELECT t.*,c.name AS category FROM transactions t LEFT JOIN categories c ON t.category_id=c.id";
export const budgetSelect = `SELECT b.*,c.name AS category,COALESCE((SELECT SUM(t.amount_cents) FROM transactions t WHERE t.user_id=b.user_id AND t.category_id=b.category_id AND t.kind='expense' AND substr(t.date,1,7)=b.month),0) AS spent_cents FROM budgets b JOIN categories c ON b.category_id=c.id`;
