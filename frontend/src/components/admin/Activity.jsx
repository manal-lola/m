import { useState } from "react";
import { usePreferences } from "../../Preferences.jsx";
import { PageHeading } from "../Common.jsx";
import { useResource } from "./useResource.js";
import { ResourceState, Pagination } from "./Common.jsx";

function describe(action, tr) {
  const [kind, a, b, c] = action.split(":");
  if (kind === "admin_user_view") return [tr("Viewed account"), "#" + a];
  if (kind === "admin_user_update")
    return [tr("Updated account"), "#" + a + " · " + b];
  if (kind === "admin_update") return [tr("Updated account"), "#" + a];
  const labels = {
    admin_record_view: "Viewed record",
    admin_record_update: "Edited record",
    admin_record_delete: "Deleted record",
  };
  return [
    tr(labels[kind] || kind),
    tr(a || "") + " #" + c + " · " + tr("Owner") + " #" + b,
  ];
}
export function AdminActivity() {
  const { tr } = usePreferences();
  const [page, setPage] = useState(1);
  const resource = useResource("/admin/activity?page=" + page + "&pageSize=20");
  return (
    <>
      <PageHeading
        eyebrow={tr("ADMINISTRATION")}
        title={tr("Activity log")}
        description={tr("Review administrator account and record actions.")}
      />
      <section className="dash-card admin-table">
        <ResourceState resource={resource} />
        {resource.data && (
          <>
            {!resource.data.items.length ? (
              <p role="status">{tr("No activity yet.")}</p>
            ) : (
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      {["Time (UTC)", "Administrator", "Action", "Target"].map(
                        (k) => (
                          <th key={k}>{tr(k)}</th>
                        ),
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {resource.data.items.map((item) => {
                      const [action, target] = describe(item.action, tr);
                      return (
                        <tr key={item.id}>
                          <td>{item.created_at}</td>
                          <td>
                            {item.actor_name} #{item.actor_id}
                          </td>
                          <td>{action}</td>
                          <td>{target}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <Pagination result={resource.data} onPage={setPage} />
          </>
        )}
      </section>
    </>
  );
}
