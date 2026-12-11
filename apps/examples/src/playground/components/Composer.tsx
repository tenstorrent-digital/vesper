import { memo, type RefObject, useState } from "react";

import { IconButton } from "@tenstorrent/vesper/icon-button";
import { ArrowUp, Stop } from "@tenstorrent/vesper/icons";
import { TextArea } from "@tenstorrent/vesper/text-area";
import { Typography } from "@tenstorrent/vesper/typography";

import { countTokens, formatNumber } from "../lib/types";

const isMac =
  typeof navigator !== "undefined" &&
  /Mac|iPhone|iPad/.test(navigator.platform);
export const MOD_KEY = isMac ? "⌘" : "Ctrl";

interface ComposerProps {
  /** Called with the trimmed message; the composer clears itself */
  onSend: (text: string) => void;
  onStop: () => void;
  onShowShortcuts: () => void;
  isGenerating: boolean;
  placeholder?: string;
  textAreaRef?: RefObject<HTMLTextAreaElement | null>;
  /** Mirrors the unsent text, so the code view can include it without re-rendering the app per keystroke */
  draftRef?: RefObject<string>;
}

/** Its text is local state, and typing re-renders only the composer */
export const Composer = memo(function Composer({
  onSend,
  onStop,
  onShowShortcuts,
  isGenerating,
  placeholder = "Send a message…",
  textAreaRef,
  draftRef,
}: ComposerProps) {
  const [value, setValue] = useState("");

  const update = (next: string) => {
    setValue(next);
    if (draftRef) draftRef.current = next;
  };

  const submit = () => {
    const text = value.trim();
    if (!text || isGenerating) {
      textAreaRef?.current?.focus();
      return;
    }
    onSend(text);
    update("");
  };

  return (
    <div className="flex flex-col gap-vesper-2">
      <div className="relative">
        <TextArea
          ref={textAreaRef}
          aria-label="Message"
          name="message"
          autoComplete="off"
          placeholder={placeholder}
          value={value}
          // Grows with its content (field-sizing), from one quiet line up to ~10 lines
          style={{ height: undefined }}
          onChange={(event) => update(event.target.value)}
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing
            ) {
              // Enter never interrupts a reply in progress; Stop or Esc does
              event.preventDefault();
              submit();
            }
          }}
          className="block max-h-60 min-h-vesper-12 py-vesper-4 pr-vesper-12 field-sizing-content"
        />
        {/* With 16px text padding, 8px from the bottom lines the button up with the first line */}
        <div className="absolute bottom-vesper-2 right-vesper-2">
          {isGenerating ? (
            <IconButton
              size="sm"
              variant="contrast"
              icon={<Stop />}
              aria-label="Stop generating"
              onClick={onStop}
            />
          ) : (
            <IconButton
              size="sm"
              icon={<ArrowUp />}
              aria-label="Send message"
              onClick={submit}
            />
          )}
        </div>
      </div>
      <div className="hide-on-touch flex items-center justify-between gap-vesper-4 px-vesper-1">
        <Typography
          variant="copy-xxs"
          className="min-w-0 truncate text-vesper-text-tertiary max-sm:invisible"
        >
          Enter to send · Shift+Enter for a new line ·{" "}
          <button
            type="button"
            onClick={onShowShortcuts}
            className="cursor-pointer rounded-vesper-half underline decoration-vesper-border-primary underline-offset-2 outline-none hover:text-vesper-text-secondary focus-visible:shadow-vesper-focus-ring"
          >
            Shortcuts
          </button>
        </Typography>
        <Typography
          as="span"
          variant="copy-xxs-mono"
          className="shrink-0 tabular-nums text-vesper-text-tertiary"
        >
          {formatNumber(countTokens(value))}&nbsp;tokens
        </Typography>
      </div>
    </div>
  );
});
