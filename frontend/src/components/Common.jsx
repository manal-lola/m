import { usePreferences } from "../Preferences.jsx";
import { Plus, Wallet, X, CalendarDays } from "lucide-react";
export function MonthPicker({ value, onChange, label }) {
  const { tr, lang } = usePreferences();
  label ??= tr("Select month");
  const [y, m] = value.split("-");
  const year = Number(y),
    now = new Date().getFullYear();
  const start = Math.min(now - 20, year),
    end = Math.max(now + 5, year);
  return (
    <div className="month-picker" role="group" aria-label={label}>
      <CalendarDays size={17} />
      <select
        aria-label={label + " " + tr("Month")}
        value={m}
        onChange={(e) => onChange(y + "-" + e.target.value)}
      >
        {Array.from({ length: 12 }, (_, i) => (
          <option key={i} value={String(i + 1).padStart(2, "0")}>
            {new Date(2020, i, 1).toLocaleString(lang, { month: "short" })}
          </option>
        ))}
      </select>
      <select
        aria-label={label + " " + tr("Year")}
        value={y}
        onChange={(e) => onChange(e.target.value + "-" + m)}
      >
        {Array.from({ length: end - start + 1 }, (_, i) => (
          <option key={i} value={start + i}>
            {start + i}
          </option>
        ))}
      </select>
    </div>
  );
}
export function Brand({ light = false }) {
  return (
    <span className={"brand " + (light ? "brand-light" : "")}>
      <span className="brand-mark">
        <Wallet size={21} />
      </span>
      moneta<span className="brand-dot">.</span>
    </span>
  );
}
export function Notice({ message, onClose }) {
  const { tr } = usePreferences();
  return (
    message && (
      <div className="notice">
        <span>{tr(message)}</span>
        <button onClick={onClose} aria-label={tr("Dismiss")}>
          <X size={15} />
        </button>
      </div>
    )
  );
}
export function PageHeading({ eyebrow, title, description, action }) {
  return (
    <div className="page-heading">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </div>
  );
}
export function Stat({ label, value, icon, kind, helper }) {
  return (
    <div className={"stat-card " + kind}>
      <div className="stat-top">
        <span>{label}</span>
        <span className="stat-icon">{icon}</span>
      </div>
      <strong>{value}</strong>
      <small>{helper}</small>
    </div>
  );
}
export function Empty({ text, action }) {
  const { tr } = usePreferences();
  return (
    <div className="empty">
      <span className="empty-symbol">
        <Wallet size={30} />
      </span>
      <p>{text}</p>
      {action && (
        <button className="btn btn-dark btn-sm" onClick={action}>
          {tr("Create budget")} <Plus size={15} />
        </button>
      )}
    </div>
  );
}
