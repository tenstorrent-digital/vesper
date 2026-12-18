import { useMemo, useState } from "react";

import { Button } from "@tenstorrent/vesper/button";
import { IconButton } from "@tenstorrent/vesper/icon-button";
import {
  Add,
  Ellipses,
  Grid,
  List as ListIcon,
  Search,
} from "@tenstorrent/vesper/icons";
import { Menu } from "@tenstorrent/vesper/menu";
import { ProgressBar } from "@tenstorrent/vesper/progress-bar";
import { TabsList, TabsRoot, TabTrigger } from "@tenstorrent/vesper/tabs";
import { TextButton } from "@tenstorrent/vesper/text-button";
import { TextInput } from "@tenstorrent/vesper/text-input";
import { addToast } from "@tenstorrent/vesper/toast";
import { Toggle } from "@tenstorrent/vesper/toggle";
import { Typography } from "@tenstorrent/vesper/typography";

import type { Book, Status } from "../data/types";

import { BookRow, PageHeader } from "../components/common";
import { Cover } from "../components/Cover";
import { ShelfIcon } from "../components/icons";
import { YearShelf } from "../components/YearShelf";
import { formatDate, monthLong, parseKey, thisYear } from "../lib/dates";
import { lengthLabel, NBSP, percent, plural } from "../lib/format";
import { bookPace, nightsFor, usualBookPace } from "../lib/stats";
import { href, navigate } from "../router";
import { actions, useShelf } from "../store";
import { openDialog } from "../ui";

type Tab = "reading" | "want" | "finished";
const TABS: Tab[] = ["reading", "want", "finished"];
const TAB_LABEL: Record<Tab, string> = {
  reading: "Reading",
  want: "Want to read",
  finished: "Finished",
};

type View = "grid" | "list";
/** remembered per tab for the session: reading reads best as rows, finished as shelves */
const viewPrefs: Record<Tab, View> = {
  reading: "list",
  want: "grid",
  finished: "grid",
};

export function bookMenuItems(book: Book) {
  const items: { text: string; onSelect: () => void; style?: "danger" }[] = [];
  const move = (status: Status, message: string) => () => {
    const undo = actions.setStatus(book.id, status);
    addToast({
      content: message,
      timeout: 5000,
      action: { content: "Undo", handler: undo, altText: "Undo" },
    });
  };
  if (book.status !== "reading")
    items.push({
      text: book.status === "finished" ? "Read again" : "Start reading",
      onSelect: move("reading", `Started ${book.title}`),
    });
  if (book.status !== "finished")
    items.push({
      text: "Mark as finished",
      onSelect: move("finished", `Finished ${book.title}`),
    });
  if (book.status !== "want")
    items.push({
      text: "Move to Want to read",
      onSelect: move("want", `Moved ${book.title} to Want to read`),
    });
  items.push({
    text: "Remove from library",
    style: "danger",
    onSelect: () => {
      const undo = actions.removeBook(book.id);
      addToast({
        content: `Removed ${book.title}`,
        timeout: 6000,
        action: {
          content: "Undo",
          handler: undo,
          altText: "Put the book back",
        },
      });
    },
  });
  return items;
}

export function LibraryScreen({ tab }: { tab: Tab }) {
  const state = useShelf();
  const [query, setQuery] = useState("");
  const [views, setViews] = useState(viewPrefs);
  const view = views[tab];
  const pace = useMemo(() => usualBookPace(state), [state]);

  const counts = useMemo(() => {
    const c = { reading: 0, want: 0, finished: 0 };
    for (const b of state.books) c[b.status]++;
    return c;
  }, [state.books]);

  const books = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.books
      .filter((b) => b.status === tab)
      .filter((b) => !q || `${b.title} ${b.author}`.toLowerCase().includes(q))
      .toSorted((a, b) => {
        if (tab === "finished") return a.finishedAt! < b.finishedAt! ? 1 : -1;
        if (tab === "reading")
          return (a.lastReadAt ?? "") < (b.lastReadAt ?? "") ? 1 : -1;
        return a.addedAt < b.addedAt ? 1 : -1;
      });
  }, [state.books, tab, query]);

  // finished books group by month
  const groups = useMemo(() => {
    if (tab !== "finished" || view === "grid")
      return [{ key: "all", label: null as string | null, books }];
    const map = new Map<string, Book[]>();
    for (const b of books) {
      const key = b.finishedAt!.slice(0, 7);
      map.set(key, [...(map.get(key) ?? []), b]);
    }
    return [...map.entries()].map(([key, list]) => {
      const d = parseKey(`${key}-01`);
      const label = `${monthLong.format(d)}${d.getFullYear() !== thisYear() ? ` ${d.getFullYear()}` : ""}`;
      return { key, label, books: list };
    });
  }, [books, tab, view]);

  return (
    <div className="flex flex-col gap-vesper-8">
      <PageHeader
        title="Library"
        facts={`${plural(state.books.length, "book")} by ${plural(new Set(state.books.map((b) => b.author)).size, "author")}`}
        actions={
          <Button
            iconLeft={<Add width={16} height={16} />}
            onClick={() => openDialog({ kind: "add" })}
            className="max-sm:hidden"
          >
            Add book
          </Button>
        }
      />

      <div className="flex flex-col gap-vesper-6">
        <TabsRoot
          value={tab}
          onValueChange={(v) => {
            const next = TABS.find((t) => t === v);
            if (next) navigate(href.library(next));
          }}
        >
          <TabsList className="max-w-full overflow-x-auto">
            {TABS.map((t) => (
              <TabTrigger key={t} value={t}>
                {TAB_LABEL[t]}{" "}
                <span className="tabular-nums text-vesper-text-tertiary">
                  {counts[t]}
                </span>
              </TabTrigger>
            ))}
          </TabsList>
        </TabsRoot>

        <div className="flex items-center gap-vesper-3">
          <TextInput
            type="search"
            aria-label={`Search ${TAB_LABEL[tab]}`}
            iconLeft={<Search width={16} height={16} />}
            placeholder="Title or author"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="min-w-0 flex-1 sm:max-w-80"
          />
          <Toggle
            aria-label="View"
            size="md"
            className="ml-auto"
            options={[
              tab === "finished"
                ? {
                    value: "grid",
                    icon: <ShelfIcon width={16} height={16} />,
                    ariaLabel: "Shelves",
                  }
                : {
                    value: "grid",
                    icon: <Grid width={16} height={16} />,
                    ariaLabel: "Covers",
                  },
              {
                value: "list",
                icon: <ListIcon width={16} height={16} />,
                ariaLabel: "List",
              },
            ]}
            value={view}
            onValueChange={(v) => {
              if (v !== "grid" && v !== "list") return;
              viewPrefs[tab] = v;
              setViews({ ...viewPrefs });
            }}
          />
          <IconButton
            className="sm:hidden"
            icon={<Add width={20} height={20} />}
            aria-label="Add book"
            onClick={() => openDialog({ kind: "add" })}
          />
        </div>

        {tab === "want" && books.length > 0 && (
          <Typography
            variant="copy-sm"
            className="-mt-vesper-2 tabular-nums text-vesper-text-secondary"
          >
            Nights at your usual {pace.pages} pages or {pace.minutes}
            {NBSP}minutes a night ({thisYear()} median per book).
          </Typography>
        )}

        {books.length === 0 ? (
          query.trim() ? (
            <div className="flex flex-col items-start gap-vesper-3 py-vesper-12">
              <Typography variant="copy-md">
                Nothing in {TAB_LABEL[tab]} matches “{query.trim()}”.
              </Typography>
              <TextButton onClick={() => setQuery("")}>Clear search</TextButton>
            </div>
          ) : (
            <EmptyTab tab={tab} />
          )
        ) : tab === "finished" && view === "grid" ? (
          <div className="flex flex-col gap-vesper-10">
            {[...new Set(books.map((b) => b.finishedAt!.slice(0, 4)))].map(
              (y) => {
                const ofYear = books
                  .filter((b) => b.finishedAt!.startsWith(y))
                  .toReversed();
                return (
                  <section
                    key={y}
                    aria-labelledby={`shelf-${y}`}
                    className="grid gap-x-vesper-6 gap-y-vesper-3 lg:grid-cols-[5rem_minmax(0,1fr)]"
                  >
                    <div className="flex items-baseline gap-vesper-2 lg:flex-col lg:gap-vesper-1">
                      <Typography
                        as="h2"
                        id={`shelf-${y}`}
                        variant="heading-sm"
                        className="tabular-nums"
                      >
                        {y}
                      </Typography>
                      <Typography
                        as="span"
                        variant="label-sm"
                        className="tabular-nums whitespace-nowrap text-vesper-text-tertiary"
                      >
                        {plural(ofYear.length, "book")}
                      </Typography>
                    </div>
                    <YearShelf books={ofYear} goal={0} behind={0} size={1.4} />
                  </section>
                );
              },
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-vesper-10">
            {groups.map((group) => (
              <section
                key={group.key}
                aria-label={group.label ?? TAB_LABEL[tab]}
                className="flex flex-col gap-vesper-4"
              >
                {group.label && (
                  <div className="flex items-baseline gap-vesper-3 border-b border-vesper-border-tertiary pb-vesper-2">
                    <Typography as="h2" variant="heading-xs">
                      {group.label}
                    </Typography>
                    <Typography
                      as="span"
                      variant="label-sm"
                      className="tabular-nums text-vesper-text-tertiary"
                    >
                      {group.books.length}
                    </Typography>
                  </div>
                )}
                {view === "grid" ? (
                  <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-x-vesper-5 gap-y-vesper-8 p-0 sm:grid-cols-[repeat(auto-fill,minmax(8rem,1fr))]">
                    {group.books.map((b) => (
                      <li key={b.id}>
                        <CoverTile book={b} pace={pace} />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="flex flex-col">
                    {group.books.map((b) => (
                      <BookRow
                        key={b.id}
                        book={b}
                        trailing={
                          <Menu
                            as={IconButton}
                            variant="ghost"
                            size="md"
                            icon={<Ellipses width={18} height={18} />}
                            aria-label={`Actions for ${b.title}`}
                            align="end"
                            width={220}
                            items={bookMenuItems(b)}
                          />
                        }
                      />
                    ))}
                  </div>
                )}
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function CoverTile({
  book,
  pace,
}: {
  book: Book;
  pace: { pages: number; minutes: number };
}) {
  const state = useShelf();
  const own = book.status === "reading" ? bookPace(book, state.sessions) : null;
  return (
    <a
      href={href.book(book.id)}
      aria-label={`${book.title} by ${book.author}`}
      title={`${book.title} · ${book.author}`}
      className="focus-ring group flex flex-col gap-vesper-3 rounded-vesper-2"
    >
      <div className="flex aspect-[2/3] items-end">
        <span className="block w-full transition-transform duration-vesper-fast ease-[var(--ease-out)] group-hover:-translate-y-vesper-1 group-active:scale-[0.98]">
          <Cover book={book} size="md" fluid />
        </span>
      </div>
      <span className="flex min-w-0 flex-col gap-vesper-1">
        {book.status === "reading" && (
          <>
            <ProgressBar
              value={percent(book)}
              size="sm"
              className="progress-neutral"
              aria-label={`${percent(book)}% read`}
            />
            <Typography
              as="span"
              variant="copy-xs"
              className="tabular-nums text-vesper-text-secondary"
            >
              {percent(book)}%
              {own?.nightsLeft
                ? ` · ${own.nightsLeft}${NBSP}${own.nightsLeft === 1 ? "night" : "nights"} left`
                : ""}
            </Typography>
          </>
        )}
        {book.status === "finished" && (
          <Typography
            as="span"
            variant="copy-xs"
            className="tabular-nums text-vesper-text-tertiary"
          >
            {formatDate(book.finishedAt!)}
          </Typography>
        )}
        {book.status === "want" && (
          <Typography
            as="span"
            variant="copy-xs"
            className="flex flex-col tabular-nums text-vesper-text-tertiary"
          >
            <span>{lengthLabel(book)}</span>
            <span>
              About{" "}
              {nightsFor(
                book.length,
                book.format === "audio" ? pace.minutes : pace.pages,
              )}
              {NBSP}nights<span className="sr-only"> at your usual rate</span>
            </span>
          </Typography>
        )}
      </span>
    </a>
  );
}

function EmptyTab({ tab }: { tab: Tab }) {
  const copy: Record<Tab, { title: string; body: string }> = {
    reading: {
      title: "No books in progress",
      body: "Start a book from Want to read, or find one in the catalog.",
    },
    want: {
      title: "Nothing saved for later",
      body: "Books you want to read next wait here, so the next one is easy to pick.",
    },
    finished: {
      title: "No finished books yet",
      body: "Each book you finish goes on this year’s shelf.",
    },
  };
  return (
    <div className="flex flex-col items-start gap-vesper-4 py-vesper-12">
      <div className="flex items-end gap-vesper-1" aria-hidden="true">
        {[52, 64, 58].map((h, i) => (
          <span
            key={i}
            className="block w-vesper-4 rounded-[2px] border border-dashed border-vesper-border-secondary"
            style={{ height: h }}
          />
        ))}
      </div>
      <div className="flex flex-col gap-vesper-2">
        <Typography as="h2" variant="heading-sm">
          {copy[tab].title}
        </Typography>
        <Typography
          variant="copy-md"
          className="max-w-[48ch] text-vesper-text-secondary"
        >
          {copy[tab].body}
        </Typography>
      </div>
      <Button
        iconLeft={<Add width={16} height={16} />}
        onClick={() => openDialog({ kind: "add" })}
      >
        Add book
      </Button>
    </div>
  );
}
