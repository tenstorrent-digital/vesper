import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
} from "react";

import { Tooltip } from "@tenstorrent/vesper/tooltip";
import { Typography } from "@tenstorrent/vesper/typography";

import type { Book } from "../data/types";

import { catalogById } from "../data/catalog";
import { formatDate, monthShort, parseKey } from "../lib/dates";
import { href } from "../router";
import { genreColor } from "./Cover";

let playedEntrance = false;

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

const pagesOf = (book: Book) => catalogById.get(book.catalogId)?.pages ?? 300;

/** spine thickness from page count, height varies a little per book like a real shelf */
export function spineSize(book: Book, scale = 1) {
  const pages = pagesOf(book);
  return {
    width: Math.round(Math.max(14, Math.min(46, pages / 13)) * scale),
    height: Math.round(
      (112 + (hash(book.id) % 6) * 7 + Math.min(18, pages / 60)) * scale,
    ),
  };
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver(([entry]) =>
      setWidth(entry.contentRect.width),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

/**
 * Every spine follows the same rule. Its title is set as large as fits (down
 * to 8.5px), in two columns on wide spines, and left off when it doesn't fit.
 */
function spineText(book: Book, width: number, height: number, base: number) {
  if (width < 13) return null;
  const room = (size: number) => (height * 0.66) / (size * 0.55);
  for (let size = base; size >= 8.5; size -= 0.5) {
    if (book.title.length <= room(size)) return { size, columns: 1 };
    if (width >= 26 && book.title.length <= room(size) * 1.8)
      return { size, columns: 2 };
  }
  return null;
}

export function Spine({
  book,
  width,
  height,
  compact = false,
  className = "",
  style,
  dim = false,
  tooltip = true,
  raised = false,
  onPick,
}: {
  book: Book;
  width: number;
  height: number;
  compact?: boolean;
  className?: string;
  style?: CSSProperties;
  dim?: boolean;
  tooltip?: boolean;
  /** lifted off the shelf: selected, or just put there */
  raised?: boolean;
  /** touch: the first tap picks the spine, the second opens the book */
  onPick?: (event: MouseEvent<HTMLAnchorElement>) => void;
}) {
  const text = spineText(book, width, height, compact ? 9.5 : 10.5);
  const label = `${book.title} by ${book.author}${book.finishedAt ? `, finished ${formatDate(book.finishedAt)}` : ""}`;
  const link = (
    <a
      href={href.book(book.id)}
      aria-label={label}
      className={`group focus-ring relative block shrink-0 rounded-[2px] before:absolute before:-inset-x-px before:-inset-y-vesper-2 before:content-[''] ${className}`}
      style={{ width, height, ...style }}
      onClick={onPick}
    >
      <span
        className={`flex h-full w-full flex-col overflow-hidden rounded-[2px] shadow-[inset_0_0_0_1px_var(--vesper-color-alpha-contrast-200)] transition-[transform,opacity,filter] duration-vesper-fast ease-[var(--ease-out)] ${raised ? "-translate-y-vesper-2" : "group-hover:-translate-y-vesper-1"}`}
        style={dim ? { opacity: 0.5, filter: "saturate(0.35)" } : undefined}
      >
        <span
          className="block shrink-0"
          style={{ height: "13%", background: genreColor(book.genre) }}
        />
        <span
          className="flex min-h-0 flex-1 items-center justify-center overflow-hidden py-vesper-1"
          style={{ background: "var(--cover-paper)" }}
        >
          {text && (
            <span
              className="vertical-title overflow-hidden"
              style={{
                color: "var(--cover-ink)",
                fontSize: text.size,
                lineHeight: 1.15,
                fontWeight: 500,
                maxHeight: "100%",
                maxWidth: "100%",
                whiteSpace: text.columns === 1 ? "nowrap" : "normal",
                textWrap: "balance",
              }}
            >
              {book.title}
            </span>
          )}
        </span>
        <span
          className="block shrink-0"
          style={{ height: "17%", background: genreColor(book.genre) }}
        />
      </span>
    </a>
  );
  if (!tooltip) return link;
  return (
    <Tooltip
      content={`${book.title} · ${book.finishedAt ? formatDate(book.finishedAt) : book.author}`}
      delayDuration={150}
    >
      {link}
    </Tooltip>
  );
}

function Slot({
  width,
  height,
  behind,
  patternId,
}: {
  width: number;
  height: number;
  behind: boolean;
  patternId: string;
}) {
  return (
    <svg width={width} height={height} aria-hidden="true" className="shrink-0">
      <rect
        x="0.5"
        y="0.5"
        width={width - 1}
        height={height - 1}
        rx="2"
        style={{
          fill: behind ? `url(#${patternId})` : "transparent",
          stroke: behind
            ? "var(--vesper-color-icon-tertiary)"
            : "var(--vesper-color-border-secondary)",
          strokeDasharray: "3 3",
        }}
      />
    </svg>
  );
}

export function HatchDefs({ id }: { id: string }) {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true">
      <defs>
        <pattern
          id={id}
          width="5"
          height="5"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect
            width="1.5"
            height="5"
            style={{ fill: "var(--vesper-color-icon-tertiary)", opacity: 0.7 }}
          />
        </pattern>
      </defs>
    </svg>
  );
}

const ShelfEdge = () => (
  <div className="h-[3px] rounded-[1px] bg-vesper-border-strong" />
);

type Item =
  | { kind: "book"; book: Book; width: number; height: number; index: number }
  | {
      kind: "slot";
      behind: boolean;
      width: number;
      height: number;
      index: number;
    };

/**
 * Shows the year's shelf, with every book finished this year as a spine whose
 * thickness comes from its page count. Empty slots follow for the books the
 * goal still needs, hatched for the ones you're behind on.
 */
export function YearShelf({
  books,
  goal,
  behind,
  newId,
  entrance = false,
  size = 1,
}: {
  books: Book[];
  goal: number;
  /** how many books you're behind an even pace */
  behind: number;
  newId?: string | null;
  /** play the one-time entrance (only the Year page does) */
  entrance?: boolean;
  /** spine size multiplier, for a roomier bookcase */
  size?: number;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [animate] = useState(() => entrance && !playedEntrance);
  const [picked, setPicked] = useState<string | null>(null);
  const [coarse] = useState(
    () =>
      typeof matchMedia === "function" &&
      matchMedia("(pointer: coarse)").matches,
  );
  const pickedBook = books.find((b) => b.id === picked);
  const patternId = useId().replace(/:/g, "");

  useEffect(() => {
    if (width > 0 && entrance) playedEntrance = true;
  }, [width, entrance]);

  const compact = width > 0 && width < 640;
  const scale = (compact ? 0.78 : 1) * size;
  const gap = 2;

  let items: Item[] = books.map((book, index) => ({
    kind: "book",
    book,
    ...spineSize(book, scale),
    index,
  }));
  const avgWidth = Math.round(
    items.reduce((sum, i) => sum + i.width, 0) / Math.max(1, items.length) ||
      22 * scale,
  );
  const missing = Math.max(0, goal - books.length);
  for (let i = 0; i < missing; i++) {
    items.push({
      kind: "slot",
      behind: i < behind,
      width: avgWidth,
      height: Math.round(118 * scale),
      index: books.length + i,
    });
  }

  // fit onto as few shelves as the width allows, with the books spread evenly
  const avail = Math.max(200, width);
  const total = items.reduce((s, i) => s + i.width + gap, 0);
  if (total > avail && total < avail * 1.2) {
    const k = (avail - items.length * gap) / (total - items.length * gap);
    items = items.map((i) => ({
      ...i,
      width: Math.max(8, Math.floor(i.width * k)),
    }));
  }
  const shelves = Math.max(
    1,
    Math.ceil(items.reduce((s, i) => s + i.width + gap, 0) / avail),
  );
  const target = items.reduce((s, i) => s + i.width + gap, 0) / shelves;
  const rows: Item[][] = [];
  let row: Item[] = [];
  let used = 0;
  for (const item of items) {
    const next = used + item.width + gap;
    if (
      row.length &&
      (next > avail || (used >= target && rows.length < shelves - 1))
    ) {
      rows.push(row);
      row = [];
      used = 0;
    }
    row.push(item);
    used += item.width + gap;
  }
  if (row.length) rows.push(row);

  let lastMonth = -1;

  return (
    <div ref={ref} className="flex flex-col gap-vesper-6">
      <HatchDefs id={patternId} />
      {width > 0 &&
        rows.map((shelf, r) => (
          <div key={r} className="flex w-fit max-w-full flex-col">
            <div className="flex items-end" style={{ gap }}>
              {shelf.map((item) =>
                item.kind === "slot" ? (
                  <Slot
                    key={`slot-${item.index}`}
                    width={item.width}
                    height={item.height}
                    behind={item.behind}
                    patternId={patternId}
                  />
                ) : (
                  <Spine
                    key={item.book.id}
                    book={item.book}
                    width={item.width}
                    height={item.height}
                    compact={compact}
                    className={
                      item.book.id === newId
                        ? "spine-new"
                        : animate
                          ? "spine-enter"
                          : ""
                    }
                    style={{ ["--i" as string]: item.index }}
                    raised={item.book.id === picked}
                    dim={!!picked && item.book.id !== picked}
                    tooltip={!coarse}
                    onPick={
                      coarse
                        ? (e) => {
                            if (picked === item.book.id) return;
                            e.preventDefault();
                            setPicked(item.book.id);
                          }
                        : undefined
                    }
                  />
                ),
              )}
            </div>
            <ShelfEdge />
            {/* month labels under the first book of each month */}
            <div className="relative flex h-vesper-5" style={{ gap }}>
              {shelf.map((item) => {
                let label: string | null = null;
                if (item.kind === "book") {
                  const m = parseKey(item.book.finishedAt!).getMonth();
                  if (m !== lastMonth) {
                    lastMonth = m;
                    label = monthShort.format(parseKey(item.book.finishedAt!));
                  }
                }
                return (
                  <span
                    key={`m-${item.index}`}
                    className="relative shrink-0"
                    style={{ width: item.width }}
                  >
                    {label && (
                      <Typography
                        as="span"
                        variant="label-xs"
                        className="absolute top-vesper-2 left-0 whitespace-nowrap text-vesper-text-tertiary"
                      >
                        {label}
                      </Typography>
                    )}
                  </span>
                );
              })}
            </div>
            {pickedBook &&
              shelf.some(
                (i) => i.kind === "book" && i.book.id === pickedBook.id,
              ) && (
                <div className="flex items-baseline justify-between gap-vesper-3 pt-vesper-1">
                  <Typography
                    as="span"
                    variant="copy-sm"
                    className="min-w-0 truncate"
                  >
                    {pickedBook.title}
                    <span className="text-vesper-text-tertiary">
                      {" "}
                      · {formatDate(pickedBook.finishedAt!)}
                    </span>
                  </Typography>
                  <Typography
                    as="a"
                    href={href.book(pickedBook.id)}
                    variant="label-sm"
                    className="focus-ring inline-flex min-h-vesper-10 shrink-0 items-center rounded-vesper-half text-vesper-text-link-default"
                  >
                    Open
                  </Typography>
                </div>
              )}
          </div>
        ))}
    </div>
  );
}

/** a short run of shelf: some spines (one highlighted), then optional empty slots */
export function ShelfStrip({
  books,
  highlightId,
  slots = 0,
  behind = 0,
  align = "start",
  newId,
}: {
  books: Book[];
  highlightId?: string;
  slots?: number;
  behind?: number;
  align?: "start" | "center";
  newId?: string | null;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const patternId = useId().replace(/:/g, "");
  const gap = 2;
  const compact = width > 0 && width < 480;
  const scale = compact ? 0.72 : 0.86;
  const sized = books.map((b) => ({ book: b, ...spineSize(b, scale) }));
  const avg = Math.round(
    sized.reduce((s, i) => s + i.width, 0) / Math.max(1, sized.length) ||
      20 * scale,
  );
  // drop books from the far end until everything fits
  let shown = sized;
  const fits = (list: typeof sized, n: number) =>
    list.reduce((s, i) => s + i.width + gap, 0) + n * (avg + gap) <= width;
  let slotCount = slots;
  if (width > 0) {
    while (
      !fits(shown, slotCount) &&
      slotCount > 0 &&
      slotCount > shown.length / 3
    )
      slotCount--;
    while (shown.length > 1 && !fits(shown, slotCount)) {
      const hi = shown.findIndex((s) => s.book.id === highlightId);
      // keep the highlighted book roughly centered
      if (hi >= 0 && hi < shown.length / 2) shown = shown.slice(0, -1);
      else shown = shown.slice(1);
    }
  }
  return (
    <div ref={ref} className="flex flex-col">
      <HatchDefs id={patternId} />
      {width > 0 && (
        <div
          className={`flex w-fit flex-col ${align === "center" ? "self-center" : ""}`}
        >
          <div className="flex items-end" style={{ gap }}>
            {shown.map((s) => (
              <Spine
                key={s.book.id}
                book={s.book}
                width={s.width}
                height={s.height}
                compact
                dim={!!highlightId && s.book.id !== highlightId}
                raised={s.book.id === highlightId}
                className={s.book.id === newId ? "spine-new" : ""}
              />
            ))}
            {Array.from({ length: slotCount }, (_, i) => (
              <Slot
                key={i}
                width={avg}
                height={Math.round(118 * scale)}
                behind={i < behind}
                patternId={patternId}
              />
            ))}
          </div>
          <ShelfEdge />
        </div>
      )}
    </div>
  );
}
