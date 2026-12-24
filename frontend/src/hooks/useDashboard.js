import { useEffect, useState, useRef } from "react";
import { request } from "../api";
export function useDashboard(month, user) {
  const [failed, setFailed] = useState(false);
  const refreshId = useRef(0);
  const [history, setHistory] = useState([]);
  const [busy, setBusy] = useState(true);
  const [summary, setSummary] = useState(null);
  const [goals, setGoals] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const refresh = async () => {
    const seq = ++refreshId.current;
    setBusy(true);
    setFailed(false);
    try {
      const [t, c, b, s, g, h] = await Promise.all([
        request("/transactions?month=" + month),
        request("/categories"),
        request("/budgets"),
        request("/summary?month=" + month),
        request("/goals"),
        request("/history?month=" + month),
      ]);
      if (seq !== refreshId.current) return;
      setHistory(h);
      setGoals(g);
      setTransactions(t);
      setCategories(c);
      setBudgets(b);
      setSummary(s);
    } catch {
      if (seq === refreshId.current) setFailed(true);
    } finally {
      if (seq === refreshId.current) setBusy(false);
    }
  };
  useEffect(() => {
    refresh();
    return () => {
      refreshId.current++;
    };
  }, [month, user.id]);
  return {
    transactions,
    categories,
    budgets,
    goals,
    summary,
    busy,
    failed,
    history,
    refresh,
  };
}
