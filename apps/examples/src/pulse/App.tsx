import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
} from "react";

import { Button } from "@tenstorrent/vesper/button";
import { IconButton } from "@tenstorrent/vesper/icon-button";
import { Reset, Trash } from "@tenstorrent/vesper/icons";
import { Material } from "@tenstorrent/vesper/material";
import { Select } from "@tenstorrent/vesper/select";
import { ThemeSwitcher } from "@tenstorrent/vesper/theme-switcher";
import { addToast, Toasts } from "@tenstorrent/vesper/toast";
import { Tooltip } from "@tenstorrent/vesper/tooltip";
import { Typography } from "@tenstorrent/vesper/typography";

import { AppLogo } from "../shared/app-logo";
import { examplePath } from "../shared/paths";
import { KeyboardIcon, ShuffleIcon } from "./components/icons";
import { ShortcutsModal } from "./components/ShortcutsModal";
import { StepGrid } from "./components/StepGrid";
import { Transport } from "./components/Transport";
import { isMac, useMediaQuery, useReducedMotion } from "./hooks";
import { PRESETS, TRACKS, isPatternEmpty, type TrackId } from "./patterns";
import { loadState, reducer, saveState } from "./state";
import { useSequencer } from "./useSequencer";

const PRESET_OPTIONS = PRESETS.map((p) => ({ value: p.id, label: p.name }));

/** Keys typed into these elements belong to them, not to the global shortcuts */
const ownsKeys = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    target.closest(
      'input:not([type="range"]), textarea, select, [role="combobox"], [role="menu"], [role="listbox"], [role="option"], [role="menuitem"], dialog',
    ) !== null);

/** Controls that Space activates natively */
const CONTROLS =
  'button, a[href], input, [role="button"], [role="switch"], [role="checkbox"], [role="radio"], [role="tab"]';

/**
 * Space plays and stops the loop. When a keyboard user has moved focus to
 * another control, Space activates that control as usual. A control that was
 * clicked keeps focus, but Space still plays: `pointerControl` remembers it.
 * (Chrome turns on :focus-visible as soon as a key is pressed, so it can't tell
 * us.)
 */
const spaceIsNative = (
  target: EventTarget | null,
  pointerControl: Element | null,
) => {
  if (!(target instanceof HTMLElement)) return false;
  const control = target.closest<HTMLElement>(CONTROLS);
  if (
    !control ||
    control.classList.contains("pad") ||
    control.matches('input[type="range"]')
  )
    return false;
  return control !== pointerControl;
};

/** Pads, sliders and the theme switcher use arrow keys themselves */
const arrowsAreNative = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  target.closest(
    '.pad, input[type="range"], [role="slider"], [role="radiogroup"], .vesper-theme-switcher',
  ) !== null;

const isSlider = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.matches('input[type="range"]') ||
    target.closest('[role="slider"]') !== null);

/** Clockwise from the top left, one square per beat in Vesper's four brand colours */
const LOGO_CELLS = [
  { x: 4, y: 4, color: "mint" },
  { x: 13, y: 4, color: "purple" },
  { x: 13, y: 13, color: "pink" },
  { x: 4, y: 13, color: "yellow" },
] as const;

/** Pulse's mark, drawn on the 24px grid of the app logo */
function Logo({ beat }: { beat: number | null }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={24}
      height={24}
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        width="24"
        height="24"
        rx="6"
        fill="var(--vesper-color-background-inverse-primary)"
      />
      {LOGO_CELLS.map((cell, i) => {
        // at rest the mark shows the mint green and pink squares; while playing, the square for the current beat lights up
        const lit = beat === null ? i === 0 || i === 2 : beat === i;
        return (
          <rect
            key={i}
            x={cell.x}
            y={cell.y}
            width="7"
            height="7"
            rx="1.5"
            className="logo-cell"
            data-lit={lit ? cell.color : undefined}
          />
        );
      })}
    </svg>
  );
}

export function App() {
  const [state, dispatch] = useReducer(reducer, undefined, loadState);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const seq = useSequencer(state);
  const reducedMotion = useReducedMotion();
  const compact = useMediaQuery("(max-width: 39.999rem)");
  const { playing, toggle, trigger } = seq;

  // save a moment after the last change
  useEffect(() => {
    const id = window.setTimeout(() => saveState(state), 250);
    return () => window.clearTimeout(id);
  }, [state]);

  useEffect(() => {
    if (seq.audioError) {
      addToast({
        variant: "danger",
        content: `Audio couldn't start (${seq.audioError}). Press Play to try again, or open Pulse in a browser with Web Audio.`,
        timeout: 10000,
      });
    }
  }, [seq.audioError]);

  // the loaded preset goes in the URL, so a preset can be shared or bookmarked
  useEffect(() => {
    const url = new URL(window.location.href);
    if (state.presetId) url.searchParams.set("preset", state.presetId);
    else url.searchParams.delete("preset");
    if (url.href !== window.location.href)
      window.history.replaceState(null, "", url);
  }, [state.presetId]);

  // hear a pad as you switch it on, unless the loop is already playing it
  const playingRef = useRef(playing);
  useLayoutEffect(() => {
    playingRef.current = playing;
  }, [playing]);
  const onStepOn = useCallback(
    (id: TrackId, accent: boolean) => {
      if (!playingRef.current) trigger(id, accent);
    },
    [trigger],
  );

  const taps = useRef<number[]>([]);
  const tap = useCallback(() => {
    const now = performance.now();
    const last = taps.current.at(-1);
    if (last === undefined || now - last > 2000) taps.current = [];
    taps.current = [...taps.current, now].slice(-6);
    const t = taps.current;
    if (t.length >= 2) {
      const avg = (t[t.length - 1] - t[0]) / (t.length - 1);
      dispatch({ type: "setBpm", bpm: 60000 / avg });
    }
  }, []);

  const stateRef = useRef(state);
  useLayoutEffect(() => {
    stateRef.current = state;
  }, [state]);

  // and right away if the page is going away mid-debounce
  useEffect(() => {
    const flush = () => saveState(stateRef.current);
    window.addEventListener("pagehide", flush);
    return () => window.removeEventListener("pagehide", flush);
  }, []);

  const clear = useCallback(() => {
    if (isPatternEmpty(stateRef.current.pattern)) return;
    dispatch({ type: "clear" });
    addToast({
      content: "Pattern cleared",
      timeout: 5000,
      action: {
        content: "Undo",
        handler: () => dispatch({ type: "undo" }),
        altText: "Press Command or Control and Z to undo",
      },
    });
  }, []);

  const stepPreset = useCallback((by: number) => {
    const index = PRESETS.findIndex((p) => p.id === stateRef.current.presetId);
    const next =
      index === -1
        ? by > 0
          ? 0
          : PRESETS.length - 1
        : (index + by + PRESETS.length) % PRESETS.length;
    dispatch({ type: "loadPreset", id: PRESETS[next].id });
  }, []);

  useEffect(() => {
    let spaceHandled = false;
    let pointerControl: Element | null = null;
    const onPointerDown = (e: PointerEvent) => {
      pointerControl =
        e.target instanceof Element ? e.target.closest(CONTROLS) : null;
    };
    const onFocusIn = (e: FocusEvent) => {
      if (
        pointerControl &&
        e.target instanceof Node &&
        !pointerControl.contains(e.target)
      )
        pointerControl = null;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || shortcutsOpen || ownsKeys(e.target)) return;
      const { bpm, swing } = stateRef.current;

      if (
        (e.metaKey || e.ctrlKey) &&
        !e.altKey &&
        e.key.toLowerCase() === "z"
      ) {
        e.preventDefault();
        dispatch({ type: "undo" });
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const digit = /^Digit([1-8])$/.exec(e.code);
      if (digit) {
        const track = TRACKS[Number(digit[1]) - 1].id;
        e.preventDefault();
        if (e.shiftKey) dispatch({ type: "toggleMute", track });
        else if (!e.repeat) trigger(track);
        return;
      }

      const arrows = !arrowsAreNative(e.target) && !isSlider(e.target);
      switch (e.key) {
        case " ":
          if (spaceIsNative(e.target, pointerControl)) return;
          e.preventDefault();
          spaceHandled = true;
          if (!e.repeat) toggle();
          return;
        case "ArrowUp":
        case "ArrowDown":
          if (!arrows) return;
          e.preventDefault();
          dispatch({
            type: "setBpm",
            bpm: bpm + (e.key === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 10 : 1),
          });
          return;
        case "ArrowLeft":
        case "ArrowRight":
          if (!arrows) return;
          e.preventDefault();
          dispatch({
            type: "setSwing",
            swing:
              swing + (e.key === "ArrowRight" ? 1 : -1) * (e.shiftKey ? 5 : 1),
          });
          return;
        case "t":
        case "T":
          if (!e.repeat) tap();
          return;
        case "r":
        case "R":
          dispatch({ type: "randomize" });
          return;
        case "Backspace":
        case "Delete":
          e.preventDefault();
          clear();
          return;
        case "[":
          stepPreset(-1);
          return;
        case "]":
          stepPreset(1);
          return;
        case "?":
          e.preventDefault();
          setShortcutsOpen(true);
          return;
      }
    };
    // when Space played or stopped, keep it from also clicking the mouse-focused button on release
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === " " && spaceHandled) {
        e.preventDefault();
        // `spaceHandled` is declared inside this effect, so its handlers can
        // reassign it
        // oxlint-disable-next-line react/immutability
        spaceHandled = false;
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("focusin", onFocusIn);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("focusin", onFocusIn);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [shortcutsOpen, toggle, trigger, tap, clear, stepPreset]);

  const beat =
    playing && !reducedMotion && seq.playStep !== null
      ? Math.floor(seq.playStep / 4)
      : null;
  const undoKeys = isMac() ? "⌘Z" : "Ctrl+Z";

  return (
    <div className="mx-auto flex w-full max-w-[88rem] flex-col gap-vesper-4 px-vesper-3 pb-vesper-4 sm:gap-vesper-5 sm:px-vesper-8 sm:pb-vesper-6">
      <a
        href="#sequencer"
        className="sr-only rounded-vesper-1 bg-vesper-background-inverse-primary px-vesper-3 py-vesper-2 text-vesper-text-inverse-primary focus:not-sr-only focus:fixed focus:top-vesper-2 focus:left-vesper-2 focus:z-50"
      >
        Skip to the sequencer
      </a>
      {/* the logo row: 56px tall, with the mark at the content's left edge */}
      <header className="flex h-vesper-14 items-center justify-between gap-vesper-4">
        {/* the app's name is the page's title */}
        <h1 translate="no">
          <AppLogo
            name="Pulse"
            mark={<Logo beat={beat} />}
            href={examplePath("pulse")}
          />
        </h1>
        <div className="flex items-center gap-vesper-2">
          <Tooltip content="Keyboard shortcuts (?)">
            <IconButton
              className="hidden! sm:inline-flex!"
              variant="ghost"
              size="sm"
              icon={<KeyboardIcon />}
              aria-label="Keyboard shortcuts"
              onClick={() => setShortcutsOpen(true)}
            />
          </Tooltip>
          <ThemeSwitcher size="sm" />
        </div>
      </header>

      <main className="flex flex-col gap-vesper-4 sm:gap-vesper-5">
        <Transport
          engine={seq.engine}
          playing={playing}
          playStep={seq.playStep}
          bpm={state.bpm}
          swing={state.swing}
          master={state.master}
          dispatch={dispatch}
          onToggle={toggle}
          onTap={tap}
        />

        <Material
          as="section"
          id="sequencer"
          tabIndex={-1}
          aria-labelledby="sequencer-heading"
          className="flex flex-col gap-vesper-4 p-vesper-3 outline-none sm:p-vesper-5"
        >
          <h2 id="sequencer-heading" className="sr-only">
            Sequencer
          </h2>
          <div className="flex flex-wrap items-center justify-between gap-vesper-3">
            <div className="flex min-w-0 flex-1 items-center gap-vesper-2 sm:flex-none">
              <Select
                size="sm"
                aria-label="Preset pattern"
                placeholder="Custom pattern"
                options={PRESET_OPTIONS}
                value={state.presetId}
                onValueChange={(id) =>
                  id && dispatch({ type: "loadPreset", id })
                }
                className="min-w-0 flex-1 sm:w-52 sm:flex-none"
              />
              <Tooltip content="Randomize (R)">
                {compact ? (
                  <IconButton
                    size="sm"
                    variant="subtle"
                    icon={<ShuffleIcon />}
                    aria-label="Randomize"
                    onClick={() => dispatch({ type: "randomize" })}
                  />
                ) : (
                  <Button
                    size="sm"
                    variant="subtle"
                    iconLeft={<ShuffleIcon />}
                    onClick={() => dispatch({ type: "randomize" })}
                  >
                    Randomize
                  </Button>
                )}
              </Tooltip>
              <Tooltip content="Clear (Backspace)">
                {compact ? (
                  <IconButton
                    size="sm"
                    variant="tertiary"
                    icon={<Trash />}
                    aria-label="Clear"
                    onClick={clear}
                  />
                ) : (
                  <Button
                    size="sm"
                    variant="tertiary"
                    iconLeft={<Trash />}
                    onClick={clear}
                  >
                    Clear
                  </Button>
                )}
              </Tooltip>
              <Tooltip content={`Undo (${undoKeys})`}>
                <IconButton
                  size="sm"
                  variant="ghost"
                  icon={<Reset />}
                  aria-label="Undo last pattern change"
                  disabled={state.past.length === 0}
                  onClick={() => dispatch({ type: "undo" })}
                />
              </Tooltip>
            </div>
            <div
              className="hidden items-center gap-vesper-4 sm:flex"
              aria-hidden="true"
            >
              <span className="flex items-center gap-vesper-2">
                <span
                  className="pad pointer-events-none h-4! w-4! min-w-0!"
                  data-state="on"
                />
                <Typography
                  as="span"
                  variant="copy-xs"
                  className="whitespace-nowrap text-vesper-text-tertiary"
                >
                  Hit
                </Typography>
              </span>
              <span className="flex items-center gap-vesper-2">
                <span
                  className="pad pointer-events-none h-4! w-4! min-w-0!"
                  data-state="accent"
                />
                <Typography
                  as="span"
                  variant="copy-xs"
                  className="whitespace-nowrap text-vesper-text-tertiary"
                >
                  Accent (Shift-click)
                </Typography>
              </span>
            </div>
          </div>

          <StepGrid
            pattern={state.pattern}
            mixer={state.mixer}
            playStep={seq.playStep}
            dispatch={dispatch}
            onStepOn={onStepOn}
            onAudition={trigger}
          />
        </Material>
      </main>

      <footer className="flex flex-wrap items-center justify-between gap-vesper-2 text-vesper-text-tertiary">
        <Typography
          variant="copy-xs"
          className="hidden items-center gap-vesper-1 sm:flex"
        >
          Press
          <Typography
            as="kbd"
            variant="label-xxs-mono"
            className="keycap h-5! min-w-5!"
          >
            ?
          </Typography>
          for shortcuts
        </Typography>
        <Typography variant="copy-xs">
          Your pattern and mix are saved in this browser.
        </Typography>
      </footer>

      <ShortcutsModal open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
      <Toasts />
    </div>
  );
}
