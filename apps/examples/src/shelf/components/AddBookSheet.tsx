import { useEffect, useMemo, useState } from "react";

import { Button } from "@tenstorrent/vesper/button";
import { Search } from "@tenstorrent/vesper/icons";
import { Sheet } from "@tenstorrent/vesper/sheet";
import { TextButton } from "@tenstorrent/vesper/text-button";
import { TextInput } from "@tenstorrent/vesper/text-input";
import { addToast } from "@tenstorrent/vesper/toast";
import { Toggle } from "@tenstorrent/vesper/toggle";
import { Typography } from "@tenstorrent/vesper/typography";

import { CATALOG } from "../data/catalog";
import {
  FORMAT_LABEL,
  type CatalogEntry,
  type Format,
  type Status,
} from "../data/types";
import { duration, num, NBSP } from "../lib/format";
import { href, navigate } from "../router";
import { actions, useShelf } from "../store";
import { closeDialog } from "../ui";
import { Cover } from "./Cover";

const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

const FORMATS: Format[] = ["paper", "ebook", "audio"];

export function AddBookSheet({
  open,
  initialQuery,
}: {
  open: boolean;
  initialQuery?: string;
}) {
  const state = useShelf();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [format, setFormat] = useState<Format>("paper");
  const [onPage, setOnPage] = useState("");
  const [wasOpen, setWasOpen] = useState(false);

  // each time the sheet opens, it starts from a fresh search (reset while
  // rendering, so the old one never shows)
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setQuery(initialQuery ?? "");
      setSelected(null);
      setOnPage("");
    }
  }

  useEffect(() => {
    if (!open) return undefined;
    const id = requestAnimationFrame(() =>
      document.getElementById("catalog-search")?.focus(),
    );
    return () => cancelAnimationFrame(id);
  }, [open]);

  const owned = useMemo(() => {
    const map = new Map<string, Status>();
    for (const b of state.books) map.set(b.catalogId, b.status);
    return map;
  }, [state.books]);

  const results = useMemo(() => {
    const q = fold(query.trim());
    const list = q
      ? CATALOG.filter((e) => fold(`${e.title} ${e.author}`).includes(q))
      : CATALOG.toSorted((a, b) => a.title.localeCompare(b.title));
    // books already in the library sink to the bottom, with their shelf
    return [
      ...list.filter((e) => !owned.has(e.id)),
      ...list.filter((e) => owned.has(e.id)),
    ];
  }, [query, owned]);

  function add(entry: CatalogEntry, status: Status) {
    const at = Number(onPage);
    const id = actions.addBook(
      entry.id,
      format,
      status,
      status === "reading" && Number.isFinite(at) ? at : 0,
    );
    closeDialog();
    addToast({
      content:
        status === "reading"
          ? `Started ${entry.title}`
          : `Added ${entry.title} to Want to read`,
      timeout: 5000,
      action: {
        content: "Open",
        handler: () => navigate(href.book(id)),
        altText: "Open the book",
      },
    });
    navigate(status === "reading" ? href.book(id) : href.library("want"));
  }

  const statusLabel: Record<Status, string> = {
    reading: "Reading",
    want: "Want to read",
    finished: "Finished",
  };

  return (
    <Sheet
      open={open}
      onOpenChange={(o) => !o && closeDialog()}
      title="Add a book"
      description={`${CATALOG.length} books in the catalog`}
    >
      <div className="flex flex-col gap-vesper-4 px-vesper-6 pb-vesper-6">
        <TextInput
          id="catalog-search"
          type="search"
          aria-label="Search the catalog"
          iconLeft={<Search width={16} height={16} />}
          placeholder="Title or author"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setSelected(null);
          }}
          size="lg"
        />
        {results.length === 0 ? (
          <div className="flex flex-col items-start gap-vesper-3 py-vesper-8">
            <Typography variant="copy-md">
              No books match “{query.trim()}”.
            </Typography>
            <Typography
              variant="copy-sm"
              className="text-vesper-text-secondary"
            >
              The catalog has {CATALOG.length} books. Try an author’s last name.
            </Typography>
            <TextButton onClick={() => setQuery("")}>Clear search</TextButton>
          </div>
        ) : (
          <ul className="-mx-vesper-3 flex flex-col">
            {results.map((entry) => {
              const status = owned.get(entry.id);
              const isOpen = selected === entry.id;
              return (
                <li
                  key={entry.id}
                  className="border-b border-vesper-border-tertiary last:border-0"
                >
                  <button
                    type="button"
                    disabled={!!status}
                    aria-expanded={status ? undefined : isOpen}
                    onClick={() => setSelected(isOpen ? null : entry.id)}
                    className="focus-ring row-hover flex w-full items-center gap-vesper-3 rounded-vesper-2 px-vesper-3 py-vesper-3 text-left disabled:cursor-default"
                  >
                    <Cover
                      book={{ ...entry, format: isOpen ? format : "paper" }}
                      size="xs"
                    />
                    <span className="flex min-w-0 flex-1 flex-col gap-vesper-1">
                      <Typography
                        as="span"
                        variant="copy-sm-bold"
                        className="truncate"
                      >
                        {entry.title}
                      </Typography>
                      <Typography
                        as="span"
                        variant="copy-xs"
                        className="truncate text-vesper-text-tertiary"
                      >
                        {entry.author} · {num(entry.pages)}
                        {NBSP}pages
                      </Typography>
                    </span>
                    {status && (
                      <Typography
                        as="span"
                        variant="label-sm"
                        className="shrink-0 text-vesper-text-tertiary"
                      >
                        {statusLabel[status]}
                      </Typography>
                    )}
                  </button>
                  {isOpen && (
                    <div className="flex flex-col gap-vesper-4 px-vesper-3 pt-vesper-1 pb-vesper-4">
                      <div className="flex flex-wrap items-center gap-vesper-3">
                        <Toggle
                          aria-label="Format"
                          size="md"
                          options={FORMATS.map((f) => ({
                            value: f,
                            text: FORMAT_LABEL[f],
                          }))}
                          value={format}
                          onValueChange={(v) => {
                            const next = FORMATS.find((f) => f === v);
                            if (next) setFormat(next);
                          }}
                        />
                        <Typography
                          as="span"
                          variant="copy-xs"
                          className="tabular-nums text-vesper-text-tertiary"
                        >
                          {format === "audio"
                            ? duration(entry.audioMinutes)
                            : `${num(entry.pages)}${NBSP}pages`}
                        </Typography>
                      </div>
                      <div className="flex max-w-[16rem] flex-col gap-vesper-2">
                        <Typography
                          as="label"
                          htmlFor={`on-page-${entry.id}`}
                          variant="label-sm"
                        >
                          {format === "audio"
                            ? "Already listened (minutes)"
                            : "Already on page"}
                        </Typography>
                        <TextInput
                          id={`on-page-${entry.id}`}
                          type="number"
                          inputMode="numeric"
                          min={0}
                          value={onPage}
                          onChange={(e) => setOnPage(e.target.value)}
                          placeholder="0"
                          aria-describedby={`on-page-help-${entry.id}`}
                        />
                        <Typography
                          id={`on-page-help-${entry.id}`}
                          variant="copy-xs"
                          className="text-vesper-text-secondary"
                        >
                          Leave empty if you haven’t started.
                        </Typography>
                      </div>
                      <div className="flex flex-wrap gap-vesper-2">
                        <Button size="sm" onClick={() => add(entry, "reading")}>
                          Start reading
                        </Button>
                        <Button
                          size="sm"
                          variant="tertiary"
                          onClick={() => add(entry, "want")}
                        >
                          Want to read
                        </Button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Sheet>
  );
}
