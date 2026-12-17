"use client";

import { type MouseEvent } from "react";

import {
  createSearchIndex,
  getTermsPattern,
  SEARCH_INDEX_PATH,
} from "@/lib/search/engine";
import type { SearchHit, SearchIndex, SearchRecord } from "@/lib/search/types";

import type { HitGroup } from "./types";

/** the request for every search record, shared by everything that needs it */
let fullRecordsRequest: Promise<SearchRecord[]> | undefined;

/**
 * starts fetching every search record (with their full text), if it hasn't
 * started already
 *
 * called when the browser is idle, and when the user shows they're about to
 * search, so the records are usually there by the time they're searched
 */
export const preloadSearchRecords = (): Promise<SearchRecord[]> => {
  fullRecordsRequest ??= fetch(SEARCH_INDEX_PATH)
    .then(async (response) => {
      if (!response.ok)
        throw new Error(`Failed to load the search index (${response.status})`);

      // `json()` is untyped (`any`), and the records served by
      // `src/app/api/search/index.json/route.ts` are cast to their (known) type
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion
      return (await response.json()) as SearchRecord[];
    })
    .catch((error: unknown) => {
      // let the next caller try again
      fullRecordsRequest = undefined;
      throw error;
    });

  return fullRecordsRequest;
};

/** `preloadSearchRecords`, for when there's nothing to do if it fails */
export const preloadSearchRecordsQuietly = () => {
  preloadSearchRecords().catch(() => {});
};

/** indexes are kept for each set of records, so they're only built once */
const indexes = new WeakMap<readonly SearchRecord[], SearchIndex>();

/** gets (or builds) the search index for a set of records */
export const getSearchIndex = (records: readonly SearchRecord[]) => {
  let index = indexes.get(records);

  if (!index) {
    index = createSearchIndex(records);
    indexes.set(records, index);
  }

  return index;
};

/**
 * splits text into the parts that match the terms (from a `SearchHit`), and
 * the parts that don't, so the matches can be highlighted
 *
 * @example
 * splitHighlights("Self-dismissing toasts", ["toasts"]);
 * // [{ text: "Self-dismissing ", highlight: false }, { text: "toasts", highlight: true }]
 */
export const splitHighlights = (
  text: string,
  terms: readonly string[],
): { text: string; highlight: boolean }[] => {
  const pattern = getTermsPattern(terms);
  if (!pattern) return [{ text, highlight: false }];

  // splitting on a capturing group alternates text, match, text, match...
  return text
    .split(pattern)
    .map((part, index) => ({ text: part, highlight: index % 2 === 1 }))
    .filter((part) => part.text.length > 0);
};

/**
 * groups hits by the page they're on
 *
 * pages are listed in the order of their best hits, and each page lists its
 * hits in the order they were found
 */
export const groupByPage = (hits: SearchHit[]): HitGroup[] => {
  const groups = new Map<string, HitGroup>();

  for (const hit of hits) {
    const [href = ""] = hit.record.href.split("#");

    const group = groups.get(href) ?? {
      value: href,
      page: hit.record.page,
      items: [],
    };

    group.items.push(hit);
    groups.set(href, group);
  }

  return [...groups.values()];
};

/** whether a click opens a link in place (rather than a new tab, etc.) */
export const isPlainClick = (event: MouseEvent) =>
  event.button === 0 &&
  !event.metaKey &&
  !event.ctrlKey &&
  !event.shiftKey &&
  !event.altKey;

/**
 * a ref callback that sets CSS variables on an element to the top and height
 * of the visual viewport (the part of the page that's on screen), for `fixed`
 * elements that need to fit inside it (see the example)
 *
 * (mobile browsers make room for the on-screen keyboard in the visual viewport
 * only, and `fixed` elements are otherwise sized to the layout viewport)
 *
 * @example
 * <div
 *   ref={fitToVisualViewport}
 *   className="fixed top-[var(--visual-viewport-top,0px)] h-[var(--visual-viewport-height,100dvh)]"
 * />
 */
export const fitToVisualViewport = (element: HTMLElement | null) => {
  const viewport = window.visualViewport;
  if (!element || !viewport) return undefined;

  const update = () => {
    element.style.setProperty(
      "--visual-viewport-top",
      `${viewport.offsetTop}px`,
    );
    element.style.setProperty(
      "--visual-viewport-height",
      `${viewport.height}px`,
    );
  };

  update();
  viewport.addEventListener("resize", update);
  // (as well as shrinking it, the keyboard can scroll the visual viewport)
  viewport.addEventListener("scroll", update);

  return () => {
    viewport.removeEventListener("resize", update);
    viewport.removeEventListener("scroll", update);
  };
};
