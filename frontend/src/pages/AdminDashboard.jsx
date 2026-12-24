import { useEffect, useState } from "react";
import {
  Activity,
  LayoutDashboard,
  Users,
  Database,
  Settings,
  ShieldCheck,
  Wallet,
  LogOut,
  Menu,
  PanelLeftClose,
  Sun,
  Moon,
  ChevronRight,
  ChartNoAxesCombined,
  CircleDollarSign,
  Tags,
} from "lucide-react";
import { usePreferences } from "../Preferences.jsx";
import { Brand, PageHeading, Stat } from "../components/Common.jsx";
import { FinancialTotals } from "../components/FinancialTotals.jsx";
import { SettingsPage } from "./Settings.jsx";
import { AdminUsers } from "../components/admin/Users.jsx";
import { AdminContent } from "../components/admin/Content.jsx";
import { AdminActivity } from "../components/admin/Activity.jsx";
import { useResource } from "../components/admin/useResource.js";
import { ResourceState } from "../components/admin/Common.jsx";

const navigation = [
  ["overview", "Overview", LayoutDashboard],
  ["users", "Users", Users],
  ["content", "Content", Database],
  ["activity", "Activity log", Activity],
  ["settings", "Settings", Settings],
];
function Overview({ onReady }) {
  const { tr } = usePreferences();
  const stats = useResource("/admin/stats");
  useEffect(() => { if (!stats.loading) onReady?.(); }, [stats.loading, onReady]);
  return (
    <>
      <PageHeading
        eyebrow={tr("ADMINISTRATION")}
        title={tr("Admin dashboard")}
        description={tr(
          "Monitor account access and financial records across MONETA.",
        )}
      />
      <ResourceState resource={stats} />
      {stats.data && (
        <>
          <div className="stats-grid admin-stats">
            {[
              ["Total users", "users", Users, "Registered accounts"],
              ["Active users", "active", ShieldCheck, "Access enabled"],
              ["Blocked users", null, Users, "Access blocked"],
              [
                "Transactions",
                "transactions",
                ChartNoAxesCombined,
                "System-wide records",
              ],
              ["Budgets", "budgets", Wallet, "System-wide records"],
              ["Categories", "categories", Tags, "System-wide records"],
              [
                "Savings goals",
                "goals",
                CircleDollarSign,
                "System-wide records",
              ],
            ].map(([label, key, Icon, helper]) => (
              <Stat
                key={label}
                label={tr(label)}
                value={
                  key ? stats.data[key] : stats.data.users - stats.data.active
                }
                icon={<Icon />}
                kind="income"
                helper={tr(helper)}
              />
            ))}
          </div>
          <section className="dash-card">
            <FinancialTotals totals={stats.data} />
          </section>
        </>
      )}
    </>
  );
}
export function AdminDashboard({ page, user, setUser, logout, tell, onReady }) {
  const { tr, dark, setDark } = usePreferences();
  const [sidebar, setSidebar] = useState(false),
    [collapsed, setCollapsed] = useState(false);
  const [hidden, setHidden] = useState(
    () => localStorage.getItem("moneta_balance_hidden_" + user.id) === "true",
  );
  const go = (p) => {
    location.hash = "/admin/" + p;
    setSidebar(false);
  };
  const label = navigation.find(([p]) => p === page)?.[1] || "Overview";
  return (
    <div
      className={
        "app-shell admin-shell " +
        (dark ? "dark-mode " : "") +
        (collapsed ? "collapsed" : "")
      }
    >
      <aside className={"sidebar " + (sidebar ? "sidebar-open" : "")}>
        <button className="dash-brand" onClick={() => go("overview")}>
          <Brand />
        </button>
        <div className="admin-sidebar-label">
          <ShieldCheck size={16} />
          {tr("Admin workspace")}
        </div>
        <nav className="side-nav" aria-label={tr("Admin navigation")}>
          {navigation.map(([p, name, Icon]) => (
            <button
              key={p}
              className={p === page ? "active" : ""}
              aria-current={p === page ? "page" : undefined}
              onClick={() => go(p)}
            >
              <Icon size={19} /> {tr(name)}
            </button>
          ))}
          <button
            className="admin-personal"
            onClick={() => {
              location.hash = "/app/overview";
              setSidebar(false);
            }}
          >
            <Wallet size={19} /> {tr("Personal workspace")}
          </button>
        </nav>
        <div className="sidebar-bottom">
          <button className="profile-bottom" onClick={() => go("settings")}>
            <span className="avatar">{user.name[0].toUpperCase()}</span>
            <div>
              <strong>{user.name}</strong>
              <small>{tr("Administrator")}</small>
            </div>
          </button>
          <button className="logout" onClick={logout}>
            <LogOut size={18} /> {tr("Sign out")}
          </button>
        </div>
      </aside>
      <div className="dash-main">
        <div className="scenery" aria-hidden="true" />
        <header className="dash-header dash-header-admin">
          <div className="dash-header-main">
            <div className="dash-header-left">
              <button
                className="dash-mobile-menu"
                aria-label={tr("Open menu")}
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
                <span className="admin-badge">
                  <ShieldCheck size={15} />
                  {tr("Admin")}
                </span>
                <ChevronRight size={14} />
                <strong>{tr(label)}</strong>
              </div>
            </div>
            <div className="dash-head-right">
              <button
                className="icon-btn dash-theme-control"
                aria-label={tr("Toggle theme")}
                onClick={() => setDark(!dark)}
              >
                {dark ? <Sun size={19} /> : <Moon size={19} />}
              </button>
              <span className="admin-header-user">{user.name}</span>
              <span className="avatar dash-account-control">{user.name[0].toUpperCase()}</span>
            </div>
          </div>
        </header>
        <main className="dash-content">
          {page === "overview" && <Overview onReady={onReady} />}
          {page === "users" && (
            <AdminUsers user={user} setUser={setUser} tell={tell} />
          )}
          {page === "content" && <AdminContent tell={tell} />}
          {page === "activity" && <AdminActivity />}
          {page === "settings" && (
            <SettingsPage
              user={user}
              setUser={setUser}
              dark={dark}
              setDark={setDark}
              hidden={hidden}
              setHidden={(v) => {
                setHidden(v);
                localStorage.setItem(
                  "moneta_balance_hidden_" + user.id,
                  String(v),
                );
              }}
              tell={tell}
              logout={logout}
            />
          )}
          <div className="dash-end">{tr("Moneta · Administration")}</div>
        </main>
      </div>
    </div>
  );
}
