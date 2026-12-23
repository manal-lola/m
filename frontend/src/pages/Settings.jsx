import { LanguagePicker, usePreferences } from "../Preferences.jsx";
import { useEffect, useState } from "react";
import {
  Check,
  LockKeyhole,
  LogOut,
  ShieldCheck,
  SlidersHorizontal,
  Moon,
  Sun,
  Settings,
} from "lucide-react";
import { request } from "../api";
import { PageHeading } from "../components/Common.jsx";
export function SettingsPage({
  user,
  setUser,
  dark,
  setDark,
  hidden,
  setHidden,
  tell,
  logout,
}) {
  const { tr } = usePreferences();

  const [name, setName] = useState(user.name),
    [saving, setSaving] = useState(false),
    [status, setStatus] = useState(null);
  useEffect(() => {
    setName(user.name);
    setStatus(null);
  }, [user.id]);
  async function save(e) {
    e.preventDefault();
    const next = name.trim();
    if (next.length < 2) {
      setStatus({ ok: false, text: tr("Enter at least two characters.") });
      return;
    }
    setSaving(true);
    setStatus(null);
    try {
      const d = await request("/auth/me", {
        method: "PATCH",
        body: { name: next },
      });
      if (!d?.user?.id)
        throw Error(tr("The server returned an invalid account."));
      setUser(d.user);
      setName(d.user.name);
      setStatus({ ok: true, text: tr("Profile saved successfully.") });
      tell(tr("Profile saved successfully."));
    } catch (e) {
      setStatus({ ok: false, text: e.message });
    } finally {
      setSaving(false);
    }
  }
  return (
    <>
      <PageHeading
        eyebrow={tr("YOUR ACCOUNT")}
        title={tr("Settings")}
        description={tr(
          "Manage your personal details, appearance and account security.",
        )}
      />
      <div className="settings-layout">
        <form className="dash-card settings-card" onSubmit={save}>
          <div className="settings-title">
            <span className="settings-avatar">
              {(user.name || "?").slice(0, 1).toUpperCase()}
            </span>
            <div>
              <h3>{tr("Personal information")}</h3>
              <p>{tr("Your profile and sign-in identity.")}</p>
            </div>
          </div>
          <label htmlFor="profile-name">{tr("Display name")}</label>
          <input
            id="profile-name"
            required
            minLength={2}
            maxLength={50}
            autoComplete="name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setStatus(null);
            }}
          />
          <label htmlFor="profile-email">{tr("Email address")}</label>
          <input
            id="profile-email"
            type="email"
            value={user.email}
            readOnly
            aria-describedby="email-help"
          />
          <small id="email-help" className="settings-hint">
            {tr(
              "This is your sign-in email. It cannot be changed from this form.",
            )}
          </small>
          <div className="settings-save">
            <button
              className="btn btn-dark"
              type="submit"
              disabled={
                saving || name.trim() === user.name || name.trim().length < 2
              }
            >
              {saving ? tr("Saving…") : tr("Save profile")} <Check size={16} />
            </button>
            <button
              type="button"
              className="settings-reset"
              disabled={saving || name === user.name}
              onClick={() => {
                setName(user.name);
                setStatus(null);
              }}
            >
              {tr("Cancel changes")}
            </button>
          </div>
          {status && (
            <p
              className={"settings-feedback " + (status.ok ? "ok" : "error")}
              role={status.ok ? "status" : "alert"}
            >
              {status.text}
            </p>
          )}
        </form>
        <section className="dash-card settings-card">
          <div className="settings-title">
            <span className="settings-icon">
              <SlidersHorizontal size={23} />
            </span>
            <div>
              <h3>{tr("Preferences")}</h3>
              <p>{tr("Make Moneta feel like your own.")}</p>
            </div>
          </div>
          <div className="settings-preference">
            <strong>{tr("Language")}</strong>
            <LanguagePicker />
          </div>
          <div className="settings-preference">
            <div>
              <strong>{tr("Appearance")}</strong>
              <small>{tr("Choose your preferred theme.")}</small>
            </div>
            <div
              className="theme-options"
              role="group"
              aria-label={tr("Appearance")}
            >
              <button
                type="button"
                aria-pressed={!dark}
                onClick={() => setDark(false)}
              >
                <Sun size={16} /> {tr("Light")}
              </button>
              <button
                type="button"
                aria-pressed={dark}
                onClick={() => setDark(true)}
              >
                <Moon size={16} /> {tr("Dark")}
              </button>
            </div>
          </div>
          <div className="settings-preference">
            <div>
              <strong>{tr("Hide balance")}</strong>
              <small>{tr("Mask your dashboard balance on this device.")}</small>
            </div>
            <button
              className={"settings-toggle " + (hidden ? "on" : "")}
              type="button"
              role="switch"
              aria-label={tr("Hide balance")}
              aria-checked={hidden}
              onClick={() => setHidden(!hidden)}
            >
              <span />
            </button>
          </div>
          <div className="settings-preference">
            <div>
              <strong>{tr("Account type")}</strong>
              <small>
                {user.role === "admin"
                  ? tr("Administrator")
                  : tr("Personal account")}
              </small>
            </div>
            <ShieldCheck size={21} />
          </div>
          <small className="settings-hint">
            {tr(
              "Appearance and privacy preferences are saved on this device automatically.",
            )}
          </small>
        </section>
        <PasswordSettings tell={tell} />
        <section className="dash-card settings-card">
          <div className="settings-title">
            <span className="settings-icon">
              <LogOut size={22} />
            </span>
            <div>
              <h3>{tr("Session")}</h3>
              <p>{tr("Sign out safely when you are finished.")}</p>
            </div>
          </div>
          <button type="button" className="btn btn-dark" onClick={logout}>
            {tr("Sign out")} <LogOut size={17} />
          </button>
        </section>
      </div>
    </>
  );
}
function PasswordSettings({ tell }) {
  const { tr } = usePreferences();
  const [old, setOld] = useState(""),
    [next, setNext] = useState(""),
    [confirm, setConfirm] = useState(""),
    [show, setShow] = useState(false),
    [busy, setBusy] = useState(false),
    [status, setStatus] = useState(null);
  const valid =
    next.length >= 12 &&
    new TextEncoder().encode(next).length <= 72 &&
    next === confirm &&
    next !== old;
  async function save(e) {
    e.preventDefault();
    if (!valid || !old) {
      setStatus({
        ok: false,
        text: tr(
          "Enter your current password and matching new passwords (12+ characters, maximum 72 UTF-8 bytes).",
        ),
      });
      return;
    }
    setBusy(true);
    setStatus(null);
    try {
      await request("/auth/password", {
        method: "PATCH",
        body: { currentPassword: old, newPassword: next },
      });
      setOld("");
      setNext("");
      setConfirm("");
      setStatus({
        ok: true,
        text: tr("Password updated. Other sessions have been signed out."),
      });
      tell(tr("Password updated successfully."));
    } catch (e) {
      setStatus({ ok: false, text: e.message });
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="dash-card settings-card password-settings" onSubmit={save}>
      <div className="settings-title">
        <span className="settings-icon">
          <LockKeyhole size={22} />
        </span>
        <div>
          <h3>{tr("Security")}</h3>
          <p>{tr("Update your password and protect your account.")}</p>
        </div>
      </div>
      <label htmlFor="old-pass">{tr("Current password")}</label>
      <input
        id="old-pass"
        type={show ? "text" : "password"}
        required
        autoComplete="current-password"
        value={old}
        onChange={(e) => {
          setOld(e.target.value);
          setStatus(null);
        }}
      />
      <label htmlFor="new-pass">{tr("New password")}</label>
      <input
        id="new-pass"
        type={show ? "text" : "password"}
        minLength={12}
        required
        autoComplete="new-password"
        value={next}
        onChange={(e) => {
          setNext(e.target.value);
          setStatus(null);
        }}
      />
      <small className="settings-hint">
        {tr("At least 12 characters, maximum 72 UTF-8 bytes.")}
      </small>
      <label htmlFor="confirm-pass">{tr("Confirm new password")}</label>
      <input
        id="confirm-pass"
        type={show ? "text" : "password"}
        required
        autoComplete="new-password"
        value={confirm}
        onChange={(e) => {
          setConfirm(e.target.value);
          setStatus(null);
        }}
      />
      {confirm && next !== confirm && (
        <small className="settings-feedback error">
          {tr("Passwords do not match.")}
        </small>
      )}
      <label className="settings-show">
        <input
          type="checkbox"
          checked={show}
          onChange={(e) => setShow(e.target.checked)}
        />{" "}
        {tr("Show passwords")}
      </label>
      <button
        type="submit"
        className="btn btn-dark"
        disabled={busy || !old || !valid}
      >
        {busy ? tr("Updating…") : tr("Update password")}{" "}
        <LockKeyhole size={16} />
      </button>
      {status && (
        <p
          className={"settings-feedback " + (status.ok ? "ok" : "error")}
          role={status.ok ? "status" : "alert"}
        >
          {status.text}
        </p>
      )}
    </form>
  );
}
