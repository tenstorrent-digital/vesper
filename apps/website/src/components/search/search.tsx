"use client";

import { Dialog } from "@base-ui/react/dialog";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { Button } from "@tenstorrent/vesper/button";
import { Search as SearchIcon } from "@tenstorrent/vesper/icons";
import { Material } from "@tenstorrent/vesper/material";

import type { SearchRecord } from "@/lib/search/types";
import { cn } from "@/lib/tailwind/cn";

import { Kbd } from "./kbd";
import { SearchPanel } from "./search-panel";
import { preloadSearchRecordsQuietly } from "./search-records";

/** whether the user is typing into something, so `/` shouldn't open search */
const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    !!target.closest("input, textarea, select, [contenteditable]"));

const subscribeToNothing = () => () => {};

/**
 * the modifier key of the search shortcut, as it's labelled on the user's
 * keyboard - `null` on the server (and while hydrating), so the shortcut is
 * only shown once it's known
 */
const useModifierKeyLabel = () =>
  useSyncExternalStore(
    subscribeToNothing,
    () => (/mac|iphone|ipad/i.test(navigator.userAgent) ? "⌘" : "Ctrl "),
    () => null,
  );

/**
 * searches the docs, in a dialog opened from the nav, or with ⌘K (Ctrl+K)
 * or `/`
 *
 * @param {SearchRecord[]} props.records - the records to search before the
 * full text is loaded, which only need their titles (see `toTitleOnlyRecord`)
 */
export function Search({ records }: { records: SearchRecord[] }) {
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const modifierKey = useModifierKeyLabel();

  const close = useCallback(() => setOpen(false), []);

  // the shortcuts work from anywhere on the page
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing) return;

      const isShortcut =
        event.key.toLowerCase() === "k" &&
        (event.metaKey || event.ctrlKey) &&
        !event.altKey &&
        !event.shiftKey;

      if (isShortcut) {
        event.preventDefault();
        setOpen((isOpen) => !isOpen);
        return;
      }

      if (event.key === "/" && !isTyping(event.target)) {
        event.preventDefault();
        setOpen(true);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // fetch the full text once the browser has nothing better to do, so it's
  // (usually) there by the time the user searches
  useEffect(() => {
    if (typeof requestIdleCallback !== "function") {
      const timeout = setTimeout(preloadSearchRecordsQuietly, 2000);
      return () => clearTimeout(timeout);
    }

    const handle = requestIdleCallback(preloadSearchRecordsQuietly, {
      timeout: 5000,
    });
    return () => cancelIdleCallback(handle);
  }, []);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger
        render={
          <Button
            variant="tertiary"
            size="sm"
            iconLeft={<SearchIcon />}
            aria-label="Search documentation"
            aria-keyshortcuts="Meta+K Control+K /"
            className="shrink-0"
          />
        }
        // (in case the user is about to search before the browser was idle)
        onPointerEnter={preloadSearchRecordsQuietly}
        onFocus={preloadSearchRecordsQuietly}
      >
        <span className="hidden md:inline">Search</span>
        {modifierKey && (
          <Kbd className="ml-vesper-2 hidden md:inline-flex">
            {modifierKey}K
          </Kbd>
        )}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop
          className={cn(
            "bg-vesper-scrim-contrast-base fixed inset-0 z-50",
            "duration-(--vesper-transition-duration-fast) transition-opacity",
            "data-ending-style:opacity-0 data-starting-style:opacity-0",
          )}
        />
        <Dialog.Viewport className="p-vesper-4 fixed inset-0 z-50 flex items-start justify-center md:pt-[12vh]">
          <Dialog.Popup
            render={<Material variant="modal" />}
            aria-label="Search documentation"
            // focus the input, even when opened by touch (which would
            // otherwise focus the popup, to keep the keyboard closed)
            initialFocus={inputRef}
            className={cn(
              "rounded-vesper-3 flex w-full max-w-[40rem] flex-col overflow-hidden",
              "max-h-[calc(100dvh-2*var(--vesper-spacing-4))] md:max-h-[min(40rem,76vh)]",
              "duration-(--vesper-transition-duration-fast) transition-[opacity,translate]",
              "data-ending-style:translate-y-vesper-2 data-ending-style:opacity-0",
              "data-starting-style:translate-y-vesper-2 data-starting-style:opacity-0",
            )}
          >
            <SearchPanel
              records={records}
              inputRef={inputRef}
              onNavigate={close}
            />
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
