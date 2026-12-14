import { useSyncExternalStore } from "react";

import type {
  Book,
  Format,
  Note,
  Session,
  ShelfState,
  Status,
} from "./data/types";

import { emptyState, makeBook, seedState } from "./data/seed";
import { todayKey } from "./lib/dates";

const KEY = "shelf-v2:state";

/** saved data in the format this version of the app writes */
function isShelfState(value: unknown): value is ShelfState {
  return (
    typeof value === "object" &&
    value !== null &&
    "version" in value &&
    value.version === 1
  );
}

function load(): ShelfState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (isShelfState(parsed)) return parsed;
    }
  } catch {
    // blocked storage or unreadable data: the sample library loads instead
  }
  return seedState();
}

let state: ShelfState = load();
const listeners = new Set<() => void>();

function set(next: ShelfState) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // storage full or blocked: keep working in memory
  }
  listeners.forEach((l) => l());
}

window.addEventListener("storage", (event) => {
  if (event.key === KEY) {
    state = load();
    listeners.forEach((l) => l());
  }
});

export function useShelf() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

export const getState = () => state;

/** whether the reader has chosen a goal (older saved data always had one) */
export const hasGoal = (s: ShelfState) => s.goalSet !== false;

const uid = (prefix: string) =>
  `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const patchBook = (id: string, patch: Partial<Book>) =>
  state.books.map((b) => (b.id === id ? { ...b, ...patch } : b));

function restoreAt<T extends { id: string }>(
  list: T[],
  item: T,
  index: number,
): T[] {
  if (list.some((x) => x.id === item.id)) return list;
  return [...list.slice(0, index), item, ...list.slice(index)];
}

function restoreAll<T extends { id: string }>(
  list: T[],
  removed: { item: T; index: number }[],
): T[] {
  return removed.reduce(
    (next, { item, index }) => restoreAt(next, item, index),
    list,
  );
}

function removedWhere<T>(list: T[], match: (item: T) => boolean) {
  return list.flatMap((item, index) => (match(item) ? [{ item, index }] : []));
}

export const actions = {
  logSession(bookId: string, to: number, minutes: number, date = todayKey()) {
    const book = state.books.find((b) => b.id === bookId);
    if (!book) return { finished: false };
    const target = Math.max(0, Math.min(book.length, Math.round(to)));
    const session: Session = {
      id: uid("s"),
      bookId,
      date,
      from: book.position,
      to: target,
      minutes: Math.max(1, Math.round(minutes)),
    };
    const finished = target >= book.length;
    set({
      ...state,
      sessions: [...state.sessions, session],
      books: patchBook(bookId, {
        position: target,
        lastReadAt: date,
        status: finished ? "finished" : "reading",
        startedAt: book.startedAt ?? date,
        finishedAt: finished ? date : undefined,
      }),
    });
    return { finished, session };
  },

  removeSession(sessionId: string) {
    const index = state.sessions.findIndex((s) => s.id === sessionId);
    const session = state.sessions[index];
    if (!session) return () => {};
    const book = state.books.find((b) => b.id === session.bookId);
    const rewound = book !== undefined && book.position === session.to;
    set({
      ...state,
      sessions: state.sessions.filter((s) => s.id !== sessionId),
      books:
        book && book.position === session.to
          ? patchBook(book.id, {
              position: session.from,
              status: book.status === "finished" ? "reading" : book.status,
              finishedAt: undefined,
            })
          : state.books,
    });
    return () => {
      const current = state.books.find((b) => b.id === session.bookId);
      if (!current) return;
      set({
        ...state,
        sessions: restoreAt(state.sessions, session, index),
        books:
          rewound && current.position === session.from
            ? patchBook(current.id, {
                position: book.position,
                status: book.status,
                finishedAt: book.finishedAt,
              })
            : state.books,
      });
    };
  },

  addBook(catalogId: string, format: Format, status: Status, position = 0) {
    const book = makeBook(catalogId, format, todayKey());
    if (state.books.some((b) => b.id === book.id)) return book.id;
    book.status = status;
    if (status === "reading") {
      book.startedAt = todayKey();
      book.position = Math.max(
        0,
        Math.min(book.length - 1, Math.round(position)),
      );
    }
    set({ ...state, books: [book, ...state.books] });
    return book.id;
  },

  setStatus(bookId: string, status: Status) {
    const book = state.books.find((b) => b.id === bookId);
    if (!book) return () => {};
    const today = todayKey();
    const patch: Partial<Book> = { status };
    if (status === "reading") {
      patch.startedAt = book.startedAt ?? today;
      patch.finishedAt = undefined;
      if (book.position >= book.length) patch.position = 0;
    }
    if (status === "finished") {
      patch.finishedAt = today;
      patch.position = book.length;
      patch.lastReadAt = today;
    }
    if (status === "want") {
      patch.position = 0;
      patch.startedAt = undefined;
      patch.finishedAt = undefined;
    }
    set({ ...state, books: patchBook(bookId, patch) });
    return () => {
      const current = state.books.find((b) => b.id === bookId);
      if (
        !current ||
        current.status !== status ||
        current.position !== (patch.position ?? book.position)
      )
        return;
      set({
        ...state,
        books: patchBook(bookId, {
          status: book.status,
          position: book.position,
          startedAt: book.startedAt,
          finishedAt: book.finishedAt,
          lastReadAt: book.lastReadAt,
        }),
      });
    };
  },

  removeBook(bookId: string) {
    const index = state.books.findIndex((b) => b.id === bookId);
    const book = state.books[index];
    if (!book) return () => {};
    const sessions = removedWhere(state.sessions, (s) => s.bookId === bookId);
    const notes = removedWhere(state.notes, (n) => n.bookId === bookId);
    set({
      ...state,
      books: state.books.filter((b) => b.id !== bookId),
      sessions: state.sessions.filter((s) => s.bookId !== bookId),
      notes: state.notes.filter((n) => n.bookId !== bookId),
    });
    return () => {
      if (state.books.some((b) => b.id === bookId)) return;
      set({
        ...state,
        books: restoreAt(state.books, book, index),
        sessions: restoreAll(state.sessions, sessions),
        notes: restoreAll(state.notes, notes),
      });
    };
  },

  addNote(bookId: string, kind: Note["kind"], text: string, at?: number) {
    const note: Note = {
      id: uid("n"),
      bookId,
      kind,
      text: text.trim(),
      at,
      createdAt: todayKey(),
    };
    set({ ...state, notes: [note, ...state.notes] });
    return note;
  },

  removeNote(noteId: string) {
    const index = state.notes.findIndex((n) => n.id === noteId);
    const note = state.notes[index];
    if (!note) return () => {};
    set({ ...state, notes: state.notes.filter((n) => n.id !== noteId) });
    return () => {
      if (!state.books.some((b) => b.id === note.bookId)) return;
      set({ ...state, notes: restoreAt(state.notes, note, index) });
    };
  },

  setGoal(goal: number) {
    set({ ...state, goal: Math.max(1, Math.round(goal)), goalSet: true });
  },

  reset(kind: "sample" | "empty") {
    set(kind === "sample" ? seedState() : emptyState());
  },
};
