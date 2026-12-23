import { useEffect, useState } from "react";
import { request } from "../../api";

export function useResource(path) {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState({
    path: null,
    revision: -1,
    data: null,
    error: "",
  });
  useEffect(() => {
    let current = true;
    request(path)
      .then((data) => {
        if (current) setState({ path, revision, data, error: "" });
      })
      .catch((error) => {
        if (current)
          setState({ path, revision, data: null, error: error.message });
      });
    return () => {
      current = false;
    };
  }, [path, revision]);
  const loading = state.path !== path || state.revision !== revision;
  return {
    data: loading ? null : state.data,
    error: loading ? "" : state.error,
    loading,
    refresh: () => setRevision((n) => n + 1),
  };
}
