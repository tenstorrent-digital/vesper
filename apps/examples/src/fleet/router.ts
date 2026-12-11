import { useSyncExternalStore } from "react";

/**
 * Tiny hash router: `#/nodes/yyz-r1-n04?tab=events`. Hash routing keeps every
 * screen addressable without server config.
 */
export type Route = {
  path: string;
  segments: string[];
  params: URLSearchParams;
};

const EVENT = "fleet:navigate";

const read = () => window.location.hash.replace(/^#/, "") || "/";

const subscribe = (listener: () => void) => {
  window.addEventListener("hashchange", listener);
  window.addEventListener(EVENT, listener);
  return () => {
    window.removeEventListener("hashchange", listener);
    window.removeEventListener(EVENT, listener);
  };
};

export function parseRoute(raw: string): Route {
  const [path, query = ""] = raw.split("?");
  return {
    path,
    segments: path.split("/").filter(Boolean).map(decodeURIComponent),
    params: new URLSearchParams(query),
  };
}

export function useRoute(): Route {
  const raw = useSyncExternalStore(subscribe, read);
  return parseRoute(raw);
}

export const href = (
  path: string,
  params?: Record<string, string | null | undefined>,
) => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value !== null && value !== undefined && value !== "")
      search.set(key, value);
  }
  const qs = search.toString();
  return `#${path}${qs ? `?${qs}` : ""}`;
};

/** Navigate, adding a history entry. */
export function navigate(to: string) {
  window.location.hash = to.replace(/^#/, "");
}

/**
 * Click handler for whole-row targets: honours Cmd/Ctrl/Shift/middle-click like
 * a real link would, otherwise navigates in place.
 */
export function openFromRow(
  e: { metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; button?: number },
  to: string,
) {
  const hash = to.startsWith("#") ? to : `#${to}`;
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) {
    window.open(hash, "_blank", "noopener");
    return;
  }
  navigate(hash);
}

/** Update the current URL in place (filters, sort) without a history entry. */
export function replaceParams(
  updates: Record<string, string | null | undefined>,
) {
  const route = parseRoute(read());
  for (const [key, value] of Object.entries(updates)) {
    if (value === null || value === undefined || value === "")
      route.params.delete(key);
    else route.params.set(key, value);
  }
  const qs = route.params.toString();
  window.history.replaceState(null, "", `#${route.path}${qs ? `?${qs}` : ""}`);
  window.dispatchEvent(new Event(EVENT));
}
