import { useEffect, useState } from "react";

import { Button } from "@tenstorrent/vesper/button";
import { Modal } from "@tenstorrent/vesper/modal";
import { TextArea } from "@tenstorrent/vesper/text-area";
import { TextInput } from "@tenstorrent/vesper/text-input";
import { addToast } from "@tenstorrent/vesper/toast";
import { Toggle } from "@tenstorrent/vesper/toggle";
import { Typography } from "@tenstorrent/vesper/typography";

import { clock } from "../lib/format";
import { actions, useShelf } from "../store";
import { closeDialog } from "../ui";

export function NoteModal({
  bookId,
  initialKind = "quote",
}: {
  bookId: string;
  initialKind?: "quote" | "note";
}) {
  const state = useShelf();
  const book = state.books.find((b) => b.id === bookId);
  const [kind, setKind] = useState<"quote" | "note">(initialKind);
  const [text, setText] = useState("");
  const [at, setAt] = useState(() =>
    book && book.position > 0 && book.format !== "audio"
      ? String(book.position)
      : "",
  );

  useEffect(() => {
    const id = requestAnimationFrame(() =>
      document.getElementById("note-text")?.focus(),
    );
    return () => cancelAnimationFrame(id);
  }, []);

  if (!book) return null;
  const audio = book.format === "audio";

  function save() {
    if (!book || !text.trim()) return;
    const n = at.trim() === "" ? undefined : Number(at);
    const note = actions.addNote(
      book.id,
      kind,
      text,
      Number.isFinite(n) ? n : undefined,
    );
    closeDialog();
    addToast({
      content: kind === "quote" ? "Quote saved" : "Note saved",
      timeout: 5000,
      action: {
        content: "Undo",
        handler: () => actions.removeNote(note.id),
        altText: "Delete it again",
      },
    });
  }

  return (
    <Modal
      open
      onOpenChange={(open) => !open && closeDialog()}
      title={kind === "quote" ? "Save a quote" : "Write a note"}
      description={book.title}
      width={520}
      className="sheet-on-phone"
    >
      <form
        className="flex flex-col gap-vesper-6"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <Toggle
          aria-label="Kind"
          size="md"
          className="self-start"
          options={[
            { value: "quote", text: "Quote" },
            { value: "note", text: "Note" },
          ]}
          value={kind}
          onValueChange={(v) => {
            if (v === "quote" || v === "note") setKind(v);
          }}
        />
        <div className="flex flex-col gap-vesper-2">
          <Typography as="label" htmlFor="note-text" variant="label-sm">
            {kind === "quote" ? "Passage" : "Note"}
          </Typography>
          <TextArea
            id="note-text"
            height={140}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={
              kind === "quote"
                ? "There was a wall. It did not look important."
                : "The wall in the first sentence comes back."
            }
          />
        </div>
        <div className="flex max-w-[12rem] flex-col gap-vesper-2">
          <Typography as="label" htmlFor="note-at" variant="label-sm">
            {audio ? "Minute (optional)" : "Page (optional)"}
          </Typography>
          <TextInput
            id="note-at"
            type="number"
            inputMode="numeric"
            min={0}
            value={at}
            onChange={(e) => setAt(e.target.value)}
            placeholder={audio ? String(Math.round(book.position)) : "212"}
            aria-describedby={audio ? "note-at-help" : undefined}
          />
          {audio && (
            <Typography
              id="note-at-help"
              variant="copy-xs"
              className="text-vesper-text-secondary"
            >
              You’re at {clock(book.position)}, which is minute{" "}
              {Math.round(book.position)}.
            </Typography>
          )}
        </div>
        <div className="flex justify-end gap-vesper-2">
          <Button type="button" variant="tertiary" onClick={closeDialog}>
            Cancel
          </Button>
          <Button type="submit" disabled={!text.trim()}>
            {kind === "quote" ? "Save quote" : "Save note"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
