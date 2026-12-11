import { useSyncExternalStore } from "react";

export const VIEWS = [
  "queue",
  "mine",
  "unassigned",
  "waiting",
  "snoozed",
  "closed",
] as const;
export type ViewId = (typeof VIEWS)[number];

export type Route =
  | { page: "inbox"; view: ViewId; id: string | null }
  | { page: "health" };

/** Triage runs at `/triage/` in the examples app, and every path in it starts there */
const BASE = "/triage";

/** a path in the app as a URL path: `appPath("/health")` is `/triage/health` */
export function appPath(path: string) {
  return `${BASE}${path}`;
}

export const HEALTH_PATH = appPath("/health");

/** the app's part of a URL path: `/triage/queue/c-1042` is `/queue/c-1042` */
function inApp(pathname: string) {
  return pathname === BASE || pathname.startsWith(`${BASE}/`)
    ? pathname.slice(BASE.length) || "/"
    : pathname;
}

/** the app's home, `/triage/`, which opens the queue */
export function isHome(pathname: string) {
  return inApp(pathname) === "/";
}

function isView(name: string | undefined): name is ViewId {
  return VIEWS.some((view) => view === name);
}

function parse(pathname: string): Route {
  const [first, second] = inApp(pathname).split("/").filter(Boolean);
  if (first === "health") return { page: "health" };
  const view = isView(first) ? first : "queue";
  return { page: "inbox", view, id: second ?? null };
}

const listeners = new Set<() => void>();
let path = window.location.pathname;
let route = parse(path);

function update() {
  if (window.location.pathname === path) return;
  path = window.location.pathname;
  route = parse(path);
  for (const listener of listeners) listener();
}

window.addEventListener("popstate", update);

/** go to a URL path in the app, such as `inboxPath("queue")` or `HEALTH_PATH` */
export function navigate(to: string, options: { replace?: boolean } = {}) {
  if (to === window.location.pathname) return;
  if (options.replace) window.history.replaceState(null, "", to);
  else window.history.pushState(null, "", to);
  update();
}

export function useRoute(): Route {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => route,
    () => route,
  );
}

export function inboxPath(view: ViewId, id?: string | null) {
  return appPath(id ? `/${view}/${id}` : `/${view}`);
}
