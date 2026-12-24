import { useEffect, useState } from "react";
import { usePreferences } from "../../Preferences.jsx";
import { request } from "../../api";
import { fmt, monthNow } from "../../utils/format.js";
import { RecordDetail, RecordModal } from "../Records.jsx";
import { PageHeading } from "../Common.jsx";
import { ResourceState, Pagination } from "./Common.jsx";
import { useResource } from "./useResource.js";
import { CategoryIcon } from "../CategoryIcon.jsx";

const types = [
  ["transactions", "Transactions"],
  ["budgets", "Budgets"],
  ["categories", "Categories"],
  ["goals", "Savings goals"],
];
export function AdminContent({ tell }) {
  const { tr } = usePreferences();
  const [type, setType] = useState("transactions");
  const [owner, setOwner] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState(null);
  const [editor, setEditor] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const owners = useResource("/admin/users");
  const params = new URLSearchParams({
    page: String(page),
    pageSize: "12",
    search,
  });
  if (owner) params.set("owner", owner);
  const resource = useResource("/admin/records/" + type + "?" + params);
  const data = resource.data;
  useEffect(() => {
    if (data && page > Math.max(1, data.totalPages))
      setPage(Math.max(1, data.totalPages));
  }, [data, page]);
  const baseFor = (row) => "/admin/users/" + row.user_id;
  const rowName = (row) =>
    row.title ?? row.name ?? row.category ?? "#" + row.id;
  const ownerLabel = (row) => row.owner_name + " · " + row.owner_email;
  async function view(row) {
    setBusy(true);
    setError("");
    try {
      const item = await request(baseFor(row) + "/" + type + "/" + row.id);
      setDetail({ type, item, owner: ownerLabel(row), row });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function edit(row) {
    setBusy(true);
    setError("");
    try {
      const [item, cats] = await Promise.all([
        request(baseFor(row) + "/" + type + "/" + row.id),
        request(baseFor(row) + "/categories"),
      ]);
      setDetail(null);
      setEditor({
        modal: { type, item, owner: ownerLabel(row) },
        categories: cats,
        basePath: baseFor(row),
      });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function remove(row) {
    const msg =
      type === "categories"
        ? tr(
            "Delete this category? Related budgets will be deleted and transactions become uncategorized.",
          )
        : tr("Delete this record? This cannot be undone.");
    if (
      !window.confirm(
        msg + "\n" + tr("Owner") + ": " + ownerLabel(row) + "\n" + rowName(row),
      )
    )
      return;
    setBusy(true);
    setError("");
    try {
      await request(baseFor(row) + "/" + type + "/" + row.id, {
        method: "DELETE",
      });
      resource.refresh();
      tell(tr("Record deleted"));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageHeading
        eyebrow={tr("ADMINISTRATION")}
        title={tr("Content")}
        description={tr(
          "Review and manage financial records across all accounts.",
        )}
      />
      <section className="dash-card admin-table">
        <div className="admin-tabs" role="group" aria-label={tr("Record type")}>
          {types.map(([value, label]) => (
            <button
              key={value}
              disabled={busy}
              className={
                type === value ? "btn btn-dark btn-sm" : "btn btn-cancel btn-sm"
              }
              aria-pressed={type === value}
              onClick={() => {
                setType(value);
                setPage(1);
                setError("");
              }}
            >
              {tr(label)}
            </button>
          ))}
        </div>
        <div className="admin-filters">
          <label>
            {tr("Owner")}
            <select
              disabled={busy}
              aria-label={tr("Filter by owner")}
              value={owner}
              onChange={(e) => {
                setOwner(e.target.value);
                setPage(1);
              }}
            >
              <option value="">{tr("All accounts")}</option>
              {(owners.data ?? []).map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} · {u.email}
                </option>
              ))}
            </select>
          </label>
          <label>
            {tr("Search records")}
            <input
              type="search"
              aria-label={tr("Search records")}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </label>
        </div>
        <ResourceState resource={owners} />
        <ResourceState resource={resource} />
        {error && <p role="alert">{error}</p>}
        {data && (
          <>
            <p className="admin-result-count">
              {data.total} {tr("records")}
            </p>
            {data.items.length === 0 ? (
              <p role="status">{tr("No records found.")}</p>
            ) : (
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      {["Record", "Owner", "Details", "Amount", "Actions"].map(
                        (k) => (
                          <th key={k}>{tr(k)}</th>
                        ),
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((row) => (
                      <tr key={row.id}>
                        <td>
                          <button
                            className="record-link"
                            disabled={busy}
                            onClick={() => view(row)}
                          >
                            {type === "categories" && <CategoryIcon name={row.name} />} {rowName(row)}
                          </button>
                        </td>
                        <td>
                          <div className="admin-owner">
                            <strong>{row.owner_name}</strong>
                            <small>{row.owner_email}</small>
                          </div>
                        </td>
                        <td>
                          {type === "goals"
                            ? row.target_date || "—"
                            : (row.date ??
                              row.month ??
                              tr(row.kind === "income" ? "Income" : "Expense"))}
                        </td>
                        <td>
                          {type === "goals"
                            ? fmt(row.saved_cents) +
                              " / " +
                              fmt(row.target_cents)
                            : row.amount_cents != null
                              ? fmt(row.amount_cents)
                              : "—"}
                        </td>
                        <td>
                          <div className="row-actions admin-actions">
                            <button
                              className="table-action"
                              disabled={busy}
                              onClick={() => view(row)}
                            >
                              {tr("View")}
                            </button>
                            <button
                              className="table-action"
                              disabled={busy}
                              onClick={() => edit(row)}
                            >
                              {tr("Edit")}
                            </button>
                            <button
                              className="table-action admin-delete"
                              disabled={busy}
                              onClick={() => remove(row)}
                            >
                              {tr("Delete")}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <Pagination result={data} onPage={setPage} />
          </>
        )}
      </section>
      {detail && (
        <RecordDetail
          detail={detail}
          busy={busy}
          close={() => setDetail(null)}
          edit={() => edit(detail.row)}
        />
      )}
      {editor && (
        <RecordModal
          {...editor}
          month={monthNow()}
          confirmSave
          close={() => setEditor(null)}
          saved={() => {
            setEditor(null);
            resource.refresh();
            tell(tr("Changes saved successfully."));
          }}
          tell={tell}
        />
      )}
    </>
  );
}
