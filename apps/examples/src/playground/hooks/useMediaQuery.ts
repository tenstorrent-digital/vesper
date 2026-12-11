import { useSyncExternalStore } from "react";

/** Tracks a CSS media query, eg. `useMediaQuery("(max-width: 767px)")` */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Below Tailwind's `md`: phones, where the header and compare mode switch layouts */
export const NARROW = "(max-width: 767px)";
