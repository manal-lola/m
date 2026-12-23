import { FinancialTotals } from "../components/FinancialTotals.jsx";
import { usePreferences } from "../Preferences.jsx";
import { useEffect, useState, useRef } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ArrowDownLeft,
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  ChartNoAxesCombined,
  CircleDollarSign,
  Download,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Wallet,
  Pencil,
  Users,
  Eye,
  EyeOff,
  Moon,
  Sun,
  Bell,
  PanelLeftClose,
  Settings,
} from "lucide-react";
import {
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart as RPieChart,
  Pie,
  Cell,
} from "recharts";
import { request } from "../api";
import AdminRecords from "../AdminRecords.jsx";
import { SettingsPage } from "../pages/Settings.jsx";
import {
  MonthPicker,
  Brand,
  PageHeading,
  Stat,
  Empty,
} from "../components/Common.jsx";
import {
  TransactionTable,
  RecordDetail,
  RecordModal,
} from "../components/Records.jsx";
import { fmt, monthNow } from "../utils/format.js";
import { dashboardRoute } from "../utils/routes.js";
import { useDashboard } from "../hooks/useDashboard.js";
const PIE = ["#7150ef", "#ffa75b", "#37c0aa", "#669ff5", "#b7a8f5", "#b0b5c7"];
export function Dashboard({ user, setUser, logout, tell }) {
  const { tr, lang, dark, setDark } = usePreferences();
  const [page, setPage] = useState(() => dashboardRoute(user.role)),
    [month, setMonth] = useState(monthNow()),
    [modal, setModal] = useState(null),
    [search, setSearch] = useState(""),
    [filter, setFilter] = useState("all"),
    [sidebar, setSidebar] = useState(false),
    [collapsed, setCollapsed] = useState(false),
    [hidden, setHidden] = useState(
      () => localStorage.getItem("moneta_balance_hidden_" + user.id) === "true",
    ),
    [sort, setSort] = useState("newest"),
    [alerts, setAlerts] = useState(false),
    [adminEdit, setAdminEdit] = useState(null),
    [adminId, setAdminId] = useState(null),
    [accountQuery, setAccountQuery] = useState(""),
    [recordType, setRecordType] = useState("transactions"),
    [listPage, setListPage] = useState(1),
    [detail, setDetail] = useState(null),
    [detailBusy, setDetailBusy] = useState(false);
  const detailSeq = useRef(0);
  function shiftMonth(delta) {
    const d = new Date(month + "-01T12:00:00");
    d.setMonth(d.getMonth() + delta);
    setMonth(d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"));
  }
  useEffect(() => {
    localStorage.setItem("moneta_balance_hidden_" + user.id, String(hidden));
  }, [hidden, user.id]);
  const {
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
  } = useDashboard(month, user);
  const adminOwner = users.find((u) => u.id === adminId);
  const accounts = users.filter((u) =>
    (u.name + " " + u.email)
      .toLowerCase()
      .includes(accountQuery.trim().toLowerCase()),
  );
  const monthTransactions = transactions.filter((t) =>
    t.date.startsWith(month),
  );
  const shown = monthTransactions
    .filter(
      (t) =>
        (filter === "all" || t.kind === filter) &&
        `${t.title} ${t.category || ""} ${t.note || ""}`
          .toLowerCase()
          .includes(search.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "largest"
        ? b.amount_cents - a.amount_cents
        : sort === "oldest"
          ? a.date.localeCompare(b.date)
          : b.date.localeCompare(a.date),
    );
  const pages = Math.max(1, Math.ceil(shown.length / 10)),
    currentPage = Math.min(listPage, pages);
  useEffect(() => setListPage(1), [month, search, filter, sort]);
  async function view(type, item) {
    const seq = ++detailSeq.current;
    setDetail({ type, item: null });
    setDetailBusy(true);
    try {
      const data = await request("/" + type + "/" + item.id);
      if (seq === detailSeq.current) setDetail({ type, item: data });
    } catch (e) {
      if (seq === detailSeq.current) {
        setDetail(null);
        tell(e);
      }
    } finally {
      if (seq === detailSeq.current) setDetailBusy(false);
    }
  }
  const closeDetail = () => {
    detailSeq.current++;
    setDetail(null);
    setDetailBusy(false);
  };
  const monthBudgets = budgets.filter((b) => b.month === month);
  const balance = summary?.balance_cents || 0;
  const over = monthBudgets.filter((b) => b.spent_cents >= b.amount_cents);
  useEffect(() => {
    const read = () => setPage(dashboardRoute(user.role));
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [user.role]);
  const go = (p) => {
    setPage(p);
    location.hash = "/app/" + p;
    setSidebar(false);
  };
  async function remove(type, id) {
    if (!window.confirm(tr("Delete this record? This cannot be undone.")))
      return;
    try {
      await request(`/${type}/${id}`, { method: "DELETE" });
      refresh();
    } catch (e) {
      tell(e);
    }
  }
  function download() {
    const csv = [
      "Date,Type,Title,Category,Amount,Note",
      ...(page === "reports" ? monthTransactions : shown).map((t) =>
        [
          t.date,
          t.kind,
          t.title,
          t.category || "",
          (t.amount_cents / 100).toFixed(2),
          t.note,
        ]
          .map(
            (x) =>
              '"' +
              String(x ?? "")
                .replace(/^[=+@\-\t\r]/, (m) => "'" + m)
                .replaceAll('"', '""') +
              '"',
          )
          .join(","),
      ),
    ].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `moneta-transactions-${month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
  const chart = history.map((h) => ({
    month: new Date(h.month + "-01T12:00:00").toLocaleString(lang, {
      month: "short",
    }),
    income: h.income_cents / 100,
    expense: h.expense_cents / 100,
  }));
  const compare = (key) => {
    const prev = history.at(-2)?.[key],
      now = summary?.[key] || 0;
    return prev
      ? `${(((now - prev) / prev) * 100).toFixed(1)}% ${tr("vs previous month")}`
      : tr("No previous month baseline");
  };
  const pie =
    summary?.by_category.map((c) => ({
      name: c.category,
      value: c.total / 100,
    })) || [];
  return (
    <div
      className={
        "app-shell " +
        (dark ? "dark-mode " : "") +
        (collapsed ? "collapsed" : "")
      }
    >
      <aside className={"sidebar " + (sidebar ? "sidebar-open" : "")}>
        <button className="dash-brand" onClick={() => go("overview")}>
          <Brand />
        </button>
        <div className="sidebar-tag">{tr("YOUR WORKSPACE")}</div>
        <nav className="side-nav">
          <button
            className={page === "overview" ? "active" : ""}
            onClick={() => go("overview")}
          >
            <LayoutDashboard size={19} /> {tr("Overview")}
          </button>
          <button
            className={page === "transactions" ? "active" : ""}
            onClick={() => go("transactions")}
          >
            <ArrowDownLeft size={19} /> {tr("Transactions")}
          </button>
          <button
            className={page === "budgets" ? "active" : ""}
            onClick={() => go("budgets")}
          >
            <Wallet size={19} /> {tr("Budgets")}
          </button>
          <button
            className={page === "goals" ? "active" : ""}
            onClick={() => go("goals")}
          >
            <CircleDollarSign size={19} /> {tr("Savings goals")}
          </button>
          <button
            className={page === "reports" ? "active" : ""}
            onClick={() => go("reports")}
          >
            <ChartNoAxesCombined size={19} /> {tr("Reports")}
          </button>
          <button
            className={page === "categories" ? "active" : ""}
            onClick={() => go("categories")}
          >
            <SlidersHorizontal size={19} /> {tr("Categories")}
          </button>
          {user.role === "admin" && (
            <button
              className={page === "admin" ? "active" : ""}
              onClick={() => go("admin")}
            >
              <Users size={19} /> {tr("Admin panel")}
            </button>
          )}
          <button
            className={page === "settings" ? "active" : ""}
            onClick={() => go("settings")}
          >
            <Settings size={19} /> {tr("Settings")}
          </button>
        </nav>
        <div className="sidebar-bottom">
          <button
            className="profile-bottom"
            aria-label={tr("Account settings")}
            onClick={() => go("settings")}
          >
            <span className="avatar">{user.name[0].toUpperCase()}</span>
            <div>
              <strong>{user.name}</strong>
              <small>
                {user.role === "admin"
                  ? tr("Administrator")
                  : tr("Personal account")}
              </small>
            </div>
          </button>
          <div className="sidebar-tip">
            <span>✳ A LITTLE REMINDER</span>
            <p>Little progress is still progress. You've got this.</p>
          </div>
          <button className="logout" onClick={logout}>
            <LogOut size={18} /> {tr("Sign out")}
          </button>
        </div>
      </aside>
      <div className="dash-main">
        <div className="scenery" aria-hidden="true" />
        <header className="dash-header">
          <button
            className="dash-mobile-menu"
            onClick={() => setSidebar(!sidebar)}
          >
            <Menu />
          </button>
          <button
            className="desktop-collapse icon-btn"
            aria-label={tr("Toggle sidebar")}
            onClick={() => setCollapsed(!collapsed)}
          >
            <PanelLeftClose size={20} />
          </button>
          <div className="breadcrumb">
            {tr("YOUR SPACE")} <ChevronRight size={14} />{" "}
            <strong>
              {tr(
                { goals: tr("Savings goals"), admin: tr("Admin panel") }[
                  page
                ] || page[0].toUpperCase() + page.slice(1),
              )}
            </strong>
          </div>
          <div className="dash-head-right">
            <button
              className="icon-btn"
              aria-label={tr("Toggle theme")}
              onClick={() => setDark(!dark)}
            >
              {dark ? <Sun size={19} /> : <Moon size={19} />}
            </button>
            <button
              className="icon-btn alert-button"
              aria-label={tr("Budget alerts")}
              onClick={() => setAlerts(!alerts)}
            >
              <Bell size={19} />
              {over.length > 0 && <i />}
            </button>
            {alerts && (
              <div className="alert-popover">
                <strong>{tr("Budget alerts")}</strong>
                {over.length ? (
                  over.map((b) => (
                    <p key={b.id}>
                      {b.category} {tr("reached its monthly limit.")}
                    </p>
                  ))
                ) : (
                  <p>{tr("No budget limits reached.")}</p>
                )}
              </div>
            )}
            <div className="date-controls">
              <button
                className="icon-btn"
                aria-label={tr("Previous month")}
                onClick={() => shiftMonth(-1)}
              >
                <ArrowLeft size={16} />
              </button>
              <MonthPicker value={month} onChange={setMonth} />
              <button
                className="icon-btn"
                aria-label={tr("Next month")}
                onClick={() => shiftMonth(1)}
              >
                <ChevronRight size={17} />
              </button>
            </div>
            <button
              className="user-pill"
              aria-label={tr("Open account settings")}
              onClick={() => go("settings")}
            >
              <span>{user.name[0].toUpperCase()}</span>
              <div>
                <strong>{user.name}</strong>
                <small>
                  {user.role === "admin"
                    ? tr("Administrator")
                    : tr("Personal account")}
                </small>
              </div>
              <ChevronDown size={15} />
            </button>
          </div>
        </header>
        <main className="dash-content">
          {busy ? (
            <div className="loading-banner" role="status">
              <span className="loading-shimmer" />{" "}
              {tr("Loading your financial data…")}
            </div>
          ) : failed ? (
            <section className="dash-card" role="alert">
              <h2>{tr("Financial data unavailable")}</h2>
              <p>
                {tr(
                  "We couldn't load your records. Check your connection and try again.",
                )}
              </p>
              <button className="btn btn-dark" onClick={refresh}>
                {tr("Retry")}
              </button>
            </section>
          ) : page === "overview" ? (
            <>
              <div className="dash-greeting">
                <div>
                  <span className="eyebrow">
                    {tr("YOUR FINANCIAL SNAPSHOT")}
                  </span>
                  <h1>
                    {tr("Hello,")} {user.name.split(" ")[0]}.
                  </h1>
                  <p>
                    {tr("Your financial overview for")}{" "}
                    {new Date(month + "-01T12:00:00").toLocaleString(lang, {
                      month: "long",
                      year: "numeric",
                    })}
                    .
                  </p>
                </div>
                <button
                  className="btn btn-dark"
                  onClick={() => setModal({ type: "transactions" })}
                >
                  <Plus size={18} /> {tr("Add transaction")}
                </button>
              </div>
              <div className="stats-grid">
                <Stat
                  label={tr("Total balance")}
                  value={hidden ? "••••••" : fmt(balance)}
                  icon={
                    <button
                      className="balance-toggle"
                      aria-label={tr("Toggle balance visibility")}
                      onClick={() => setHidden(!hidden)}
                    >
                      {hidden ? <EyeOff size={19} /> : <Eye size={19} />}
                    </button>
                  }
                  kind="balance"
                  helper={tr("Through selected month")}
                />
                <Stat
                  label={tr("Income")}
                  value={fmt(summary?.income_cents)}
                  icon={<ArrowDownLeft />}
                  kind="income"
                  helper={compare("income_cents")}
                />
                <Stat
                  label={tr("Expenses")}
                  value={fmt(summary?.expense_cents)}
                  icon={<ArrowUpRight />}
                  kind="expense"
                  helper={compare("expense_cents")}
                />
              </div>
              <div className="insight-grid">
                <section className="dash-card wide">
                  <div className="card-heading">
                    <div>
                      <span className="eyebrow">{tr("MONEY IN & OUT")}</span>
                      <h3>{tr("Cash flow")}</h3>
                    </div>
                    <span className="muted-small">{tr("Last 6 months")}</span>
                  </div>
                  <div className="chart-wrap">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={chart}
                        margin={{ top: 15, right: 8, left: -22, bottom: 0 }}
                      >
                        <defs>
                          <linearGradient
                            id="incomeFill"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop
                              offset="0"
                              stopColor="#7755ee"
                              stopOpacity=".23"
                            />
                            <stop
                              offset="1"
                              stopColor="#7755ee"
                              stopOpacity="0"
                            />
                          </linearGradient>
                        </defs>
                        <CartesianGrid
                          vertical={false}
                          stroke="#e9e9f0"
                          strokeDasharray="4 4"
                        />
                        <XAxis
                          dataKey="month"
                          axisLine={false}
                          tickLine={false}
                          tick={{ fill: "#858898", fontSize: 12 }}
                        />
                        <YAxis
                          axisLine={false}
                          tickLine={false}
                          tick={{ fill: "#858898", fontSize: 12 }}
                        />
                        <Tooltip
                          formatter={(v) => "$" + Number(v).toFixed(2)}
                        />
                        <Area
                          type="monotone"
                          dataKey="income"
                          name="Income"
                          stroke="#7150ef"
                          strokeWidth={2.5}
                          fill="url(#incomeFill)"
                        />
                        <Area
                          type="monotone"
                          dataKey="expense"
                          name="Expenses"
                          stroke="#fa9767"
                          strokeWidth={2}
                          fill="transparent"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="chart-legend">
                    <span>
                      <i className="legend-dot green" /> {tr("Income")}
                    </span>
                    <span>
                      <i className="legend-dot sand" /> {tr("Expenses")}
                    </span>
                  </div>
                </section>
                <section className="dash-card">
                  <div className="card-heading">
                    <div>
                      <span className="eyebrow">{tr("WHERE IT GOES")}</span>
                      <h3>{tr("Spending by category")}</h3>
                    </div>
                  </div>
                  {pie.length ? (
                    <div className="overview-pie">
                      <div className="pie-wrap">
                        <ResponsiveContainer width="100%" height="100%">
                          <RPieChart>
                            <Pie
                              data={pie}
                              dataKey="value"
                              nameKey="name"
                              innerRadius={63}
                              outerRadius={92}
                              paddingAngle={3}
                            >
                              {pie.map((_, i) => (
                                <Cell key={i} fill={PIE[i % PIE.length]} />
                              ))}
                            </Pie>
                            <Tooltip
                              formatter={(v) => "$" + Number(v).toFixed(2)}
                            />
                          </RPieChart>
                        </ResponsiveContainer>
                        <div className="pie-center">
                          <strong>{fmt(summary?.expense_cents)}</strong>
                          <small>{tr("Spent")}</small>
                        </div>
                      </div>
                      <div className="pie-list">
                        {pie.map((p, i) => (
                          <div key={p.name}>
                            <span>
                              <i style={{ background: PIE[i % PIE.length] }} />
                              {p.name}
                            </span>
                            <strong>
                              {summary.expense_cents
                                ? Math.round(
                                    (p.value * 10000) / summary.expense_cents,
                                  )
                                : 0}
                              %
                            </strong>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <Empty
                      text={tr(
                        "Your category breakdown will appear here after adding expenses.",
                      )}
                    />
                  )}
                </section>
              </div>
              <div className="insight-grid">
                <section className="dash-card">
                  <div className="card-heading">
                    <div>
                      <span className="eyebrow">{tr("THE LATEST")}</span>
                      <h3>{tr("Recent transactions")}</h3>
                    </div>
                    <button
                      className="view-all"
                      onClick={() => go("transactions")}
                    >
                      {tr("View all")} <ArrowRight size={16} />
                    </button>
                  </div>
                  <TransactionTable
                    rows={monthTransactions.slice(0, 5)}
                    view={(t) => view("transactions", t)}
                    edit={(t) => setModal({ type: "transactions", item: t })}
                    remove={(id) => remove("transactions", id)}
                    compact
                  />
                </section>
                <section className="dash-card">
                  <div className="card-heading">
                    <h3>{tr("Budget overview")}</h3>
                    <button className="view-all" onClick={() => go("budgets")}>
                      {tr("View all")}
                    </button>
                  </div>
                  <div className="budget-preview">
                    {monthBudgets.length ? (
                      monthBudgets.map((b, i) => (
                        <div key={b.id}>
                          <div className="budget-line">
                            <strong>{b.category}</strong>
                            <small>
                              {fmt(b.spent_cents)} / {fmt(b.amount_cents)}
                            </small>
                          </div>
                          <div className="budget-track">
                            <i
                              style={{
                                display: "block",
                                height: "100%",
                                width:
                                  Math.min(
                                    100,
                                    (b.spent_cents / b.amount_cents) * 100,
                                  ) + "%",
                                background: PIE[i % PIE.length],
                              }}
                            />
                          </div>
                        </div>
                      ))
                    ) : (
                      <Empty
                        text={tr(
                          "Set a monthly budget to track your progress.",
                        )}
                        action={() => setModal({ type: "budgets" })}
                      />
                    )}
                  </div>
                </section>
              </div>
            </>
          ) : page === "transactions" ? (
            <>
              <PageHeading
                eyebrow={tr("THE DETAILS")}
                title={tr("Your transactions")}
                description={tr(
                  "Every little expense, every big win. Keep it all in one place.",
                )}
                action={
                  <button
                    className="btn btn-dark"
                    onClick={() => setModal({ type: "transactions" })}
                  >
                    <Plus size={17} /> {tr("New transaction")}
                  </button>
                }
              />
              <section className="dash-card">
                <div className="table-tools">
                  <div className="searchbox">
                    <Search size={17} />
                    <input
                      placeholder={tr("Search transactions...")}
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </div>
                  <select
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                  >
                    <option value="all">{tr("All types")}</option>
                    <option value="income">{tr("Income")}</option>
                    <option value="expense">{tr("Expenses")}</option>
                  </select>
                  <select
                    aria-label={tr("Sort transactions")}
                    value={sort}
                    onChange={(e) => setSort(e.target.value)}
                  >
                    <option value="newest">{tr("Newest first")}</option>
                    <option value="oldest">{tr("Oldest first")}</option>
                    <option value="largest">{tr("Largest amount")}</option>
                  </select>
                  <button className="export-btn" onClick={download}>
                    <Download size={17} /> {tr("Export CSV")}
                  </button>
                </div>
                <TransactionTable
                  rows={shown.slice((currentPage - 1) * 10, currentPage * 10)}
                  view={(t) => view("transactions", t)}
                  edit={(t) => setModal({ type: "transactions", item: t })}
                  remove={(id) => remove("transactions", id)}
                />
                <div className="pagination">
                  <span>
                    {shown.length
                      ? (currentPage - 1) * 10 +
                        1 +
                        "–" +
                        Math.min(currentPage * 10, shown.length) +
                        " of " +
                        shown.length
                      : tr("No matching transactions")}
                  </span>
                  <div>
                    <button
                      className="icon-btn"
                      aria-label={tr("Previous page")}
                      disabled={currentPage === 1}
                      onClick={() => setListPage(currentPage - 1)}
                    >
                      <ArrowLeft size={17} />
                    </button>
                    <span>
                      {tr("Page")} {currentPage} {tr("of")} {pages}
                    </span>
                    <button
                      className="icon-btn"
                      aria-label={tr("Next page")}
                      disabled={currentPage === pages}
                      onClick={() => setListPage(currentPage + 1)}
                    >
                      <ChevronRight size={17} />
                    </button>
                  </div>
                </div>
              </section>
            </>
          ) : page === "budgets" ? (
            <>
              <PageHeading
                eyebrow={tr("PLAN WITH PURPOSE")}
                title={tr("Monthly budgets")}
                description={tr(
                  "Give your money a direction, without giving up what you love.",
                )}
                action={
                  <button
                    className="btn btn-dark"
                    onClick={() => setModal({ type: "budgets" })}
                  >
                    <Plus size={17} /> {tr("Set a budget")}
                  </button>
                }
              />
              <div className="budget-grid">
                {monthBudgets.length ? (
                  monthBudgets.map((b) => (
                    <div className="dash-card budget-card" key={b.id}>
                      <div className="budget-top">
                        <div className="category-icon">
                          <Wallet size={20} />
                        </div>
                        <div className="row-actions">
                          <button
                            onClick={() =>
                              setModal({ type: "budgets", item: b })
                            }
                          >
                            <Pencil size={15} />
                          </button>
                          <button onClick={() => remove("budgets", b.id)}>
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                      <h3>
                        <button
                          className="record-link"
                          onClick={() => view("budgets", b)}
                        >
                          {b.category}
                        </button>
                      </h3>
                      <p>
                        <strong>{fmt(b.spent_cents)}</strong> {tr("of")}{" "}
                        {fmt(b.amount_cents)} {tr("used")}
                      </p>
                      <div className="budget-track">
                        <i
                          style={{
                            width:
                              Math.min(
                                100,
                                (b.spent_cents / b.amount_cents) * 100,
                              ) + "%",
                            background:
                              b.spent_cents > b.amount_cents
                                ? "#bd766b"
                                : "#7755ee",
                          }}
                        />
                      </div>
                      <small>
                        {Math.round((b.spent_cents / b.amount_cents) * 100)}
                        {tr("% of your monthly limit")}
                      </small>
                    </div>
                  ))
                ) : (
                  <div className="dash-card full">
                    <Empty
                      text={tr(
                        "No budgets yet for this month. Start with one spending category.",
                      )}
                      action={() => setModal({ type: "budgets" })}
                    />
                  </div>
                )}
              </div>
            </>
          ) : page === "goals" ? (
            <>
              <PageHeading
                eyebrow={tr("SAVINGS")}
                title={tr("Savings goals")}
                description={tr("Track money set aside for your goals.")}
                action={
                  <button
                    className="btn btn-dark"
                    onClick={() => setModal({ type: "goals" })}
                  >
                    <Plus size={17} /> {tr("New goal")}
                  </button>
                }
              />
              <div className="budget-grid">
                {goals.length ? (
                  goals.map((g) => (
                    <section key={g.id} className="dash-card budget-card">
                      <div className="budget-top">
                        <div className="category-icon">
                          <CircleDollarSign size={20} />
                        </div>
                        <div className="row-actions">
                          <button
                            aria-label={tr("Edit goal")}
                            onClick={() => setModal({ type: "goals", item: g })}
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            aria-label={tr("Delete goal")}
                            onClick={() => remove("goals", g.id)}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                      <h3>
                        <button
                          className="record-link"
                          onClick={() => view("goals", g)}
                        >
                          {g.name}
                        </button>
                      </h3>
                      <p>
                        <strong>{fmt(g.saved_cents)}</strong> {tr("of")}{" "}
                        {fmt(g.target_cents)} {tr("saved")}
                      </p>
                      <div className="goal-progress">
                        <i
                          style={{
                            width:
                              Math.min(
                                100,
                                (g.saved_cents / g.target_cents) * 100,
                              ) + "%",
                          }}
                        />
                      </div>
                      <small>
                        {g.saved_cents >= g.target_cents
                          ? tr("Completed")
                          : Math.floor((g.saved_cents / g.target_cents) * 100) +
                            tr("% complete")}
                        {g.target_date && (
                          <>
                            {" "}
                            · {tr("Target date")}{" "}
                            <time dateTime={g.target_date}>
                              {g.target_date}
                            </time>
                          </>
                        )}
                      </small>
                    </section>
                  ))
                ) : (
                  <section className="dash-card full">
                    <p>{tr("No savings goals yet.")}</p>
                    <button
                      className="btn btn-dark"
                      onClick={() => setModal({ type: "goals" })}
                    >
                      {tr("Create your first goal")}
                    </button>
                  </section>
                )}
              </div>
            </>
          ) : page === "reports" ? (
            <>
              <PageHeading
                eyebrow={tr("REPORTS")}
                title={tr("Monthly report")}
                description={tr(
                  "Review your income, expenses and category breakdown.",
                )}
                action={
                  <button className="btn btn-dark" onClick={download}>
                    <Download size={17} /> {tr("Export transactions")}
                  </button>
                }
              />
              <div className="stats-grid">
                <Stat
                  label={tr("Net cash flow")}
                  value={fmt(
                    (summary?.income_cents || 0) -
                      (summary?.expense_cents || 0),
                  )}
                  icon={<Wallet />}
                  kind="balance"
                  helper={month}
                />
                <Stat
                  label={tr("Income")}
                  value={fmt(summary?.income_cents)}
                  icon={<ArrowDownLeft />}
                  kind="income"
                  helper={month}
                />
                <Stat
                  label={tr("Expenses")}
                  value={fmt(summary?.expense_cents)}
                  icon={<ArrowUpRight />}
                  kind="expense"
                  helper={month}
                />
              </div>
              <section className="dash-card" style={{ marginTop: 20 }}>
                <h3>{tr("Spending by category")}</h3>
                <div className="budget-preview">
                  {pie.map((p, i) => (
                    <div key={p.name}>
                      <div className="budget-line">
                        <strong>{p.name}</strong>
                        <span>{fmt(p.value * 100)}</span>
                      </div>
                      <div className="goal-progress">
                        <i
                          style={{
                            background: PIE[i % PIE.length],
                            width:
                              (summary.expense_cents
                                ? (p.value * 10000) / summary.expense_cents
                                : 0) + "%",
                          }}
                        />
                      </div>
                    </div>
                  ))}
                  {!pie.length && <p>{tr("No expenses this month.")}</p>}
                </div>
              </section>
            </>
          ) : page === "categories" ? (
            <>
              <PageHeading
                eyebrow={tr("KEEP IT ORGANIZED")}
                title={tr("Your categories")}
                description={tr("Personalize the way you organize your money.")}
                action={
                  <button
                    className="btn btn-dark"
                    onClick={() => setModal({ type: "categories" })}
                  >
                    <Plus size={17} /> {tr("Add category")}
                  </button>
                }
              />
              <div className="category-grid">
                {categories.map((c) => (
                  <div className="dash-card cat-card" key={c.id}>
                    <div className="category-icon">
                      {c.kind === "income" ? (
                        <ArrowDownLeft size={20} />
                      ) : (
                        <ArrowUpRight size={20} />
                      )}
                    </div>
                    <div>
                      <h3>
                        <button
                          className="record-link"
                          onClick={() => view("categories", c)}
                        >
                          {c.name}
                        </button>
                      </h3>
                      <small>
                        {c.kind === "income" ? tr("Income") : tr("Expense")}
                      </small>
                    </div>
                    <div className="row-actions">
                      <button
                        onClick={() =>
                          setModal({ type: "categories", item: c })
                        }
                      >
                        <Pencil size={15} />
                      </button>
                      <button onClick={() => remove("categories", c.id)}>
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : page === "settings" ? (
            <SettingsPage
              user={user}
              setUser={setUser}
              dark={dark}
              setDark={setDark}
              hidden={hidden}
              setHidden={setHidden}
              tell={tell}
              logout={logout}
            />
          ) : page === "admin" ? (
            <>
              <PageHeading
                eyebrow={tr("ADMINISTRATOR")}
                title={tr("Manage accounts")}
                description={tr(
                  "Manage accounts, permissions and system-wide activity.",
                )}
              />
              <div className="stats-grid">
                <Stat
                  label={tr("Total users")}
                  value={adminStats?.users ?? "—"}
                  icon={<Users />}
                  kind="income"
                  helper={tr("Registered accounts")}
                />
                <Stat
                  label={tr("Active users")}
                  value={adminStats?.active ?? "—"}
                  icon={<ShieldCheck />}
                  kind="income"
                  helper={tr("Access enabled")}
                />
                <Stat
                  label={tr("Transactions")}
                  value={adminStats?.transactions ?? "—"}
                  icon={<ChartNoAxesCombined />}
                  kind="expense"
                  helper={tr("System-wide records")}
                />
              </div>
              <section className="dash-card">
                <FinancialTotals totals={adminStats} />
              </section>
              <section className="dash-card admin-table">
                <input
                  className="account-search"
                  type="search"
                  aria-label={tr("Search by name or email")}
                  placeholder={tr("Search by name or email")}
                  value={accountQuery}
                  onChange={(e) => setAccountQuery(e.target.value)}
                />
                {!accounts.length && (
                  <p role="status">{tr("No records found.")}</p>
                )}
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>{tr("Name")}</th>
                        <th>{tr("Email")}</th>
                        <th>{tr("Role")}</th>
                        <th>{tr("Status")}</th>
                        <th>{tr("Action")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {accounts.map((u) => (
                        <tr key={u.id}>
                          <td>{u.name}</td>
                          <td>{u.email}</td>
                          <td>{u.role}</td>
                          <td>{u.active ? tr("Active") : tr("Blocked")}</td>
                          <td>
                            <div className="row-actions">
                              <button
                                className="table-action"
                                onClick={() => setAdminEdit({ ...u })}
                              >
                                <Pencil size={15} /> {tr("Edit")}
                              </button>
                              <button
                                className="table-action"
                                onClick={() => {
                                  setAdminId(u.id);
                                  setRecordType("transactions");
                                }}
                              >
                                <Wallet size={15} /> {tr("Financial records")}
                              </button>
                              <button
                                className="table-action"
                                disabled={u.id === user.id}
                                onClick={async () => {
                                  try {
                                    await request(`/admin/users/${u.id}`, {
                                      method: "PATCH",
                                      body: { active: !u.active },
                                    });
                                    refresh();
                                  } catch (e) {
                                    tell(e);
                                  }
                                }}
                              >
                                {u.active ? tr("Block") : tr("Restore")}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
              {adminOwner && (
                <AdminRecords
                  key={adminOwner.id}
                  owner={adminOwner}
                  onClose={() => setAdminId(null)}
                  onSaved={refresh}
                  type={recordType}
                  setType={setRecordType}
                />
              )}
            </>
          ) : null}
          <div className="dash-end">
            {tr("Moneta · Personal finance workspace")}
          </div>
        </main>
      </div>
      {adminEdit && (
        <div className="modal-backdrop">
          <form
            className="modal"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                const d = await request("/admin/users/" + adminEdit.id, {
                  method: "PATCH",
                  body: {
                    name: adminEdit.name,
                    email: adminEdit.email,
                    role: adminEdit.role,
                  },
                });
                if (d.id === user.id) {
                  setUser({ ...user, name: d.name, email: d.email });
                }
                setAdminEdit(null);
                refresh();
                tell(tr("Account updated"));
              } catch (e) {
                tell(e);
              }
            }}
          >
            <h2>{tr("Edit account")}</h2>
            <label>
              {tr("Name")}
              <input
                required
                minLength={2}
                maxLength={50}
                value={adminEdit.name}
                onChange={(e) =>
                  setAdminEdit({ ...adminEdit, name: e.target.value })
                }
              />
            </label>
            <label>
              {tr("Email")}
              <input
                type="email"
                required
                value={adminEdit.email}
                onChange={(e) =>
                  setAdminEdit({ ...adminEdit, email: e.target.value })
                }
              />
            </label>
            <label>
              {tr("Role")}
              <select
                disabled={adminEdit.id === user.id}
                value={adminEdit.role}
                onChange={(e) =>
                  setAdminEdit({ ...adminEdit, role: e.target.value })
                }
              >
                <option value="user">{tr("User")}</option>
                <option value="admin">{tr("Administrator")}</option>
              </select>
            </label>
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-cancel"
                onClick={() => setAdminEdit(null)}
              >
                {tr("Cancel")}
              </button>
              <button className="btn btn-dark">{tr("Save account")}</button>
            </div>
          </form>
        </div>
      )}
      {detail && (
        <RecordDetail
          detail={detail}
          busy={detailBusy}
          close={closeDetail}
          edit={() => {
            const copy = detail;
            closeDetail();
            setModal(copy);
          }}
        />
      )}
      {modal && (
        <RecordModal
          modal={modal}
          month={month}
          categories={categories}
          close={() => setModal(null)}
          saved={(record) => {
            setModal(null);
            const next = record?.date?.slice(0, 7) || record?.month;
            if (next && next !== month) setMonth(next);
            else refresh();
            tell(tr("Changes saved successfully."));
          }}
          tell={tell}
        />
      )}
    </div>
  );
}
