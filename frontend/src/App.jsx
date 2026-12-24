import { DisplayControls, usePreferences } from "./Preferences.jsx";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { request, setToken, authToken } from "./api";
import Welcome from "./Welcome.jsx";
import { Features, About, Footer } from "./pages/Public.jsx";
import { Auth } from "./pages/Auth.jsx";
import { Dashboard } from "./pages/Dashboard.jsx";
import { Brand, Notice } from "./components/Common.jsx";
import { publicRoute, workspaceRoute, homeFor } from "./utils/routes.js";
import { AdminDashboard } from "./pages/AdminDashboard.jsx";
function App() {
  const { tr } = usePreferences();
  const [user, setUser] = useState(null),
    [page, setPage] = useState(publicRoute),
    [authMode, setAuthMode] = useState(
      location.hash === "#/register" ? "register" : "login",
    ),
    [loading, setLoading] = useState(!!authToken()),
    [notice, setNotice] = useState(""),
    [mobileMenu, setMobileMenu] = useState(false),
    [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const read = () => setHash(location.hash);
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  const workspace = user ? workspaceRoute(user.role, hash) : null;
  useEffect(() => {
    if (workspace && location.hash !== workspace.hash) {
      window.history.replaceState(null, "", workspace.hash);
      setHash(workspace.hash);
    } else if (
      !loading &&
      !user &&
      !authToken() &&
      /^#\/(admin|app)(\/|$)/.test(location.hash)
    ) {
      window.history.replaceState(null, "", "#/login");
      setHash("#/login");
      setAuthMode("login");
      setPage("auth");
    }
  }, [workspace?.hash, hash, loading, user?.id]);
  const tell = (e) =>
    setNotice(
      typeof e === "string" ? e : e?.message || tr("Something went wrong"),
    );
  useEffect(() => {
    if (authToken())
      request("/auth/me")
        .then((d) => {
          setHash(location.hash);
          setUser(d.user);
          setPage("dashboard");
        })
        .catch((e) => {
          if (e.status === 401) setToken(null);
          else setNotice(e.message);
        })
        .finally(() => setLoading(false));
    const reset = () => {
      window.history.replaceState(null, "", "#/login");
      setHash("#/login");
      setUser(null);
      setAuthMode("login");
      setPage("auth");
      setNotice(tr("Your session ended. Please sign in again."));
    };
    window.addEventListener("moneta:unauthorized", reset);
    return () => window.removeEventListener("moneta:unauthorized", reset);
  }, []);
  useEffect(() => {
    if (user) return;
    const read = () => {
      setPage(publicRoute());
      setAuthMode(location.hash === "#/register" ? "register" : "login");
    };
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [user]);
  function navigate(p) {
    setPage(p);
    if (p !== "auth")
      location.hash = p === "dashboard" ? "/app/overview" : "/" + p;
    setMobileMenu(false);
    window.scrollTo({
      top: 0,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  function section(id) {
    setPage("home");
    if (location.hash !== "#/home")
      history.replaceState(
        null,
        "",
        location.pathname + location.search + "#/home",
      );
    setMobileMenu(false);
    requestAnimationFrame(() =>
      requestAnimationFrame(() =>
        document.getElementById(id)?.scrollIntoView({
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
            .matches
            ? "instant"
            : "smooth",
        }),
      ),
    );
  }
  async function logout() {
    try {
      await request("/auth/logout", { method: "POST" });
    } catch {
      tell(
        tr("Signed out on this device. Server logout could not be confirmed."),
      );
    } finally {
      setToken(null);
      setUser(null);
      navigate("home");
    }
  }
  if (loading && !user)
    return (
      <div className="loading-page">
        <Brand />
        <div className="spin" />
      </div>
    );
  return (
    <>
      <Notice message={notice} onClose={() => setNotice("")} />
      {loading && user && (
        <div className="workspace-loading-overlay" role="status" aria-live="polite">
          <Brand />
          <div className="spin" />
        </div>
      )}
      {user ? (
        workspace.mode === "admin" ? (
          <AdminDashboard
            key={user.id}
            page={workspace.page}
            user={user}
            setUser={setUser}
            logout={logout}
            tell={tell}
            onReady={() => setLoading(false)}
          />
        ) : (
          <Dashboard
            key={user.id}
            user={user}
            setUser={setUser}
            logout={logout}
            tell={tell}
            onReady={() => setLoading(false)}
          />
        )
      ) : (
        <div className={"public-site public-" + page}>
          <div className="scenery" aria-hidden="true" />
          <header className="site-header wrap">
            <button
              className="logo-button"
              aria-label={tr("Moneta home")}
              onClick={() => navigate("home")}
            >
              <Brand light />
            </button>
            <nav
              id="public-navigation"
              aria-label={tr("Main navigation")}
              className={mobileMenu ? "site-nav visible" : "site-nav"}
            >
              <button onClick={() => section("features")}>
                {tr("Features")}
              </button>
              <button onClick={() => section("how-it-works")}>
                {tr("How it works")}
              </button>
              <button onClick={() => section("faq")}>{tr("FAQs")}</button>
              <button
                className="public-mobile-login"
                onClick={() => {
                  setAuthMode("login");
                  location.hash = "/login";
                  navigate("auth");
                }}
              >
                {tr("Log in")}
              </button>
            </nav>
            <div className="header-actions">
              <DisplayControls />
              <button
                className="text-link"
                onClick={() => {
                  setAuthMode("login");
                  location.hash = "/login";
                  navigate("auth");
                }}
              >
                {tr("Log in")}
              </button>
              <button
                className="btn btn-cream btn-sm"
                onClick={() => {
                  setAuthMode("register");
                  location.hash = "/register";
                  navigate("auth");
                }}
              >
                {tr("Get started")}
              </button>
            </div>
            <button
              className="mobile-toggle"
              onClick={() => setMobileMenu(!mobileMenu)}
              aria-label={mobileMenu ? tr("Close menu") : tr("Open menu")}
              aria-expanded={mobileMenu}
              aria-controls="public-navigation"
            >
              {mobileMenu ? <X /> : <Menu />}
            </button>
          </header>
          {page === "auth" ? (
            <Auth
              mode={authMode}
              setMode={(mode) => {
                setAuthMode(mode);
                location.hash = "/" + mode;
              }}
              onBack={() => navigate("home")}
              onSuccess={(data) => {
                setLoading(true);
                setToken(data.token, data.remember);
                const landing = homeFor(data.user.role);
                location.hash = landing;
                setHash(landing);
                setUser(data.user);
                setPage("dashboard");
              }}
              tell={tell}
            />
          ) : page === "about" ? (
            <About
              onStart={() => {
                setAuthMode("register");
                location.hash = "/register";
                navigate("auth");
              }}
            />
          ) : page === "features" ? (
            <Features
              onStart={() => {
                setAuthMode("register");
                location.hash = "/register";
                navigate("auth");
              }}
            />
          ) : (
            <Welcome
              onStart={() => {
                setAuthMode("register");
                location.hash = "/register";
                navigate("auth");
              }}
              onExplore={() => section("features")}
              onFeatures={() => navigate("features")}
            />
          )}
          <Footer
            go={navigate}
            auth={(mode) => {
              setAuthMode(mode);
              location.hash = "/" + mode;
              navigate("auth");
            }}
          />
        </div>
      )}
    </>
  );
}
export default App;
