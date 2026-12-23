import { usePreferences } from "../Preferences.jsx";
import { ArrowUpRight, ArrowDownLeft, Wallet, PieChart } from "lucide-react";
import { Brand } from "../components/Common.jsx";
function FeatureCard({ icon, number, title, text }) {
  return (
    <article className="feature-card">
      <div className="feature-top">
        <span className="feature-icon">{icon}</span>
      </div>
      <h3>{title}</h3>
      <p>{text}</p>
    </article>
  );
}
export function Features({ onStart }) {
  const { tr } = usePreferences();
  return (
    <main className="subpage wrap">
      <span className="eyebrow light">{tr("WHAT YOU CAN DO")}</span>
      <h1>
        {tr("Everyday finances,")}
        <br />
        <em>{tr("beautifully simplified.")}</em>
      </h1>
      <p className="sublead">
        {tr("Build better habits one good decision at a time.")}
      </p>
      <div className="subcards">
        <FeatureCard
          icon={<ArrowDownLeft />}
          number="01"
          title={tr("Track transactions")}
          text={tr(
            "Add income and expenses, search records, and see precisely where money goes.",
          )}
        />
        <FeatureCard
          icon={<Wallet />}
          number="02"
          title={tr("Create budgets")}
          text={tr(
            "Plan monthly spending across the categories that matter to you.",
          )}
        />
        <FeatureCard
          icon={<PieChart />}
          number="03"
          title={tr("Understand patterns")}
          text={tr(
            "Follow your monthly trends and category breakdowns without manual calculations.",
          )}
        />
      </div>
      <button className="btn btn-light" onClick={onStart}>
        {tr("Start tracking")} <ArrowUpRight size={17} />
      </button>
    </main>
  );
}
export function About({ onStart }) {
  const { tr } = usePreferences();
  return (
    <main className="subpage wrap">
      <span className="eyebrow light">{tr("OUR PURPOSE")}</span>
      <h1>
        {tr("Make space for")}
        <br />
        <em>{tr("what matters.")}</em>
      </h1>
      <div className="about-grid">
        <div>
          <p className="sublead">
            {tr("We believe clarity with money creates freedom in life.")}
          </p>
          <button className="btn btn-light" onClick={onStart}>
            {tr("Make your first move")} <ArrowUpRight size={17} />
          </button>
        </div>
        <div className="about-note">
          <h3>{tr("Small steps. Big possibilities.")}</h3>
          <p>
            {tr(
              "Moneta is a personal finance and budget tracking app designed to make spending, saving, and planning feel more approachable. It helps you stay aware of your money through simple tools and thoughtful design.",
            )}
          </p>
          <p>
            {tr(
              "Created as the T-06 Software Project Training project, with a focus on accessible, practical everyday finance.",
            )}
          </p>
        </div>
      </div>
    </main>
  );
}
export function Footer({ go, auth }) {
  const { tr } = usePreferences();
  return (
    <footer className="site-footer">
      <div className="wrap footer-main">
        <div>
          <Brand light />
          <p>
            {tr("Feel good about your finances.")}
            <br />
            {tr("Live well, spend thoughtfully.")}
          </p>
        </div>
        <div className="footer-links">
          <div>
            <strong>{tr("Explore")}</strong>
            <button onClick={() => go("home")}>{tr("Home")}</button>
            <button onClick={() => go("features")}>{tr("Features")}</button>
            <button onClick={() => go("about")}>{tr("About us")}</button>
          </div>
          <div>
            <strong>{tr("Account")}</strong>
            <button onClick={() => auth("login")}>{tr("Log in")}</button>
            <button onClick={() => auth("register")}>
              {tr("Get started")}
            </button>
          </div>
        </div>
      </div>
      <div className="wrap footer-bottom">
        <span>
          © {new Date().getFullYear()}{" "}
          {tr("Moneta. Made for intentional living.")}
        </span>
        <span>{tr("PERSONAL FINANCE, REIMAGINED.")}</span>
      </div>
    </footer>
  );
}
