"use client";

import { Dialog } from "@base-ui/react/dialog";
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { Search as SearchIcon } from "@tenstorrent/vesper/icons";
import { Material } from "@tenstorrent/vesper/material";
import { Typography } from "@tenstorrent/vesper/typography";

import { Kbd } from "@/components/kbd";
import type { SearchRecord } from "@/lib/search/types";
import { cn } from "@/lib/tailwind/cn";

import { useModifierKeyLabel } from "./hooks";
import { SearchPanel } from "./search-panel";
import { fitToVisualViewport, preloadSearchRecordsQuietly } from "./utils";

/**
 * searches the docs, in a dialog opened from the nav, or with ⌘K (Ctrl+K)
 * or `/`
 *
 * @param {SearchRecord[]} props.records - the records to search before the
 * full text is loaded, which only need their titles (see `toTitleOnlyRecord`)
 */
export function Search({ records }: { records: SearchRecord[] }) {
  const [open, setOpen] = useState(false);
  // changed to reset the panel (which is kept mounted) once it's closed
  const [panelKey, setPanelKey] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const modifierKey = useModifierKeyLabel();

  const close = useCallback(() => setOpen(false), []);

  const handleOpenChange = useCallback(
    (nextOpen: boolean, { reason }: Dialog.Root.ChangeEventDetails) => {
      if (!nextOpen || reason !== "trigger-press") {
        setOpen(nextOpen);
        return;
      }

      // mobile Safari only opens the on-screen keyboard for an input that's
      // focused while it handles a tap, and `initialFocus` is focused a frame
      // after the dialog opens - so the dialog is rendered open right away
      // (its contents are kept mounted, so the input's already there), and
      // the input is focused before the press is over
      flushSync(() => setOpen(true));
      inputRef.current?.focus();
    },
    [],
  );

  const resetPanelOnceClosed = useCallback((isOpen: boolean) => {
    if (!isOpen) setPanelKey((key) => key + 1);
  }, []);

  // the shortcuts work from anywhere on the page
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        document.querySelector("dialog:modal")
      ) {
        return;
      }

      const isShortcut =
        event.key.toLowerCase() === "k" &&
        (event.metaKey || event.ctrlKey) &&
        !event.altKey &&
        !event.shiftKey;

      if (isShortcut) {
        event.preventDefault();
        setOpen((isOpen) => !isOpen);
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
    <Dialog.Root
      open={open}
      onOpenChange={handleOpenChange}
      onOpenChangeComplete={resetPanelOnceClosed}
    >
      <Dialog.Trigger
        // (in case the user is about to search before the browser was idle)
        onPointerEnter={preloadSearchRecordsQuietly}
        onFocus={preloadSearchRecordsQuietly}
        render={
          <Typography
            as="button"
            variant="copy-xs"
            className={cn(
              "h-8 md:w-56 gap-vesper-2 px-vesper-2 flex items-center rounded-vesper-2 text-vesper-text-tertiary md:cursor-text cursor-pointer",
              "bg-vesper-tint-neutral-100 border border-vesper-border-secondary",
              "focus-visible:border-vesper-border-strong hover:border-vesper-border-primary",
            )}
          />
        }
      >
        <SearchIcon className="size-4 shrink-0 text-vesper-icon-secondary" />
        <span className="md:block hidden">Search</span>
        {modifierKey && (
          <Kbd className="ml-auto hidden md:inline-flex normal-case">
            {modifierKey}K
          </Kbd>
        )}
      </Dialog.Trigger>
      {/* (see `handleOpenChange`) */}
      <Dialog.Portal keepMounted>
        <Dialog.Backdrop
          className={cn(
            "bg-vesper-scrim-contrast-base fixed inset-0 z-50 min-h-dvh",
            // iOS 26+ Safari doesn't draw `fixed` elements under its toolbars,
            // and tints its toolbars to match them (even after they're gone),
            // so the backdrop is positioned against `body` instead (see
            // `body` in `globals.css`)
            "supports-[-webkit-touch-callout:none]:absolute",
            "duration-(--vesper-transition-duration-fast) transition-opacity",
            "data-ending-style:opacity-0 data-starting-style:opacity-0",
          )}
        />
        <Dialog.Viewport
          // covers only the part of the page that's on screen, so the popup
          // doesn't run under the on-screen keyboard (only while it's open,
          // since it's kept mounted)
          ref={open ? fitToVisualViewport : undefined}
          className={cn(
            "p-vesper-4 fixed inset-x-0 z-50 flex items-start justify-center md:pt-[12vh]",
            "top-[var(--visual-viewport-top,0px)] h-[var(--visual-viewport-height,100dvh)]",
          )}
        >
          <Dialog.Popup
            render={<Material variant="modal" />}
            aria-label="Search documentation"
            // focus the input, even when opened by touch (which would
            // otherwise focus the popup, to keep the keyboard closed) - when
            // opened by the trigger, it's already focused (see
            // `handleOpenChange`)
            initialFocus={inputRef}
            className={cn(
              "rounded-vesper-3 flex w-full max-w-[40rem] flex-col overflow-hidden",
              // (`100%` is the height of the viewport, inside its padding)
              "max-h-full md:max-h-[min(40rem,76vh,100%)]",
              "duration-(--vesper-transition-duration-fast) transition-[opacity,translate]",
              "data-ending-style:translate-y-vesper-2 data-ending-style:opacity-0",
              "data-starting-style:translate-y-vesper-2 data-starting-style:opacity-0",
            )}
          >
            <SearchPanel
              key={panelKey}
              open={open}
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
