"use client";

import { useEffect, useState } from "react";

import { createSearchIndex, SEARCH_INDEX_PATH } from "@/lib/search/engine";
import type { SearchIndex } from "@/lib/search/engine";
import type { SearchRecord } from "@/lib/search/types";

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

/**
 * every search record (with their full text), once they've been fetched
 *
 * `undefined` until then, or if they can't be fetched (in which case the
 * records sent along with the page, which only hold titles, are searched)
 */
export const useFullSearchRecords = () => {
  const [records, setRecords] = useState<SearchRecord[]>();

  useEffect(() => {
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
  }, []);

  return records;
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
