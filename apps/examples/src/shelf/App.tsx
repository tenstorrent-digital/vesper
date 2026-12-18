import { useEffect } from "react";

import { Toasts } from "@tenstorrent/vesper/toast";

import { AddBookSheet } from "./components/AddBookSheet";
import { GoalModal } from "./components/GoalModal";
import { LogSessionModal } from "./components/LogSessionModal";
import { NoteModal } from "./components/NoteModal";
import { Shell } from "./components/Shell";
import { useRoute } from "./router";
import { BookScreen } from "./screens/Book";
import { LibraryScreen } from "./screens/Library";
import { NotesScreen } from "./screens/Notes";
import { ReadingScreen } from "./screens/Reading";
import { YearScreen } from "./screens/Year";
import { actions, getState } from "./store";
import { openDialog, useDialog } from "./ui";

export function App() {
  const { route, params, hash } = useRoute();
  const dialog = useDialog();

  // URL hooks so every state can be linked and screenshotted:
  // ?sample=empty|demo resets the data, ?open=log|quote|add|goal opens a dialog
  const sample = params.get("sample");
  const open = params.get("open");
  const focus = params.get("book");
  useEffect(() => {
    if (sample === "empty" || sample === "demo")
      actions.reset(sample === "empty" ? "empty" : "sample");
  }, [sample]);
  const routeBookId = route.name === "book" ? route.id : null;
  useEffect(() => {
    if (!open) return;
    const reading = getState()
      .books.filter((b) => b.status === "reading")
      .toSorted((a, b) =>
        (a.lastReadAt ?? "") < (b.lastReadAt ?? "") ? 1 : -1,
      );
    const bookId = focus ?? routeBookId ?? reading[0]?.id;
    if (open === "add") openDialog({ kind: "add" });
    else if (open === "goal") openDialog({ kind: "goal" });
    else if (bookId && open === "log") openDialog({ kind: "log", bookId });
    else if (bookId && (open === "quote" || open === "note"))
      openDialog({ kind: "note", bookId, noteKind: open });
    // the whole hash, so following the same ?open link again reopens it
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [open, focus, routeBookId, hash]);

  useEffect(() => {
    window.scrollTo(0, 0);
    // a new page starts at the top: the effect runs when the route changes,
    // without reading it
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [route.name, routeBookId]);

  const titles = {
    reading: "Reading",
    library: "Library",
    book: "Book",
    notes: "Quotes and notes",
    year: "Year",
  };
  useEffect(() => {
    document.title = `${titles[route.name]} · Shelf`;
  });

  return (
    <>
      <Shell route={route}>
        {route.name === "reading" && <ReadingScreen focusId={focus} />}
        {route.name === "library" && <LibraryScreen tab={route.tab} />}
        {route.name === "book" && <BookScreen id={route.id} />}
        {route.name === "notes" && <NotesScreen />}
        {route.name === "year" && <YearScreen />}
      </Shell>
      {dialog?.kind === "log" && (
        <LogSessionModal key={dialog.bookId} bookId={dialog.bookId} />
      )}
      {dialog?.kind === "note" && (
        <NoteModal
          key={dialog.bookId}
          bookId={dialog.bookId}
          initialKind={dialog.noteKind}
        />
      )}
      {dialog?.kind === "goal" && <GoalModal />}
      <AddBookSheet
        open={dialog?.kind === "add"}
        initialQuery={dialog?.kind === "add" ? dialog.query : undefined}
      />
      <Toasts />
    </>
  );
}
