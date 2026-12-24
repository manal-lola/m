import { usePreferences } from "../Preferences.jsx";
import { useEffect, useState, useRef } from "react";
import { ArrowRight, ArrowLeft, ShieldCheck, Eye, EyeOff } from "lucide-react";
import { request } from "../api";
export function Auth({ mode, setMode, onSuccess, onBack, tell }) {
  const { tr } = usePreferences();
  const [name, setName] = useState(""),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [busy, setBusy] = useState(false),
    [pageLoading, setPageLoading] = useState(true),
    [show, setShow] = useState(false),
    [remember, setRemember] = useState(false);
  useEffect(() => {
    setPageLoading(true);
    const timer = window.setTimeout(() => setPageLoading(false), 1200);
    return () => window.clearTimeout(timer);
  }, [mode]);
  const valid =
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) &&
    password.length >= 8 &&
    new TextEncoder().encode(password).length <= 72 &&
    (mode !== "register" || name.trim().length >= 2);
  async function submit(e) {
    e.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    const startedAt = Date.now();
    try {
      const data = await request(
        "/auth/" + (mode === "register" ? "register" : "login"),
        {
          method: "POST",
          body: {
            ...(mode === "register" ? { name } : {}),
            email,
            password,
            remember,
          },
        },
      );
      await new Promise((resolve) =>
        window.setTimeout(resolve, Math.max(0, 1000 - (Date.now() - startedAt))),
      );
      onSuccess({ ...data, remember });
    } catch (e) {
      tell(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth-layout wrap">
      <div className="auth-copy">
        <span className="eyebrow light">{tr("YOUR NEXT CHAPTER")}</span>
        <h1>
          {tr("Your money,")}
          <br />
          <em>{tr("your way.")}</em>
        </h1>
        <p>
          {tr("More confidence. Less complexity.")}
          <br />
          {tr("That's a feeling worth investing in.")}
        </p>
        <button className="back-link" onClick={onBack}>
          <ArrowLeft size={17} /> {tr("Back to home")}
        </button>
      </div>
      <div className={"auth-panel" + (busy ? " auth-busy" : "")} aria-busy={busy || pageLoading}>
        <div className="auth-panel-top">
          <span className="auth-symbol">
            m<span>•</span>
          </span>
          <span>{tr("YOUR MONEY SPACE")}</span>
        </div>
        <h2>
          {mode === "register"
            ? tr("Make yourself at home.")
            : tr("Welcome back.")}
        </h2>
        <p>
          {mode === "register"
            ? tr("It starts with one small step.")
            : tr("Let’s pick up where you left off.")}
        </p>
        <form className="auth-form" onSubmit={submit}>
          <fieldset className="auth-fields" disabled={busy}>
            <legend className="sr-only">{mode === "register" ? tr("Create account") : tr("Log in")}</legend>
          {mode === "register" && (
            <label>
              {tr("Full name")}
              <input
                required
                minLength={2}
                maxLength={50}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={tr("Your name")}
                autoComplete="name"
              />
            </label>
          )}
          <label>
            {tr("Email address")}
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
            />
          </label>
          <label>
            {tr("Password")}
            <div className="password-wrap">
              <input
                required
                type={show ? "text" : "password"}
                minLength={8}
                maxLength={72}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={tr("At least 8 characters")}
                autoComplete={
                  mode === "register" ? "new-password" : "current-password"
                }
              />
              <button
                type="button"
                aria-label={show ? tr("Hide password") : tr("Show password")}
                onClick={() => setShow(!show)}
              >
                {show ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </label>
          {mode === "register" && (
            <small className="password-strength">
              {password.length < 8
                ? tr("Use at least 8 characters")
                : password.length >= 12 && /[^a-zA-Z0-9]/.test(password)
                  ? tr("Strong length and variety")
                  : tr("Consider a longer unique password")}
            </small>
          )}
          <label className="remember">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
            />{" "}
            {tr("Remember me on this device")}
          </label>
          <button
            disabled={busy || !valid}
            className="btn btn-dark auth-submit"
            type="submit"
          >
            {busy ? <><span className="spin spin-sm auth-spinner" aria-hidden="true" />{tr("Please wait...")}</> : <>{mode === "register" ? tr("Create account") : tr("Log in")} <ArrowRight size={17} /></>}
          </button>
          </fieldset>
          {busy && (
            <div className="auth-submit-overlay" role="status" aria-live="polite">
              <span className="spin auth-submit-spinner" aria-hidden="true" />
              <strong>{tr(mode === "register" ? "Creating account..." : "Signing in...")}</strong>
            </div>
          )}
        </form>
        {pageLoading && !busy && (
          <div className="auth-page-loading" role="status" aria-label={tr("Loading sign-in…")}>
            <span className="spin auth-page-spinner" aria-hidden="true" />
          </div>
        )}
        <GoogleSignIn onSuccess={onSuccess} tell={tell} />
        <p className="auth-switch">
          {mode === "register"
            ? tr("Already have an account?")
            : tr("New around here?")}{" "}
          <button
            disabled={busy || pageLoading}
            onClick={() => setMode(mode === "register" ? "login" : "register")}
          >
            {mode === "register" ? tr("Log in") : tr("Create an account")}
          </button>
        </p>
        <div className="auth-security">
          <ShieldCheck size={16} />{" "}
          {tr("Your information stays private and secure.")}
        </div>
      </div>
    </main>
  );
}
function GoogleSignIn({ onSuccess, tell }) {
  const { tr } = usePreferences();
  const el = useRef(null),
    cb = useRef({ onSuccess, tell }),
    [status, setStatus] = useState("loading");
  cb.current = { onSuccess, tell };
  useEffect(() => {
    let alive = true;
    request("/auth/google/config")
      .then(async (cfg) => {
        if (!alive) return;
        if (!cfg.clientId) {
          setStatus("unconfigured");
          return;
        }
        if (!window.google?.accounts?.id) {
          await new Promise((resolve, reject) => {
            let script = document.querySelector("script[data-moneta-google]");
            if (!script) {
              script = document.createElement("script");
              script.src = "https://accounts.google.com/gsi/client";
              script.async = true;
              script.dataset.monetaGoogle = "true";
              document.head.appendChild(script);
            }
            script.addEventListener("load", resolve, { once: true });
            script.addEventListener("error", reject, { once: true });
            setTimeout(reject, 15000);
          });
        }
        if (!alive) return;
        window.google.accounts.id.initialize({
          client_id: cfg.clientId,
          nonce: cfg.nonce,
          callback: async (response) => {
            try {
              const data = await request("/auth/google", {
                method: "POST",
                body: { credential: response.credential, nonce: cfg.nonce },
              });
              cb.current.onSuccess(data);
            } catch (e) {
              cb.current.tell(e);
              setStatus("retry");
            }
          },
        });
        window.google.accounts.id.renderButton(el.current, {
          theme: "outline",
          size: "large",
          shape: "pill",
          text: "continue_with",
        });
        setStatus("ready");
      })
      .catch(() => {
        if (alive) setStatus("error");
      });
    return () => {
      alive = false;
    };
  }, []);
  return (
    <div className="google-auth">
      <div className="auth-divider">
        <span />
        {tr("or")}
        <span />
      </div>
      <div ref={el} />
      {status !== "ready" && (
        <>
          <button type="button" className="google-fallback" disabled>
            <svg width="18" height="18" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v4h5.5a4.8 4.8 0 0 1-2 3.1v2.6h3.4c2-1.8 2.9-4.5 2.9-7.7Z"
              />
              <path
                fill="#34A853"
                d="M12 22c2.7 0 5-1 6.7-2.6l-3.4-2.6c-.9.6-2.1 1-3.3 1a6 6 0 0 1-5.7-4.1H2.8v2.7A10 10 0 0 0 12 22Z"
              />
              <path
                fill="#FBBC05"
                d="M6.3 13.7a6 6 0 0 1 0-3.4V7.6H2.8a10 10 0 0 0 0 8.8Z"
              />
              <path
                fill="#EA4335"
                d="M12 6.2c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 2.8 7.6l3.5 2.7A6 6 0 0 1 12 6.2Z"
              />
            </svg>{" "}
            {tr("Continue with Google")}
          </button>
          <small>
            {status === "unconfigured"
              ? tr(
                  "Google sign-in will be enabled when the OAuth client is configured.",
                )
              : status === "loading"
                ? tr("Checking Google sign-in…")
                : tr("Google sign-in unavailable. Please reload or use email.")}
          </small>
        </>
      )}
    </div>
  );
}
