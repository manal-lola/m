import { usePreferences } from "../../Preferences.jsx";
export function ResourceState({ resource }) {
  const { tr } = usePreferences();
  if (resource.loading) return <div className="resource-loading" role="status"><span className="spin spin-sm" aria-hidden="true" />{tr("Loading…")}</div>;
  if (resource.error)
    return (
      <div role="alert" className="dash-card">
        <p>{resource.error}</p>
        <button className="btn btn-dark btn-sm" onClick={resource.refresh}>
          {tr("Retry")}
        </button>
      </div>
    );
  return null;
}
export function Pagination({ result, onPage }) {
  const { tr } = usePreferences();
  if (!result || result.totalPages <= 1) return null;
  return (
    <nav className="admin-pagination" aria-label={tr("Pagination")}>
      <button
        className="btn btn-cancel btn-sm"
        disabled={result.page <= 1}
        onClick={() => onPage(result.page - 1)}
      >
        {tr("Previous")}
      </button>
      <span>
        {tr("Page")} {result.page} / {result.totalPages}
      </span>
      <button
        className="btn btn-cancel btn-sm"
        disabled={result.page >= result.totalPages}
        onClick={() => onPage(result.page + 1)}
      >
        {tr("Next")}
      </button>
    </nav>
  );
}
