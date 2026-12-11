import { useEffect, useState } from "react";

import { Button } from "@tenstorrent/vesper/button";
import { FormInputMessage } from "@tenstorrent/vesper/form-input-message";
import { IconButton } from "@tenstorrent/vesper/icon-button";
import { Add } from "@tenstorrent/vesper/icons";
import { Modal } from "@tenstorrent/vesper/modal";
import { TextInput } from "@tenstorrent/vesper/text-input";
import { addToast } from "@tenstorrent/vesper/toast";
import { Toggle } from "@tenstorrent/vesper/toggle";
import { Typography } from "@tenstorrent/vesper/typography";

import type { Book } from "../data/types";

import {
  addDays,
  dateKey,
  startOfToday,
  thisYear,
  todayKey,
} from "../lib/dates";
import { clock, duration, num, NBSP } from "../lib/format";
import {
  bookPace,
  finishDate,
  finishedIn,
  goalPace,
  nightsFor,
} from "../lib/stats";
import { href, navigate } from "../router";
import { actions, getState, hasGoal, useShelf } from "../store";
import { closeDialog } from "../ui";
import { MinusIcon } from "./icons";
import { ShelfStrip } from "./YearShelf";

/** the id of a book finished in this page load, so the shelf can place it */
export let justFinished: string | null = null;

/** keeps the book just finished for the shelf (on submit, never while rendering) */
function rememberFinished(bookId: string) {
  justFinished = bookId;
}

export function LogSessionModal({ bookId }: { bookId: string }) {
  const state = useShelf();
  const book = state.books.find((b) => b.id === bookId);
  const audio = book?.format === "audio";
  const pace = book ? bookPace(book, state.sessions) : null;
  const rate = pace?.perNight ?? (book?.format === "audio" ? 30 : 15);
  const usual = Math.max(1, Math.round(rate));
  // start from the usual night, so that the main button works straight away
  const [value, setValue] = useState(() =>
    book
      ? String(
          book.format === "audio"
            ? Math.min(usual, book.length - book.position)
            : Math.min(book.length, book.position + usual),
        )
      : "",
  );
  const [minutes, setMinutes] = useState("");
  const [night, setNight] = useState("tonight");
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() =>
      document.getElementById("log-value")?.focus(),
    );
    return () => cancelAnimationFrame(id);
  }, []);

  if (!book) return null;

  const parsed = value.trim() === "" ? null : Number(value);
  // paper and ebook: the page you stopped at; audio: minutes listened tonight
  const target =
    parsed === null ? null : audio ? book.position + parsed : parsed;
  const amount = target === null ? 0 : target - book.position;
  let error: string | null = null;
  if (parsed !== null && !Number.isFinite(parsed)) error = "Enter a number.";
  else if (target !== null && !audio && target <= book.position)
    error = `You stopped at page ${book.position} last time. Enter a later page.`;
  else if (target !== null && audio && parsed! <= 0)
    error = "Enter the minutes you listened.";
  else if (target !== null && target > book.length)
    error = audio
      ? `That’s past the end. ${duration(book.length - book.position)} are left.`
      : `This edition has ${book.length} pages.`;
  const valid = target !== null && !error;
  const finishes = valid && target >= book.length;

  const quick = audio ? [15, 30, 45, 60] : [10, 20, 30];

  const spent =
    minutes.trim() !== "" && Number(minutes) > 0
      ? Number(minutes)
      : audio
        ? Math.round(amount / 1.25)
        : Math.round(amount / 0.8);

  function save() {
    setTouched(true);
    if (!valid || !book) return;
    const date =
      night === "tonight" ? todayKey() : dateKey(addDays(startOfToday(), -1));
    const result = actions.logSession(book.id, target, spent, date);
    closeDialog();
    if (result.finished) {
      rememberFinished(book.id);
      const count = finishedIn(getState().books, thisYear()).length;
      addToast({
        content: `Finished ${book.title}. That’s book ${count} of ${getState().goal} this year.`,
        variant: "success",
        timeout: 8000,
        action: {
          content: "See shelf",
          handler: () => navigate(href.year()),
          altText: "Open the Year page",
        },
      });
      return;
    }
    const session = result.session;
    addToast({
      content: audio
        ? `Logged ${duration(amount)}`
        : `Logged ${amount} ${amount === 1 ? "page" : "pages"}`,
      timeout: 5000,
      action: session
        ? {
            content: "Undo",
            handler: () => actions.removeSession(session.id),
            altText: "Undo logging",
          }
        : undefined,
    });
  }

  return (
    <Modal
      open
      onOpenChange={(open) => !open && closeDialog()}
      title={
        finishes ? "Finish the book" : audio ? "Log listening" : "Log reading"
      }
      description={
        <span className="inline-flex items-center gap-vesper-2">
          {book.title}
        </span>
      }
      width={460}
      className="sheet-on-phone"
    >
      <form
        className="flex flex-col gap-vesper-6"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        {/* where you were, and tonight's stretch drawn on top of it */}
        <div className="flex flex-col gap-vesper-2">
          <div
            className="relative h-vesper-2 overflow-hidden rounded-vesper-1 bg-vesper-tint-neutral-200"
            aria-hidden="true"
          >
            <span
              className="absolute inset-y-0 left-0 bg-vesper-icon-secondary"
              style={{ width: `${(book.position / book.length) * 100}%` }}
            />
            {valid && (
              <span
                className="absolute inset-y-0 bg-vesper-background-accent-base"
                style={{
                  left: `${(book.position / book.length) * 100}%`,
                  width: `${(amount / book.length) * 100}%`,
                }}
              />
            )}
          </div>
          <Typography
            variant="copy-sm"
            className="tabular-nums text-vesper-text-secondary"
          >
            {audio
              ? `Listened to ${clock(book.position)} of ${clock(book.length)}`
              : `Last stopped at page ${book.position} of ${book.length}`}
          </Typography>
        </div>

        <div className="flex flex-col gap-vesper-2">
          <Typography as="label" htmlFor="log-value" variant="label-sm">
            {audio ? "Minutes listened" : "Stopped at page"}
          </Typography>
          <div className="flex items-center gap-vesper-2">
            <IconButton
              type="button"
              variant="tertiary"
              size="lg"
              icon={<MinusIcon width={20} height={20} />}
              aria-label={audio ? "5 minutes less" : "One page back"}
              onClick={() => {
                const base =
                  parsed !== null && Number.isFinite(parsed)
                    ? parsed
                    : audio
                      ? 0
                      : book.position;
                setValue(
                  String(
                    Math.max(audio ? 0 : book.position, base - (audio ? 5 : 1)),
                  ),
                );
              }}
            />
            <TextInput
              id="log-value"
              type="number"
              inputMode="numeric"
              size="lg"
              min={0}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={
                audio ? "30" : String(Math.min(book.length, book.position + 18))
              }
              variant={touched && error ? "error" : "default"}
              aria-describedby="log-preview"
              className="min-w-0 flex-1 [&_input]:text-center [&_input]:font-[family-name:var(--vesper-font-sans)] [&_input]:text-[1.75rem] [&_input]:tabular-nums"
            />
            <IconButton
              type="button"
              variant="tertiary"
              size="lg"
              icon={<Add width={20} height={20} />}
              aria-label={audio ? "5 minutes more" : "One page on"}
              onClick={() => {
                const base =
                  parsed !== null && Number.isFinite(parsed)
                    ? parsed
                    : audio
                      ? 0
                      : book.position;
                setValue(
                  String(
                    Math.min(
                      audio ? book.length - book.position : book.length,
                      base + (audio ? 5 : 1),
                    ),
                  ),
                );
              }}
            />
          </div>
          <div className="flex flex-wrap gap-vesper-2">
            {quick.map((n) => (
              <Button
                key={n}
                type="button"
                size="sm"
                variant="subtle"
                onClick={() => {
                  if (audio) return setValue(String(n));
                  const base =
                    Number.isFinite(parsed) && parsed !== null
                      ? parsed
                      : book.position;
                  setValue(String(Math.min(book.length, base + n)));
                }}
              >
                {audio ? `${n} min` : `+${n}`}
              </Button>
            ))}
            <Button
              type="button"
              size="sm"
              variant="subtle"
              onClick={() =>
                setValue(
                  String(audio ? book.length - book.position : book.length),
                )
              }
            >
              To the end
            </Button>
          </div>
          <div id="log-preview" className="min-h-vesper-6" aria-live="polite">
            {error && (touched || (target !== null && target > book.length)) ? (
              <FormInputMessage variant="error" size="lg">
                {error}
              </FormInputMessage>
            ) : valid && finishes ? (
              <FinishPreview book={book} />
            ) : valid ? (
              <Typography
                variant="copy-sm"
                className="tabular-nums text-vesper-text-secondary"
              >
                {(() => {
                  const left = book.length - target;
                  const nightsLeft = nightsFor(left, rate);
                  const days = Math.max(
                    1,
                    Math.round(nightsLeft / Math.max(0.05, pace?.share ?? 1)),
                  );
                  const head = audio
                    ? `${duration(amount)} tonight · ${clock(left)} to go`
                    : `${num(amount)}${NBSP}${amount === 1 ? "page" : "pages"} tonight · ${num(left)} to go`;
                  return `${head} · ${audio ? "ends" : "finish"} around ${finishDate(days)}`;
                })()}
              </Typography>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-vesper-4 sm:grid-cols-2">
          <div className="flex flex-col gap-vesper-2">
            <Typography as="span" id="log-night-label" variant="label-sm">
              When
            </Typography>
            <Toggle
              aria-labelledby="log-night-label"
              size="md"
              options={[
                { value: "tonight", text: "Tonight" },
                { value: "yesterday", text: "Last night" },
              ]}
              value={night}
              onValueChange={(v) => v && setNight(v)}
            />
          </div>
          <div className="flex flex-col gap-vesper-2">
            <Typography as="label" htmlFor="log-minutes" variant="label-sm">
              {audio ? "Time spent, minutes (optional)" : "Minutes, optional"}
            </Typography>
            <TextInput
              id="log-minutes"
              type="number"
              inputMode="numeric"
              min={1}
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
              placeholder={valid && spent > 0 ? `about ${spent}` : "25"}
            />
          </div>
        </div>

        <div className="flex justify-end gap-vesper-2">
          <Button type="button" variant="tertiary" onClick={closeDialog}>
            Cancel
          </Button>
          <Button type="submit" disabled={!valid}>
            {finishes ? "Finish book" : audio ? "Log listening" : "Log reading"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/** finishing, previewed as its result: the book's spine joins this year's shelf */
function FinishPreview({ book }: { book: Book }) {
  const state = useShelf();
  const year = thisYear();
  const shelf = finishedIn(state.books, year);
  const landed: Book = {
    ...book,
    status: "finished",
    position: book.length,
    finishedAt: todayKey(),
  };
  const count = shelf.length + 1;
  const pace = goalPace(state.goal, count);
  const goalSet = hasGoal(state);
  return (
    <div className="flex flex-col gap-vesper-3">
      <ShelfStrip
        books={[...shelf.slice(-6), landed]}
        newId={landed.id}
        highlightId={landed.id}
        slots={goalSet ? Math.min(4, pace.left) : 0}
        behind={goalSet ? pace.behind : 0}
      />
      <Typography
        variant="copy-sm"
        className="tabular-nums text-vesper-text-secondary"
      >
        Book {count}
        {goalSet ? ` of ${state.goal}` : " this year"}
        {goalSet && pace.left === 0
          ? " · goal reached"
          : goalSet && pace.diff < 0
            ? ` · ${-pace.diff} behind pace now`
            : goalSet
              ? " · on pace now"
              : ""}
      </Typography>
    </div>
  );
}
