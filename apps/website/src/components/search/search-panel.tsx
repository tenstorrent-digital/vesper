"use client";

import { Autocomplete } from "@base-ui/react/autocomplete";
import { Dialog } from "@base-ui/react/dialog";
import { useRouter } from "next/navigation";
import { type RefObject, useCallback, useMemo, useState } from "react";

import { IconButton } from "@tenstorrent/vesper/icon-button";
import { Close, Search } from "@tenstorrent/vesper/icons";
import { Typography } from "@tenstorrent/vesper/typography";

import { Kbd } from "@/components/kbd";
import type { SearchHit, SearchRecord } from "@/lib/search/types";
import { cn } from "@/lib/tailwind/cn";

import type { HitGroup } from "./types";

import { useFullSearchRecords } from "./hooks";
import { SearchResult } from "./search-result";
import { getSearchIndex, groupByPage } from "./utils";

/** the most hits shown for a query */
const MAX_HITS = 30;

/** the shortcuts listed at the bottom of the dialog */
const SHORTCUTS = [
  { keys: ["↑", "↓"], action: "to navigate" },
  { keys: ["↵"], action: "to open" },
  { keys: ["Esc"], action: "to close" },
];

/**
 * the contents of the search dialog, which lists the hits for the query typed
 * into its input (grouped by page)
 *
 * searches the records it's given (which only hold titles) until the records
 * with the full text are fetched (which waits until the dialog's open)
 *
 * @param {boolean} props.open - whether the dialog it's in is open
 * @param {SearchRecord[]} props.records - the records to search before the
 * full text is loaded
 * @param {RefObject<HTMLInputElement | null>} props.inputRef - a ref to the
 * search input
 * @param {() => void} props.onNavigate - called when a hit is opened
 */
export function SearchPanel({
  open,
  records,
  inputRef,
  onNavigate,
}: {
  open: boolean;
  records: SearchRecord[];
  inputRef: RefObject<HTMLInputElement | null>;
  onNavigate: () => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const isSearching = query.trim().length > 0;

  const fullRecords = useFullSearchRecords(open);
  const searchedRecords = fullRecords ?? records;

  // (the panel is kept mounted while the dialog's closed, so the index is only
  // built once there's something to search)
  const hits = useMemo(
    () =>
      isSearching
        ? getSearchIndex(searchedRecords).search(query, { limit: MAX_HITS })
        : [],
    [isSearching, searchedRecords, query],
  );

  const groups = useMemo(() => groupByPage(hits), [hits]);

  // links in the list aren't prefetched (since they change with every
  // keystroke), so prefetch the page of the highlighted hit instead
  const prefetchHit = useCallback(
    (hit: SearchHit | undefined) => {
      if (hit) router.prefetch(hit.record.href.split("#")[0] ?? "/");
    },
    [router],
  );

  return (
    <Autocomplete.Root
      open
      inline
      items={groups}
      // the engine already filtered (and ranked) the items
      filter={null}
      value={query}
      onValueChange={(value, { reason }) => {
        // (choosing an item would put its title in the input)
        if (reason !== "item-press") setQuery(value);
      }}
      itemToStringValue={(hit: SearchHit) => hit.record.title}
      onItemHighlighted={prefetchHit}
      autoHighlight="always"
      keepHighlight
    >
      <div className="gap-vesper-3 px-vesper-4 flex items-center">
        <Search
          aria-hidden
          className="text-vesper-icon-secondary size-5 shrink-0"
        />
        <Typography
          as={Autocomplete.Input}
          ref={inputRef}
          type="search"
          variant="copy-sm"
          placeholder="Search documentation"
          aria-label="Search documentation"
          className={cn(
            "py-vesper-4 w-full min-w-0 bg-transparent outline-none",
            "placeholder:text-vesper-text-tertiary",
            // the dialog is all about this input, so (like `Combobox`) it
            // doesn't need `Typography`'s focus ring
            "focus-visible:shadow-none forced-colors:focus-visible:outline-none",
            // (stops mobile safari zooming in on focus)
            "max-md:text-[max(16px,1rem)]",
          )}
        />
        <Dialog.Close
          render={
            <IconButton
              variant="ghost"
              size="xs"
              icon={<Close />}
              aria-label="Close search"
              className="shrink-0"
            />
          }
        />
      </div>

      {/*
        stays mounted when there's no query (but is empty, so the dialog is
        just the search input), since `Autocomplete.Status` and
        `Autocomplete.Empty` only announce changes while they're mounted
      */}
      <div
        className={cn(
          "min-h-0 flex-1 overflow-y-auto overscroll-contain",
          isSearching && "p-vesper-2 border-vesper-border-secondary border-t",
        )}
      >
        <Autocomplete.Status className="sr-only">
          {hits.length > 0 &&
            `${hits.length} result${hits.length === 1 ? "" : "s"}`}
        </Autocomplete.Status>

        <Autocomplete.Empty>
          {isSearching && (
            <Typography
              variant="copy-sm"
              className="p-vesper-6 text-vesper-text-secondary text-center whitespace-normal"
            >
              {`No results for "${query.trim()}"`}
            </Typography>
          )}
        </Autocomplete.Empty>

        <Autocomplete.List className="gap-vesper-2 flex flex-col">
          {(group: HitGroup) => (
            <Autocomplete.Group key={group.value} items={group.items}>
              <Autocomplete.GroupLabel
                render={
                  <Typography
                    variant="heading-xs"
                    className="px-vesper-3 py-vesper-4"
                  />
                }
              >
                {group.page}
              </Autocomplete.GroupLabel>
              <Autocomplete.Collection>
                {(hit: SearchHit) => (
                  <SearchResult
                    key={hit.record.href}
                    hit={hit}
                    onNavigate={onNavigate}
                  />
                )}
              </Autocomplete.Collection>
            </Autocomplete.Group>
          )}
        </Autocomplete.List>
      </div>

      {isSearching && hits.length > 0 && (
        <div
          aria-hidden
          className="gap-vesper-4 p-vesper-4 border-vesper-border-secondary hidden items-center border-t md:flex"
        >
          {SHORTCUTS.map(({ keys, action }) => (
            <Typography
              key={action}
              as="span"
              variant="label-xs"
              className="gap-vesper-2 text-vesper-text-secondary flex items-center"
            >
              <span className="gap-vesper-1 flex items-center">
                {keys.map((key) => (
                  <Kbd key={key}>{key}</Kbd>
                ))}
              </span>
              {action}
            </Typography>
          ))}
        </div>
      )}
    </Autocomplete.Root>
  );
}
