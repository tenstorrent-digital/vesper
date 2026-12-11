import {
  memo,
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type Dispatch,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
} from "react";

import { Button } from "@tenstorrent/vesper/button";
import { Chip } from "@tenstorrent/vesper/chip";
import { IconButton } from "@tenstorrent/vesper/icon-button";
import { Ellipses } from "@tenstorrent/vesper/icons";
import { Menu } from "@tenstorrent/vesper/menu";
import { Slider } from "@tenstorrent/vesper/slider";
import { addToast } from "@tenstorrent/vesper/toast";
import { Tooltip } from "@tenstorrent/vesper/tooltip";
import { Typography } from "@tenstorrent/vesper/typography";

import type { Action } from "../state";

import { isAudible, type Mixer, type MixerChannel } from "../audio/engine";
import { useReducedMotion } from "../hooks";
import {
  STEPS,
  TRACKS,
  type Pattern,
  type Step,
  type TrackDef,
  type TrackId,
} from "../patterns";

const BEATS = [0, 1, 2, 3];

/** Shared column layout for the ruler, the playhead and every track row */
const ROW =
  "grid grid-cols-[8.75rem_repeat(4,minmax(0,1fr))_1.5rem] gap-x-vesper-2 sm:grid-cols-[17.5rem_repeat(4,minmax(0,1fr))_2rem] sm:gap-x-vesper-3";
const BEAT = "grid grid-cols-4 gap-vesper-1";
const EYEBROW = "uppercase text-vesper-text-tertiary";

const padLabel = (track: TrackDef, step: number, value: Step) =>
  `${track.name}, step ${step + 1}, ${value === 2 ? "accent" : value === 1 ? "on" : "off"}`;

const shortName = (track: TrackDef) =>
  track.name === "Closed hat"
    ? "C. hat"
    : track.name === "Open hat"
      ? "O. hat"
      : track.name;

interface Paint {
  value: Step;
}

interface Pointer {
  /** The pointer type of the last pointerdown on a pad, so its click isn't handled twice */
  type: string | null;
}

interface TrackRowProps {
  track: TrackDef;
  index: number;
  row: Step[];
  channel: MixerChannel;
  audible: boolean;
  playStep: number | null;
  /** The pad in this row that's in the tab order, or -1 */
  tabStep: number;
  dispatch: Dispatch<Action>;
  paint: RefObject<Paint | null>;
  pointer: RefObject<Pointer>;
  onStepOn: (track: TrackId, accent: boolean) => void;
  onAudition: (track: TrackId) => void;
  onPadFocus: (track: number, step: number) => void;
}

const nextValue = (current: Step, shift: boolean): Step => {
  if (shift) return current === 2 ? 1 : 2;
  return current ? 0 : 1;
};

const focusPad = (track: number, step: number) => {
  const t = (track + TRACKS.length) % TRACKS.length;
  const s = (step + STEPS) % STEPS;
  document.querySelector<HTMLButtonElement>(`[data-pad="${t}-${s}"]`)?.focus();
};

// Space is play/stop, even on a pad, so stop it from also clicking the pad
const onKeyUp = (e: KeyboardEvent<HTMLButtonElement>) => {
  if (e.key === " ") e.preventDefault();
};

const TrackRow = memo(function TrackRow(props: TrackRowProps) {
  const {
    track,
    index,
    row,
    channel,
    audible,
    playStep,
    tabStep,
    dispatch,
    paint,
    pointer,
    onStepOn,
    onAudition,
    onPadFocus,
  } = props;
  const lit = playStep !== null && row[playStep] > 0 && audible;
  const lower = track.name.toLowerCase();

  const apply = (step: number, value: Step) => {
    dispatch({ type: "setStep", track: track.id, step, value, record: false });
    if (value) onStepOn(track.id, value === 2);
  };

  const toggle = (step: number, shift: boolean) => {
    const value = nextValue(row[step], shift);
    dispatch({ type: "checkpoint" });
    apply(step, value);
    return value;
  };

  // mouse and pen respond on press and can paint; touch waits for the click so swipes can scroll
  const onPointerDown =
    (step: number) => (e: PointerEvent<HTMLButtonElement>) => {
      pointer.current.type = e.pointerType;
      if (e.pointerType === "touch" || e.button !== 0) return;
      const value = toggle(step, e.shiftKey);
      paint.current = { value };
    };

  // touch taps, plus keyboard and assistive tech activation, which only send a click
  const onClick = (step: number) => (e: MouseEvent<HTMLButtonElement>) => {
    const type = pointer.current.type;
    pointer.current.type = null;
    if (type === "mouse" || type === "pen") return;
    toggle(step, e.shiftKey);
  };

  const onPointerEnter = (step: number) => () => {
    const p = paint.current;
    if (p && row[step] !== p.value) apply(step, p.value);
  };

  const onKeyDown = (step: number) => (e: KeyboardEvent<HTMLButtonElement>) => {
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
    };
    const move = moves[e.key];
    if (move) {
      e.preventDefault();
      e.stopPropagation();
      focusPad(index + move[0], step + move[1]);
    } else if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      toggle(step, e.shiftKey);
    }
  };

  const clearRow = () => {
    dispatch({ type: "clearTrack", track: track.id });
    addToast({
      content: `${track.name} row cleared`,
      timeout: 5000,
      action: {
        content: "Undo",
        handler: () => dispatch({ type: "undo" }),
        altText: "Press Command or Control and Z to undo",
      },
    });
  };

  const menuItems = [
    {
      text: "Randomize row",
      onSelect: () => dispatch({ type: "randomizeTrack", track: track.id }),
    },
    {
      text: "Every beat",
      description: "Hits on 1, 2, 3 and 4",
      onSelect: () =>
        dispatch({ type: "fillTrack", track: track.id, every: 4 }),
    },
    {
      text: "Every 8th",
      description: "Hits on every other step",
      onSelect: () =>
        dispatch({ type: "fillTrack", track: track.id, every: 2 }),
    },
    {
      text: "Nudge left",
      description: "Shift the row one step earlier",
      onSelect: () =>
        dispatch({ type: "rotateTrack", track: track.id, by: -1 }),
    },
    {
      text: "Nudge right",
      description: "Shift the row one step later",
      onSelect: () => dispatch({ type: "rotateTrack", track: track.id, by: 1 }),
    },
    { text: "Clear row", style: "danger" as const, onSelect: clearRow },
  ];

  return (
    <div
      // the row's controls form one group, named after its track (a fieldset's
      // default min-content sizing could change the grid)
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="group"
      aria-label={track.name}
      className={`track-row ${ROW} items-center py-vesper-1`}
      data-silent={audible ? undefined : ""}
      style={
        {
          "--h-300": `var(--vesper-color-${track.hue}-300)`,
          "--h-500": `var(--vesper-color-${track.hue}-500)`,
          "--h-600": `var(--vesper-color-${track.hue}-600)`,
          "--h-800": `var(--vesper-color-${track.hue}-800)`,
        } as CSSProperties
      }
    >
      <div className="sticky left-0 z-10 -my-vesper-1 flex items-center gap-vesper-1 self-stretch bg-vesper-background-primary py-vesper-1 pr-vesper-1 sm:gap-vesper-2">
        <Tooltip
          content={`Play ${lower} (${index + 1})`}
          side="right"
          delayDuration={700}
        >
          <Button
            size="sm"
            variant="ghost"
            iconLeft={<span className="led" data-lit={lit || undefined} />}
            onClick={() => onAudition(track.id)}
            aria-label={`Play ${lower}`}
            className="w-[4.25rem] shrink-0 justify-start! px-vesper-1! sm:w-[6.75rem] sm:px-vesper-2!"
          >
            <span className="sm:hidden" translate="no">
              {track.short}
            </span>
            <span className="hidden sm:inline">{shortName(track)}</span>
          </Button>
        </Tooltip>
        <Tooltip
          content={`Mute ${lower} (Shift ${index + 1})`}
          delayDuration={700}
        >
          <Chip
            size="sm"
            selected={channel.mute}
            onChange={() => dispatch({ type: "toggleMute", track: track.id })}
            aria-label={`Mute ${lower}`}
            className="ms-chip w-7 justify-center!"
          >
            M
          </Chip>
        </Tooltip>
        <Tooltip content={`Solo ${lower}`} delayDuration={700}>
          <Chip
            size="sm"
            selected={channel.solo}
            onChange={() => dispatch({ type: "toggleSolo", track: track.id })}
            aria-label={`Solo ${lower}`}
            className="ms-chip w-7 justify-center!"
          >
            S
          </Chip>
        </Tooltip>
        <Slider
          min={0}
          max={100}
          value={channel.volume}
          onValueChange={(v) =>
            dispatch({ type: "setVolume", track: track.id, volume: v })
          }
          thumbAriaLabel={`${track.name} volume`}
          className="ml-vesper-1 hidden! min-w-0 flex-1 sm:block!"
        />
      </div>

      {BEATS.map((beat) => (
        <div key={beat} className={BEAT}>
          {BEATS.map((n) => {
            const step = beat * 4 + n;
            const value = row[step];
            return (
              <button
                key={step}
                type="button"
                className="pad"
                data-pad={`${index}-${step}`}
                data-group={beat % 2 ? "odd" : "even"}
                data-state={value === 2 ? "accent" : value === 1 ? "on" : "off"}
                data-current={playStep === step || undefined}
                aria-label={padLabel(track, step, value)}
                aria-pressed={value > 0}
                tabIndex={tabStep === step ? 0 : -1}
                onPointerDown={onPointerDown(step)}
                onPointerEnter={onPointerEnter(step)}
                onClick={onClick(step)}
                onKeyDown={onKeyDown(step)}
                onKeyUp={onKeyUp}
                onFocus={() => onPadFocus(index, step)}
              />
            );
          })}
        </div>
      ))}

      <Menu
        as={IconButton}
        size="xs"
        variant="ghost"
        icon={<Ellipses />}
        aria-label={`${track.name} row options`}
        items={menuItems}
        align="end"
        width={240}
      />
    </div>
  );
});

interface StepGridProps {
  pattern: Pattern;
  mixer: Mixer;
  playStep: number | null;
  dispatch: Dispatch<Action>;
  onStepOn: (track: TrackId, accent: boolean) => void;
  onAudition: (track: TrackId) => void;
}

export function StepGrid({
  pattern,
  mixer,
  playStep,
  dispatch,
  onStepOn,
  onAudition,
}: StepGridProps) {
  const paint = useRef<Paint | null>(null);
  const pointer = useRef<Pointer>({ type: null });
  const [focus, setFocus] = useState({ track: 0, step: 0 });
  const scrollerRef = useRef<HTMLDivElement>(null);
  const userScrolledAt = useRef(0);
  const reducedMotion = useReducedMotion();

  // when the grid scrolls sideways (on narrow screens), keep the playhead in view,
  // unless you've just scrolled it yourself
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (
      playStep === null ||
      !scroller ||
      scroller.scrollWidth <= scroller.clientWidth
    )
      return;
    if (performance.now() - userScrolledAt.current < 3000) return;
    const pad = scroller.querySelector(`[data-pad="0-${playStep}"]`);
    // page by beat, so a whole group of four lines up against the track column
    const groupStart = scroller.querySelector(
      `[data-pad="0-${playStep - (playStep % 4)}"]`,
    );
    if (!pad || !groupStart) return;
    const box = scroller.getBoundingClientRect();
    const p = pad.getBoundingClientRect();
    const left =
      box.left +
      (parseFloat(getComputedStyle(scroller).scrollPaddingLeft) || 0);
    if (p.left >= left - 1 && p.right <= box.right + 1) return;
    const target = groupStart.getBoundingClientRect().left - left;
    scroller.scrollTo({
      left: scroller.scrollLeft + target,
      behavior: reducedMotion ? "auto" : "smooth",
    });
  }, [playStep, reducedMotion]);

  const markUserScroll = () => {
    userScrolledAt.current = performance.now();
  };

  const onPadFocus = useCallback((track: number, step: number) => {
    setFocus((f) =>
      f.track === track && f.step === step ? f : { track, step },
    );
  }, []);

  useEffect(() => {
    const end = () => {
      paint.current = null;
      // a drag that ends on another pad never clicks the first one; forget it once the click has had its turn
      window.setTimeout(() => {
        pointer.current.type = null;
      });
    };
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    window.addEventListener("blur", end);
    return () => {
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      window.removeEventListener("blur", end);
    };
  }, []);

  return (
    <div
      ref={scrollerRef}
      onTouchStart={markUserScroll}
      onWheel={markUserScroll}
      className="scroll-pl-[9.5rem] overflow-x-auto overscroll-x-contain pb-vesper-2 sm:scroll-pl-[18.75rem]"
    >
      <div
        // the pads form one named group (a fieldset's default min-content
        // sizing could change the scrolling grid)
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="group"
        aria-label="Pattern"
        className="relative isolate min-w-[52rem] select-none sm:min-w-[54rem]"
      >
        {/* the playhead: a translucent band down the current column */}
        <div
          aria-hidden="true"
          className={`${ROW} pointer-events-none absolute inset-0 z-[1]`}
        >
          <span />
          {BEATS.map((beat) => (
            <div key={beat} className={BEAT}>
              {BEATS.map((n) => (
                <span
                  key={n}
                  className="playhead-cell"
                  data-current={playStep === beat * 4 + n || undefined}
                />
              ))}
            </div>
          ))}
          <span />
        </div>

        <div className={`${ROW} items-end pb-vesper-2`} aria-hidden="true">
          <div className="sticky left-0 z-10 -mb-vesper-2 flex items-end gap-vesper-1 self-stretch bg-vesper-background-primary pb-vesper-2 sm:gap-vesper-2">
            <Typography
              as="span"
              variant="label-xs-mono"
              className={`w-[4.25rem] pl-vesper-1 sm:w-[6.75rem] sm:pl-vesper-2 ${EYEBROW}`}
            >
              Track
            </Typography>
            <Typography
              as="span"
              variant="label-xs-mono"
              className={`w-[3.75rem] text-center ${EYEBROW}`}
            >
              M / S
            </Typography>
            <Typography
              as="span"
              variant="label-xs-mono"
              className={`ml-vesper-1 hidden sm:inline ${EYEBROW}`}
            >
              Level
            </Typography>
          </div>
          {BEATS.map((beat) => (
            <div key={beat} className={BEAT}>
              {BEATS.map((n) => {
                const step = beat * 4 + n;
                const current = playStep === step;
                return (
                  <Typography
                    key={step}
                    as="span"
                    variant="label-xs-mono"
                    className={`pt-vesper-1 text-center tabular-nums ${
                      current
                        ? "text-vesper-text-accent"
                        : n === 0
                          ? "text-vesper-text-primary"
                          : "text-vesper-text-tertiary"
                    }`}
                  >
                    {step + 1}
                  </Typography>
                );
              })}
            </div>
          ))}
          <span />
        </div>

        {TRACKS.map((track, index) => (
          <TrackRow
            key={track.id}
            track={track}
            index={index}
            row={pattern[track.id]}
            channel={mixer[track.id]}
            audible={isAudible(mixer, track.id)}
            playStep={playStep}
            tabStep={focus.track === index ? focus.step : -1}
            dispatch={dispatch}
            paint={paint}
            pointer={pointer}
            onStepOn={onStepOn}
            onAudition={onAudition}
            onPadFocus={onPadFocus}
          />
        ))}
      </div>
    </div>
  );
}
