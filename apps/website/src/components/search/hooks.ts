"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

import type { SearchRecord } from "@/lib/search/types";

import { preloadSearchRecords } from "./utils";

/**
 * every search record (with their full text), once they've been fetched
 *
 * `undefined` until then, or if they can't be fetched (in which case the
 * records sent along with the page, which only hold titles, are searched)
 *
 * @param enabled - whether to fetch the records (if they aren't already)
 */
export const useFullSearchRecords = (enabled: boolean) => {
  const [records, setRecords] = useState<SearchRecord[]>();

  useEffect(() => {
    if (!enabled) return undefined;

    let ignore = false;

    preloadSearchRecords()
      .then((fullRecords) => {
        if (!ignore) setRecords(fullRecords);
      })
      .catch((error: unknown) => {
        console.error(error);
      });

    return () => {
      ignore = true;
    };
  }, [enabled]);

  return records;
};

const subscribeToNothing = () => () => {};

/**
 * the modifier key of the search shortcut, as it's labelled on the user's
 * keyboard - `null` on the server (and while hydrating), so the shortcut is
 * only shown once it's known
 */
export const useModifierKeyLabel = () =>
  useSyncExternalStore(
    subscribeToNothing,
    () => (/mac|iphone|ipad/i.test(navigator.userAgent) ? "⌘" : "^"),
    () => null,
  );
