import { useEffect, useState } from "react";

export function buildQuery(params) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "" && v !== "all") qs.set(k, v);
  }
  const s = qs.toString();
  return s ? `?${s}` : "";
}

/**
 * Fetches `/api${path}` and refetches whenever the path changes.
 * Keeps the previous data while loading so charts don't flash empty.
 */
export function useApi(path) {
  const [state, setState] = useState({ data: null, loading: true, error: null });

  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    setState((s) => ({ ...s, loading: true, error: null }));

    fetch(`/api${path}`, { signal: controller.signal })
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body.error || "Request failed");
        setState({ data: body, loading: false, error: null });
      })
      .catch((err) => {
        if (err.name !== "AbortError") setState((s) => ({ ...s, loading: false, error: err.message }));
      });

    return () => controller.abort();
  }, [path]);

  return state;
}
