import { useEffect, useState } from "react";

export const PAGES = [
  "profile",
  "keys",
  "billing",
  "team",
  "notifications",
] as const;
export type Page = (typeof PAGES)[number];

export type Route = { page: Page; params: URLSearchParams };

const isPage = (path: string): path is Page =>
  (PAGES as readonly string[]).includes(path);

function parse(): Route {
  const hash = window.location.hash.replace(/^#\/?/, "");
  const [path, query = ""] = hash.split("?");
  const page = isPage(path) ? path : "profile";
  return { page, params: new URLSearchParams(query) };
}

export function useRoute() {
  const [route, setRoute] = useState(parse);
  useEffect(() => {
    const onChange = () => {
      setRoute(parse());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return route;
}

/** clear one-off query params (like ?create) without adding a history entry */
export function replaceParams(page: Page, params: URLSearchParams) {
  const q = params.toString();
  history.replaceState(null, "", `#/${page}${q ? `?${q}` : ""}`);
}
