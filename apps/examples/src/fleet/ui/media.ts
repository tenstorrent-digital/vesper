import { useSyncExternalStore } from "react";

/** Live result of a CSS media query. */
export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
  );
}

/** Below Tailwind's `sm` breakpoint (640px): phones, where lists replace tables. */
export const useIsPhone = () => useMediaQuery("(max-width: 39.9375rem)");
