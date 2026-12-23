import { useEffect, useState, useRef } from "react";
import { request } from "../api";
export function useDashboard(month, user) {
  const [failed, setFailed] = useState(false);
  const refreshId = useRef(0);
  const [adminStats, setAdminStats] = useState(null);
  const [history, setHistory] = useState([]);
  const [busy, setBusy] = useState(true);
  const [users, setUsers] = useState([]);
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
      if (user.role === "admin") {
        const [u, st] = await Promise.all([
          request("/admin/users"),
          request("/admin/stats"),
        ]);
        if (seq === refreshId.current) {
          setUsers(u);
          setAdminStats(st);
        }
      }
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
  }, [month, user.role]);
  return {
    transactions,
    categories,
    budgets,
    goals,
    summary,
    users,
    busy,
    failed,
    history,
    adminStats,
    refresh,
  };
}
