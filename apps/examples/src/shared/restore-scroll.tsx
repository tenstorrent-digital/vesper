"use client";

import { useEffect } from "react";

/** how long to wait for the example to render the place to scroll to */
const WAIT_MS = 5000;

/** input that means the person is scrolling, so there's nothing to restore */
const TAKEOVER_EVENTS = ["wheel", "touchstart", "keydown", "pointerdown"];

/** the key the scroll position is saved under, for the page's path and query */
const storageKey = () =>
  `examples-scroll:${location.pathname}${location.search}`;

/** whether the page loaded from a reload, or by going back or forward */
function isReturning() {
  const [entry] = performance.getEntriesByType("navigation");
  return (
    entry instanceof PerformanceNavigationTiming &&
    (entry.type === "reload" || entry.type === "back_forward")
  );
}

/** the scroll position saved when the page was last left, if there's one */
function savedPosition() {
  if (!isReturning()) return null;
  try {
    return Number(sessionStorage.getItem(storageKey())) || null;
  } catch {
    // storage can be unavailable (eg. blocked by the browser)
    return null;
  }
}

/** the id the URL's fragment names, if it isn't a hash router's `#/path` */
function fragmentId() {
  if (location.hash.startsWith("#/")) return null;
  try {
    return decodeURIComponent(location.hash.slice(1)) || null;
  } catch {
    // malformed escape sequences (eg. "#%") throw
    return null;
  }
}

/**
 * Scrolls the page where the browser would have as it loaded: back to where
 * it was before a reload, or to the element the URL's fragment names. The
 * examples render after the page has loaded, too late for the browser to do it.
 *
 * Render it once, after the example's root element.
 *
 * @example
 * <div id="root">{children}</div>
 * <RestoreScroll />
 */
export function RestoreScroll() {
  useEffect(() => {
    const save = () => {
      try {
        sessionStorage.setItem(storageKey(), String(Math.round(scrollY)));
      } catch {
        // without storage, a reload starts at the top of the page
      }
    };
    addEventListener("pagehide", save);

    const position = savedPosition();
    const id = position === null ? fragmentId() : null;

    // scroll once there's enough of the example to scroll to
    const restore = () => {
      if (position !== null) {
        const room = document.documentElement.scrollHeight - innerHeight;
        if (room < position) return false;
        scrollTo({ top: position, behavior: "instant" });
        return true;
      }
      const element = id === null ? null : document.getElementById(id);
      element?.scrollIntoView({ behavior: "instant" });
      return element !== null;
    };

    if ((position === null && id === null) || restore()) {
      return () => removeEventListener("pagehide", save);
    }

    let frame = 0;
    const observer = new MutationObserver(() => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (restore()) stop();
      });
    });
    const stop = () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      clearTimeout(timeout);
      for (const type of TAKEOVER_EVENTS) removeEventListener(type, stop);
    };
    const timeout = setTimeout(stop, WAIT_MS);
    for (const type of TAKEOVER_EVENTS) {
      addEventListener(type, stop, { passive: true });
    }
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      stop();
      removeEventListener("pagehide", save);
    };
  }, []);

  return null;
}
