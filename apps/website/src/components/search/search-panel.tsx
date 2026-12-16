"use client";

import { Autocomplete } from "@base-ui/react/autocomplete";
import { Dialog } from "@base-ui/react/dialog";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type RefObject, useCallback, useMemo, useState } from "react";

import { IconButton } from "@tenstorrent/vesper/icon-button";
import {
  CaretRight,
  Close,
  Document,
  List,
  Search,
} from "@tenstorrent/vesper/icons";
import { Typography } from "@tenstorrent/vesper/typography";

import { Kbd } from "@/components/kbd";
import { splitHighlights } from "@/lib/search/engine";
import type { SearchHit, SearchRecord } from "@/lib/search/types";
import { cn } from "@/lib/tailwind/cn";

import type { HitGroup } from "./types";

import { useFullSearchRecords } from "./hooks";
import { getSearchIndex, groupByPage, isPlainClick } from "./utils";

/** the most hits shown for a query */
const MAX_HITS = 30;

/** the shortcuts listed at the bottom of the dialog */
const SHORTCUTS = [
  { keys: ["↑", "↓"], action: "to navigate" },
  { keys: ["↵"], action: "to open" },
  { keys: ["Esc"], action: "to close" },
];

/** text with the parts that matched a query highlighted */
function Highlighted({ text, terms }: { text: string; terms: string[] }) {
  return splitHighlights(text, terms).map(({ text: part, highlight }, index) =>
    highlight ? (
      <mark
        key={index}
        className="bg-vesper-teal-200 rounded-vesper-half text-inherit"
      >
        {part}
      </mark>
    ) : (
      part
    ),
  );
}

/** one hit in the list of results */
function SearchResult({
  hit,
  onNavigate,
}: {
  hit: SearchHit;
  onNavigate: () => void;
}) {
  const { record, terms, excerpt } = hit;
  const isPage = !record.href.includes("#");
  const Icon = isPage ? Document : List;

  return (
    <Autocomplete.Item
      value={hit}
      // a link, so it can be opened in a new tab, copied, etc. (pressing
      // `Enter` on the highlighted item clicks it)
      render={<Link href={record.href} prefetch={false} />}
      onClick={(event) => {
        if (isPlainClick(event)) onNavigate();
      }}
      className={cn(
        "gap-vesper-3 px-vesper-3 py-vesper-4 rounded-vesper-2 flex items-start",
        "cursor-pointer outline-none scroll-my-vesper-2",
        "data-highlighted:bg-vesper-state-neutral-hover",
        "forced-colors:data-highlighted:outline forced-colors:data-highlighted:outline-[CanvasText]",
      )}
    >
      <Icon
        aria-hidden
        className="text-vesper-icon-secondary mt-vesper-half size-4 shrink-0"
      />
      <span className="gap-vesper-2 flex min-w-0 flex-col">
        <Typography
          as="span"
          variant="label-md-bold"
          className="flex items-center gap-vesper-1"
        >
          {record.parents.length > 0 && (
            <span className="text-vesper-text-tertiary inline-flex items-center gap-vesper-1">
              {record.parents.map((parent, index) => (
                <span key={index} className="flex items-center gap-vesper-1">
                  {parent}
                  <CaretRight className="size-3" />
                </span>
              ))}
            </span>
          )}
          <Highlighted text={record.title} terms={terms} />
        </Typography>
        {excerpt && (
          <Typography
            as="span"
            variant="copy-xs"
            className="text-vesper-text-secondary line-clamp-2 whitespace-normal"
          >
            <Highlighted text={excerpt} terms={terms} />
          </Typography>
        )}
      </span>
    </Autocomplete.Item>
  );
}

/**
 * the contents of the search dialog, which lists the hits for the query typed
 * into its input (grouped by page)
 *
 * searches the records it's given (which only hold titles) until the records
 * with the full text are fetched
 *
 * @param {SearchRecord[]} props.records - the records to search before the
 * full text is loaded
 * @param {RefObject<HTMLInputElement | null>} props.inputRef - a ref to the
 * search input
 * @param {() => void} props.onNavigate - called when a hit is opened
 */
export function SearchPanel({
  records,
  inputRef,
  onNavigate,
}: {
  records: SearchRecord[];
  inputRef: RefObject<HTMLInputElement | null>;
  onNavigate: () => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");

  const fullRecords = useFullSearchRecords();
  const index = getSearchIndex(fullRecords ?? records);

  const hits = useMemo(
    () => index.search(query, { limit: MAX_HITS }),
    [index, query],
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

  const isSearching = query.trim().length > 0;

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
