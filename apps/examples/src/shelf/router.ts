import { useSyncExternalStore } from "react";

export type Route =
  | { name: "reading" }
  | { name: "library"; tab: "reading" | "want" | "finished" }
  | { name: "book"; id: string }
  | { name: "notes" }
  | { name: "year" };

function parse(hash: string): { route: Route; params: URLSearchParams } {
  const [path = "", query = ""] = hash.replace(/^#/, "").split("?");
  const params = new URLSearchParams(query);
  const parts = path.split("/").filter(Boolean);
  let route: Route = { name: "reading" };
  if (parts[0] === "library") {
    const tab = parts[1];
    route = {
      name: "library",
      tab: tab === "want" || tab === "finished" ? tab : "reading",
    };
  } else if (parts[0] === "book" && parts[1])
    route = { name: "book", id: decodeURIComponent(parts[1]) };
  else if (parts[0] === "notes") route = { name: "notes" };
  else if (parts[0] === "year") route = { name: "year" };
  return { route, params };
}

const subscribe = (l: () => void) => {
  window.addEventListener("hashchange", l);
  return () => window.removeEventListener("hashchange", l);
};

export function useRoute() {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash);
  return { ...parse(hash), hash };
}

export const href = {
  reading: () => "#/",
  library: (tab: "reading" | "want" | "finished" = "reading") =>
    `#/library/${tab}`,
  book: (id: string) => `#/book/${encodeURIComponent(id)}`,
  notes: () => "#/notes",
  year: () => "#/year",
};

export function navigate(to: string, replace = false) {
  if (replace) window.history.replaceState(null, "", to);
  else window.location.hash = to.replace(/^#/, "");
  if (replace) window.dispatchEvent(new HashChangeEvent("hashchange"));
}
