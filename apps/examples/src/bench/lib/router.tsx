import {
  useSyncExternalStore,
  type AnchorHTMLAttributes,
  type MouseEvent,
} from "react";

import { examplePath } from "../../shared/paths";

/*
 * The app runs at /examples/bench in this zone. Its routes are app paths ("/",
 * "/models/qwen-2.5-72b", "/compare?models=…"): the router adds the base when
 * it writes a URL, and removes it when it reads one.
 */
const BASE = examplePath("bench");

/** the URL of an app path: "/frontier" is at "/examples/bench/frontier", and "/?task=code" at "/examples/bench?task=code" */
export const withBase = (path: string) => {
  if (!path.startsWith("/")) return path;
  // drop the home's trailing slash, also before a query or a hash
  return /^\/([?#]|$)/.test(path)
    ? `${BASE}${path.slice(1)}`
    : `${BASE}${path}`;
};

/** a URL path as the app path it shows: "/examples/bench/frontier" is "/frontier" */
const withoutBase = (pathname: string) =>
  pathname === BASE || pathname.startsWith(`${BASE}/`)
    ? pathname.slice(BASE.length) || "/"
    : pathname;

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

if (typeof window !== "undefined") {
  window.addEventListener("popstate", notify);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const getHref = () => window.location.pathname + window.location.search;

export function useLocation() {
  const href = useSyncExternalStore(subscribe, getHref, () => "/");
  const url = new URL(href, "http://x");
  return { path: withoutBase(url.pathname), params: url.searchParams };
}

export function navigate(to: string, { replace = false } = {}) {
  const href = withBase(to);
  if (href === getHref()) return;
  if (replace) window.history.replaceState(null, "", href);
  else window.history.pushState(null, "", href);
  notify();
  if (!replace) window.scrollTo(0, 0);
}

/** update some query params in place, and leave the others as they are */
export function setParams(update: Record<string, string | null>) {
  const url = new URL(window.location.href);
  for (const [key, value] of Object.entries(update)) {
    if (value === null || value === "") url.searchParams.delete(key);
    else url.searchParams.set(key, value);
  }
  navigate(withoutBase(url.pathname) + url.search, { replace: true });
}

export function onLinkClick(event: MouseEvent<HTMLElement>, href: string) {
  if (event.defaultPrevented || event.button !== 0) return;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  navigate(href);
}

export function Link({
  href,
  onClick,
  children,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return (
    <a
      href={withBase(href)}
      onClick={(event) => {
        onClick?.(event);
        onLinkClick(event, href);
      }}
      {...props}
    >
      {children}
    </a>
  );
}

/** a link that keeps the selected task and model filters */
export function withLens(
  path: string,
  params: URLSearchParams = new URL(window.location.href).searchParams,
): string {
  const keep = new URLSearchParams();
  for (const key of ["task", "size", "license", "pinned"]) {
    const value = params.get(key);
    if (value) keep.set(key, value);
  }
  const q = keep.toString().replace(/%2C/g, ",");
  return q ? `${path}?${q}` : path;
}
