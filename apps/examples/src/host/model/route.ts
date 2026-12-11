/**
 * The URL has every screen and state in it, so it can be linked and shot:
 *
 *   ?view=floor | waiting | reservations | night
 *   &seat=<party id>          the seat panel for a party
 *   &at=<table id or 7+8>     the table picked in the seat panel
 *   &table=<table id>         the table sheet
 *   &text=<party id>          the text dialog
 *   &add=1                    the add-walk-in dialog
 *   &earlier=1                show earlier reservations
 *   &now=19:40                the service clock (see store.ts)
 *
 * With no view, a tablet opens on the floor and a phone on Tonight.
 */
import { useSyncExternalStore } from "react";

import { examplePath } from "../../shared/paths";

export type View = "floor" | "waiting" | "reservations" | "night";

export interface Route {
  view: View;
  /** false when there's no view in the URL, and then the device picks one */
  explicit: boolean;
  seat?: string;
  at?: string;
  table?: string;
  text?: string;
  add?: boolean;
  earlier?: boolean;
}

const VIEWS = new Set<string>(["floor", "waiting", "reservations", "night"]);

/** Whether a value from the URL or the tabs is one of the views. */
export const isView = (value: string | null): value is View =>
  value != null && VIEWS.has(value);

function read(): Route {
  const params = new URLSearchParams(location.search);
  const view = params.get("view");
  return {
    view: isView(view) ? view : "floor",
    explicit: isView(view),
    seat: params.get("seat") ?? undefined,
    at: params.get("at") ?? undefined,
    table: params.get("table") ?? undefined,
    text: params.get("text") ?? undefined,
    add: params.get("add") === "1",
    earlier: params.get("earlier") === "1",
  };
}

let current = read();
const listeners = new Set<() => void>();
const notify = () => {
  current = read();
  for (const listener of listeners) listener();
};
window.addEventListener("popstate", notify);

/** The examples zone serves Host at `/examples/host`, so every URL the app writes starts there. */
const BASE = examplePath("host");

/** Builds the URL for a route, keeping `now` so a snapshot stays a snapshot. */
export function hrefFor(route: Partial<Route> & { view: View }): string {
  const params = new URLSearchParams();
  params.set("view", route.view);
  if (route.seat) params.set("seat", route.seat);
  if (route.at) params.set("at", route.at);
  if (route.table) params.set("table", route.table);
  if (route.text) params.set("text", route.text);
  if (route.add) params.set("add", "1");
  if (route.earlier) params.set("earlier", "1");
  const now = new URLSearchParams(location.search).get("now");
  if (now) params.set("now", now);
  return `${BASE}?${params.toString()}`;
}

/** The app's home, with no view in the URL (the device picks one) and nothing open. */
export const homeHref = () =>
  hrefFor({ view: "floor" })
    .replace(/\?view=floor&?/, "?")
    .replace(/\?$/, "");

/**
 * Moves to a new route. Changing the view adds a history entry; opening and
 * closing panels and dialogs replaces the current one.
 */
export function navigate(
  patch: Partial<Route>,
  options: { replace?: boolean } = {},
) {
  const next = { ...current, ...patch };
  const replace = options.replace ?? next.view === current.view;
  const href =
    !next.explicit && patch.view == null
      ? hrefFor(next)
          .replace(/([?&])view=[^&]*&?/, "$1")
          .replace(/[?&]$/, "")
      : hrefFor(next);
  if (replace) history.replaceState(null, "", href);
  else history.pushState(null, "", href);
  notify();
}

export const useRoute = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    () => current,
  );
