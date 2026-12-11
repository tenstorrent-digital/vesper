import { useMemo, useState } from "react";

import { Search } from "@tenstorrent/vesper/icons";
import { TextButton } from "@tenstorrent/vesper/text-button";
import { TextInput } from "@tenstorrent/vesper/text-input";
import { Toggle } from "@tenstorrent/vesper/toggle";
import { Typography } from "@tenstorrent/vesper/typography";

import type { Book, Note } from "../data/types";

import { PageHeader } from "../components/common";
import { Cover } from "../components/Cover";
import { formatDate } from "../lib/dates";
import { clock, plural } from "../lib/format";
import { href } from "../router";
import { useShelf } from "../store";

type Filter = "all" | "quote" | "note";

export function NotesScreen() {
  const state = useShelf();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const byId = useMemo(
    () => new Map(state.books.map((b) => [b.id, b])),
    [state.books],
  );

  const quotes = state.notes.filter((n) => n.kind === "quote").length;
  const notesCount = state.notes.length - quotes;

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = state.notes
      .filter((n) => filter === "all" || n.kind === filter)
      .filter((n) => {
        if (!q) return true;
        const b = byId.get(n.bookId);
        return `${n.text} ${b?.title ?? ""} ${b?.author ?? ""}`
          .toLowerCase()
          .includes(q);
      })
      .toSorted((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    const map = new Map<string, Note[]>();
    for (const n of list) map.set(n.bookId, [...(map.get(n.bookId) ?? []), n]);
    return [...map.entries()]
      .map(([bookId, notes]) => ({ book: byId.get(bookId), notes }))
      .filter((g): g is { book: Book; notes: Note[] } => !!g.book);
  }, [state.notes, filter, query, byId]);

  const bookCount = new Set(state.notes.map((n) => n.bookId)).size;

  return (
    <div className="flex flex-col gap-vesper-8">
      <PageHeader
        title="Quotes and notes"
        facts={
          state.notes.length
            ? `${plural(quotes, "quote")} and ${plural(notesCount, "note")} from ${plural(bookCount, "book")}`
            : undefined
        }
      />

      {state.notes.length === 0 ? (
        <div className="flex max-w-[48ch] flex-col items-start gap-vesper-3 py-vesper-8">
          <Typography as="h2" variant="heading-sm">
            No saved passages yet
          </Typography>
          <Typography variant="copy-md" className="text-vesper-text-secondary">
            While you read, save a quote or jot a note from the Reading screen.
            They’re collected here, by book.
          </Typography>
          <TextButton as="a" href={href.reading()}>
            Go to Reading
          </TextButton>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-vesper-10 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-vesper-12">
          <div className="flex min-w-0 flex-col gap-vesper-8">
            <div className="flex flex-col gap-vesper-4 sm:flex-row sm:items-center">
              <TextInput
                type="search"
                aria-label="Search quotes and notes"
                iconLeft={<Search width={16} height={16} />}
                placeholder="Search passages"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="sm:max-w-80 sm:flex-1"
              />
              <Toggle
                aria-label="Show"
                size="md"
                options={[
                  { value: "all", text: `All ${state.notes.length}` },
                  { value: "quote", text: `Quotes ${quotes}` },
                  { value: "note", text: `Notes ${notesCount}` },
                ]}
                value={filter}
                onValueChange={(v) => {
                  if (v === "all" || v === "quote" || v === "note")
                    setFilter(v);
                }}
              />
            </div>

            {groups.length === 0 ? (
              <div className="flex flex-col items-start gap-vesper-3 py-vesper-8">
                <Typography variant="copy-md">
                  Nothing matches “{query.trim()}”.
                </Typography>
                <TextButton
                  onClick={() => {
                    setQuery("");
                    setFilter("all");
                  }}
                >
                  Clear filters
                </TextButton>
              </div>
            ) : (
              groups.map(({ book, notes }) => (
                <section
                  key={book.id}
                  id={`notes-${book.id}`}
                  aria-labelledby={`h-${book.id}`}
                  className="flex scroll-mt-vesper-8 flex-col gap-vesper-4"
                >
                  <a
                    href={href.book(book.id)}
                    className="focus-ring row-hover -mx-vesper-2 flex items-center gap-vesper-3 self-start rounded-vesper-2 px-vesper-2 py-vesper-1"
                  >
                    <Cover book={book} size="xs" />
                    <span className="flex min-w-0 flex-col gap-vesper-1">
                      <Typography
                        as="h2"
                        id={`h-${book.id}`}
                        variant="copy-md-bold"
                      >
                        {book.title}
                      </Typography>
                      <Typography
                        as="span"
                        variant="copy-xs"
                        className="text-vesper-text-tertiary"
                      >
                        {book.author}
                      </Typography>
                    </span>
                  </a>
                  <ul className="m-0 flex list-none flex-col gap-vesper-6 border-l-2 border-vesper-border-tertiary p-0 pl-vesper-5">
                    {notes.map((n) => (
                      <li key={n.id} className="flex flex-col gap-vesper-2">
                        <Typography
                          variant={n.kind === "quote" ? "copy-xl" : "copy-md"}
                          className={`max-w-[58ch] ${n.kind === "quote" ? "leading-vesper-relaxed" : "leading-vesper-normal text-vesper-text-secondary"}`}
                        >
                          {n.kind === "quote" ? `“${n.text}”` : n.text}
                        </Typography>
                        <Typography
                          variant="copy-xs"
                          className="tabular-nums text-vesper-text-tertiary"
                        >
                          {n.kind === "quote" ? "Quote" : "Note"}
                          {n.at !== undefined &&
                            ` · ${book.format === "audio" ? clock(n.at) : `page ${n.at}`}`}{" "}
                          · {formatDate(n.createdAt)}
                        </Typography>
                      </li>
                    ))}
                  </ul>
                </section>
              ))
            )}
          </div>

          <aside
            aria-label="Books with notes"
            className="hidden lg:order-first lg:block"
          >
            <div className="sticky top-vesper-10 flex flex-col gap-vesper-3">
              <Typography
                as="h2"
                variant="label-sm"
                className="text-vesper-text-tertiary"
              >
                Books
              </Typography>
              <ul className="m-0 flex list-none flex-col p-0">
                {groups.map(({ book, notes }) => (
                  <li key={book.id}>
                    <a
                      href={`#notes-${book.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        document
                          .getElementById(`notes-${book.id}`)
                          ?.scrollIntoView({
                            behavior: "smooth",
                            block: "start",
                          });
                      }}
                      className="focus-ring row-hover flex items-center gap-vesper-2 rounded-vesper-1 px-vesper-2 py-vesper-2"
                    >
                      <span
                        aria-hidden="true"
                        className="block h-vesper-3 w-[3px] rounded-[1px]"
                        style={{ background: `var(--genre-${book.genre})` }}
                      />
                      <Typography
                        as="span"
                        variant="label-sm"
                        className="flex-1 truncate text-vesper-text-secondary"
                      >
                        {book.title}
                      </Typography>
                      <Typography
                        as="span"
                        variant="label-xs"
                        className="tabular-nums text-vesper-text-tertiary"
                      >
                        {notes.length}
                      </Typography>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
