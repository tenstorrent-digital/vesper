"use client";

import { Autocomplete } from "@base-ui/react/autocomplete";
import Link from "next/link";

import { CaretRight, Document, List } from "@tenstorrent/vesper/icons";
import { Typography } from "@tenstorrent/vesper/typography";

import type { SearchHit } from "@/lib/search/types";
import { cn } from "@/lib/tailwind/cn";

import { HighlightedText } from "./highlighted-text";
import { isPlainClick } from "./utils";

/** one hit in the list of results */
export function SearchResult({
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
          <span>
            <HighlightedText text={record.title} terms={terms} />
          </span>
        </Typography>
        {excerpt && (
          <Typography
            as="span"
            variant="copy-xs"
            className="text-vesper-text-secondary line-clamp-2 whitespace-normal"
          >
            <HighlightedText text={excerpt} terms={terms} />
          </Typography>
        )}
      </span>
    </Autocomplete.Item>
  );
}
