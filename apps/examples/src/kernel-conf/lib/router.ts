import {
  type AnchorHTMLAttributes,
  type MouseEvent,
  useCallback,
  useSyncExternalStore,
} from "react";

import { examplePath } from "../../shared/paths";

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

if (typeof window !== "undefined") {
  window.addEventListener("popstate", emit);
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const getHref = () => window.location.pathname + window.location.search;

/**
 * The examples zone serves Kernel Conf at `/examples/kernel-conf`. Routes, links
 * and `navigate()` take the app's own paths (`/schedule`), and the browser's
 * URLs add this prefix.
 */
const BASE = examplePath("kernel-conf");

/** The browser URL for a path in the app: `/schedule` is at `/examples/kernel-conf/schedule`, and `/?talk=` at `/examples/kernel-conf?talk=`. */
export const withBase = (to: string) => {
  if (!to.startsWith("/")) return to;
  // drop the home's trailing slash, also before a query or a hash
  return /^\/([?#]|$)/.test(to) ? `${BASE}${to.slice(1)}` : `${BASE}${to}`;
};

/** The app's path for a browser path: `/examples/kernel-conf/schedule/` is `/schedule`, and `/examples/kernel-conf` is `/`. */
const appPath = (pathname: string) => {
  const path =
    pathname === BASE || pathname.startsWith(`${BASE}/`)
      ? pathname.slice(BASE.length)
      : pathname;
  return path.replace(/\/+$/, "") || "/";
};

/** The current path and query, re-rendered on navigation. */
export function useLocation() {
  const href = useSyncExternalStore(subscribe, getHref);
  const url = new URL(href, window.location.origin);
  return { path: appPath(url.pathname), params: url.searchParams };
}

export function navigate(to: string, { replace = false, scroll = true } = {}) {
  const [pathAndQuery, hash] = to.split("#");
  if (replace) window.history.replaceState(null, "", withBase(to));
  else window.history.pushState(null, "", withBase(to));
  emit();
  if (hash) {
    requestAnimationFrame(() =>
      document.getElementById(hash)?.scrollIntoView({ block: "start" }),
    );
  } else if (scroll && pathAndQuery !== undefined) {
    window.scrollTo({ top: 0 });
  }
}

/** Update query params on the current page without scrolling. */
export function useSetParams() {
  return useCallback((updates: Record<string, string | null>) => {
    const url = new URL(window.location.href);
    for (const [key, value] of Object.entries(updates)) {
      if (value === null || value === "") url.searchParams.delete(key);
      else url.searchParams.set(key, value);
    }
    navigate(appPath(url.pathname) + url.search, {
      replace: true,
      scroll: false,
    });
  }, []);
}

/** An <a> that navigates client-side. Spread onto any anchor-like element. */
export function linkProps(
  href: string,
): Pick<AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "onClick"> {
  return {
    href: withBase(href),
    onClick: (event: MouseEvent<HTMLAnchorElement>) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        /^(https?:|mailto:)/.test(href)
      )
        return;
      event.preventDefault();
      navigate(href);
    },
  };
}
