/**
 * A tiny pushState router for three screens. `?now=` survives navigation, so
 * that a fixed clock doesn't change while someone clicks around.
 *
 * The examples zone serves Sprout at `/examples/sprout`. Routes, links and
 * `navigate()` take the app's own paths (`/plants`), and the browser's URLs add
 * this prefix.
 */
import { type MouseEvent, useSyncExternalStore } from "react";

import { examplePath } from "../../shared/paths";

export type Route =
  | { name: "today" }
  | { name: "plants" }
  | { name: "plant"; id: string }
  | { name: "missing" };

const BASE = examplePath("sprout");

/** The browser path for a path in the app: `/plants` is at `/examples/sprout/plants`, and `/` at `/examples/sprout`. */
const withBase = (path: string) => (path === "/" ? BASE : `${BASE}${path}`);

/** The app's path for a browser path: `/examples/sprout/plants/` is `/plants`, and `/examples/sprout` is `/`. */
function appPath(pathname: string): string {
  const path =
    pathname === BASE || pathname.startsWith(`${BASE}/`)
      ? pathname.slice(BASE.length)
      : pathname;
  return path.replace(/\/+$/, "") || "/";
}

function parse(pathname: string): Route {
  const path = appPath(pathname);
  if (path === "/") return { name: "today" };
  if (path === "/plants") return { name: "plants" };
  const match = /^\/plants\/([^/]+)$/.exec(path);
  if (match) return { name: "plant", id: decodeURIComponent(match[1]) };
  return { name: "missing" };
}

const listeners = new Set<() => void>();
let location = typeof window === "undefined" ? "/" : window.location.pathname;

function notify() {
  location = window.location.pathname;
  for (const listener of listeners) listener();
}

if (typeof window !== "undefined") window.addEventListener("popstate", notify);

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useRoute(): Route {
  const pathname = useSyncExternalStore(subscribe, () => location);
  return parse(pathname);
}

/** The browser URL for a path in the app, with the clock parameter carried over. */
export function hrefTo(path: string): string {
  const current = new URLSearchParams(window.location.search);
  const clock = current.get("now");
  const url = withBase(path);
  return clock ? `${url}?now=${encodeURIComponent(clock)}` : url;
}

export function navigate(path: string, { replace = false } = {}) {
  const url = hrefTo(path);
  if (replace) window.history.replaceState(null, "", url);
  else window.history.pushState(null, "", url);
  window.scrollTo(0, 0);
  notify();
}

/** Click handler for in-app anchors: keeps modifier clicks (new tab) working. */
export function onLinkClick(path: string) {
  return (event: MouseEvent<HTMLAnchorElement>) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    event.preventDefault();
    navigate(path);
  };
}

/** Reads `?open=` once, for states that should open on load (a sheet, a dialog). */
export function initialOpen(): string | null {
  if (typeof window === "undefined") return null;
  return new URLSearchParams(window.location.search).get("open");
}

/** Removes `?open=` once it has been used, so a reload doesn't reopen it. */
export function clearOpenParam() {
  const params = new URLSearchParams(window.location.search);
  if (!params.has("open")) return;
  params.delete("open");
  const query = params.toString();
  window.history.replaceState(
    null,
    "",
    `${window.location.pathname}${query ? `?${query}` : ""}`,
  );
}
