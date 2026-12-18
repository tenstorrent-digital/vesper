import {
  useSyncExternalStore,
  type AnchorHTMLAttributes,
  type MouseEvent,
} from "react";

import { examplePath } from "../../shared/paths";

/**
 * A tiny path router. Links keep the pinned clock (`?now=`), so that a demo
 * session is on the same date as you move around.
 *
 * The examples zone serves Sprout at `/examples/sprout`. Routes, links and
 * `navigate()` take the app's own paths (`/plants`), and the browser's URLs add
 * this prefix.
 */
const EVENT = "sprout:navigate";

const BASE = examplePath("sprout");

/** The browser path for a path in the app: `/plants` is at `/examples/sprout/plants`, and `/` at `/examples/sprout`. */
const withBase = (path: string) => (path === "/" ? BASE : `${BASE}${path}`);

/** The app's path for a browser path: `/examples/sprout/plants` is `/plants`, and `/examples/sprout` is `/`. */
function appPath(pathname: string): string {
  if (pathname === BASE || pathname.startsWith(`${BASE}/`))
    return pathname.slice(BASE.length) || "/";
  return pathname;
}

function snapshot() {
  return location.pathname + location.search;
}

function subscribe(listener: () => void) {
  addEventListener("popstate", listener);
  addEventListener(EVENT, listener);
  return () => {
    removeEventListener("popstate", listener);
    removeEventListener(EVENT, listener);
  };
}

export function useLocation(): { path: string; params: URLSearchParams } {
  const href = useSyncExternalStore(subscribe, snapshot);
  const url = new URL(href, location.origin);
  return { path: appPath(url.pathname), params: url.searchParams };
}

export function withSession(to: string): string {
  const url = new URL(to, location.origin);
  url.pathname = withBase(url.pathname);
  const current = new URLSearchParams(location.search);
  const pinned = current.get("now");
  if (pinned && !url.searchParams.has("now"))
    url.searchParams.set("now", pinned);
  return url.pathname + url.search;
}

export function navigate(
  to: string,
  {
    replace = false,
    scroll = true,
  }: { replace?: boolean; scroll?: boolean } = {},
) {
  const target = withSession(to);
  if (replace) history.replaceState(null, "", target);
  else history.pushState(null, "", target);
  dispatchEvent(new Event(EVENT));
  if (scroll) scrollTo(0, 0);
}

/** Change query parameters on the current page without a new history entry. */
export function setParams(changes: Record<string, string | null>) {
  const url = new URL(location.href);
  for (const [key, value] of Object.entries(changes)) {
    if (value === null) url.searchParams.delete(key);
    else url.searchParams.set(key, value);
  }
  history.replaceState(null, "", url.pathname + url.search);
  dispatchEvent(new Event(EVENT));
}

export function onLinkClick(to: string) {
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
    navigate(to);
  };
}

export function Link({
  to,
  onClick,
  children,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) {
  return (
    <a
      {...props}
      href={withSession(to)}
      onClick={(event: MouseEvent<HTMLAnchorElement>) => {
        onClick?.(event);
        onLinkClick(to)(event);
      }}
    >
      {children}
    </a>
  );
}
