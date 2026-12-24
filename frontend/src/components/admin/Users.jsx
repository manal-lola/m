import { useState } from "react";
import { usePreferences } from "../../Preferences.jsx";
import { request } from "../../api";
import { useResource } from "./useResource.js";
import { ResourceState } from "./Common.jsx";
import { PageHeading } from "../Common.jsx";

export function AdminUsers({ user, setUser, tell }) {
  const { tr } = usePreferences();
  const resource = useResource("/admin/users");
  const [search, setSearch] = useState("");
  const [dialog, setDialog] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const accounts = (resource.data ?? []).filter((u) =>
    (u.name + " " + u.email)
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  async function open(account, mode) {
    setError("");
    setBusy(true);
    try {
      const latest = await request("/admin/users/" + account.id);
      setDialog({
        mode,
        original: latest,
        form: { name: latest.name, email: latest.email, role: latest.role },
      });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function update(account, body) {
    setBusy(true);
    setError("");
    try {
      const updated = await request("/admin/users/" + account.id, {
        method: "PATCH",
        body,
      });
      if (updated.id === user.id)
        setUser({ ...user, name: updated.name, email: updated.email });
      setDialog(null);
      resource.refresh();
      tell(tr("Account updated"));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function save(e) {
    e.preventDefault();
    if (busy) return;
    const { original, form } = dialog;
    if (
      (form.role !== original.role || form.email !== original.email) &&
      !window.confirm(
        tr("Confirm account access changes? Existing sessions may be revoked."),
      )
    )
      return;
    await update(original, form);
  }
  const change = (key, value) =>
    setDialog((d) => ({ ...d, form: { ...d.form, [key]: value } }));
  return (
    <>
      <PageHeading
        eyebrow={tr("ADMINISTRATION")}
        title={tr("Users")}
        description={tr("Search accounts, review details and manage access.")}
      />
      <section className="dash-card admin-table">
        <input
          className="account-search"
          type="search"
          aria-label={tr("Search by name or email")}
          placeholder={tr("Search by name or email")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {error && !dialog && <p role="alert">{error}</p>}
        <ResourceState resource={resource} />
        {resource.data && (
          <>
            {!accounts.length ? (
              <p role="status">{tr("No records found.")}</p>
            ) : (
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      {["Name", "Email", "Role", "Status", "Actions"].map(
                        (k) => (
                          <th key={k}>{tr(k)}</th>
                        ),
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {accounts.map((u) => (
                      <tr key={u.id}>
                        <td>
                          {u.name}
                          {u.id === user.id && (
                            <small className="admin-self"> ({tr("You")})</small>
                          )}
                        </td>
                        <td>{u.email}</td>
                        <td>
                          <span className="admin-role-chip">
                            {tr(u.role === "admin" ? "Admin" : "User")}
                          </span>
                        </td>
                        <td>{tr(u.active ? "Active" : "Blocked")}</td>
                        <td>
                          <div className="row-actions admin-actions">
                            <button
                              className="table-action"
                              disabled={busy}
                              onClick={() => open(u, "view")}
                            >
                              {tr("View")}
                            </button>
                            <button
                              className="table-action"
                              disabled={busy}
                              onClick={() => open(u, "edit")}
                            >
                              {tr("Edit")}
                            </button>
                            <button
                              className="table-action"
                              disabled={busy || u.id === user.id}
                              onClick={() => {
                                if (
                                  window.confirm(
                                    tr(
                                      u.active
                                        ? "Block this account and revoke its sessions?"
                                        : "Unblock this account?",
                                    ),
                                  )
                                )
                                  update(u, { active: !u.active });
                              }}
                            >
                              {tr(u.active ? "Block" : "Unblock")}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>
      {dialog && (
        <div className="modal-backdrop">
          <section
            className="modal record-detail"
            role="dialog"
            aria-modal="true"
            aria-label={tr(
              dialog.mode === "view" ? "Account details" : "Edit account",
            )}
          >
            {dialog.mode === "view" ? (
              <>
                <h2>{tr("Account details")}</h2>
                <dl>
                  {[
                    ["Name", dialog.original.name],
                    ["Email", dialog.original.email],
                    [
                      "Role",
                      tr(dialog.original.role === "admin" ? "Admin" : "User"),
                    ],
                    [
                      "Status",
                      tr(dialog.original.active ? "Active" : "Blocked"),
                    ],
                    ["Account ID", dialog.original.id],
                    ["Created", dialog.original.created_at],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <dt>{tr(k)}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
                <div className="modal-actions">
                  <button
                    className="btn btn-cancel"
                    onClick={() => setDialog(null)}
                  >
                    {tr("Close")}
                  </button>
                  <button
                    className="btn btn-dark"
                    onClick={() => setDialog((d) => ({ ...d, mode: "edit" }))}
                  >
                    {tr("Edit account")}
                  </button>
                </div>
              </>
            ) : (
              <form onSubmit={save}>
                <h2>{tr("Edit account")}</h2>
                <label>
                  {tr("Name")}
                  <input
                    required
                    minLength={2}
                    maxLength={50}
                    value={dialog.form.name}
                    onChange={(e) => change("name", e.target.value)}
                  />
                </label>
                <label>
                  {tr("Email")}
                  <input
                    type="email"
                    required
                    maxLength={100}
                    value={dialog.form.email}
                    onChange={(e) => change("email", e.target.value)}
                  />
                </label>
                <label>
                  {tr("Role")}
                  <select
                    aria-label={tr("Role")}
                    disabled={dialog.original.id === user.id}
                    value={dialog.form.role}
                    onChange={(e) => change("role", e.target.value)}
                  >
                    <option value="user">{tr("User")}</option>
                    <option value="admin">{tr("Administrator")}</option>
                  </select>
                </label>
                {error && <p role="alert">{error}</p>}
                <div className="modal-actions">
                  <button
                    type="button"
                    className="btn btn-cancel"
                    disabled={busy}
                    onClick={() => setDialog(null)}
                  >
                    {tr("Cancel")}
                  </button>
                  <button
                    type="submit"
                    className="btn btn-dark"
                    disabled={busy}
                  >
                    {tr("Save account")}
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      )}
    </>
  );
}
