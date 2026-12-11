import type { Dispatch, ReactNode } from "react";

import { Accordion } from "@tenstorrent/vesper/accordion";
import { Button } from "@tenstorrent/vesper/button";
import { Stop } from "@tenstorrent/vesper/icons";
import { Material } from "@tenstorrent/vesper/material";
import { Slider } from "@tenstorrent/vesper/slider";
import { Tooltip } from "@tenstorrent/vesper/tooltip";
import { Typography } from "@tenstorrent/vesper/typography";

import type { DrumEngine } from "../audio/engine";

import { useMediaQuery, useReducedMotion } from "../hooks";
import { BPM_MAX, BPM_MIN, SWING_MAX, SWING_MIN, type Action } from "../state";
import { MetronomeIcon, PlayIcon } from "./icons";
import { Scope } from "./Scope";

interface TransportProps {
  engine: DrumEngine;
  playing: boolean;
  playStep: number | null;
  bpm: number;
  swing: number;
  master: number;
  dispatch: Dispatch<Action>;
  onToggle: () => void;
  onTap: () => void;
}

const percent = new Intl.NumberFormat(undefined, { style: "percent" });
const swingLabel = (swing: number) =>
  swing === 50
    ? "Straight"
    : swing === 66 || swing === 67
      ? "Triplet"
      : percent.format(swing / 100);

/** Every parameter shares one anatomy: the label on the left and the value on the right, with the slider underneath */
function Param({
  label,
  value,
  children,
}: {
  label: string;
  value: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-vesper-2">
      <div className="flex min-h-6 items-end justify-between gap-vesper-3">
        <Typography
          as="span"
          variant="label-xs-mono"
          className="uppercase text-vesper-text-tertiary"
        >
          {label}
        </Typography>
        {value}
      </div>
      {children}
    </div>
  );
}

const Value = ({ children }: { children: ReactNode }) => (
  <Typography
    as="output"
    variant="label-sm-mono"
    className="tabular-nums"
    aria-live="off"
  >
    {children}
  </Typography>
);

function PlayButton({
  playing,
  onToggle,
  compact,
}: {
  playing: boolean;
  onToggle: () => void;
  compact?: boolean;
}) {
  return (
    <Tooltip content={playing ? "Stop (Space)" : "Play (Space)"}>
      <Button
        size={compact ? "md" : "lg"}
        iconLeft={playing ? <Stop /> : <PlayIcon />}
        onClick={onToggle}
        className={`play-button shrink-0 justify-start! ${compact ? "w-28" : "w-36"}`}
      >
        {playing ? "Stop" : "Play"}
      </Button>
    </Tooltip>
  );
}

function TempoReadout({
  bpm,
  onTap,
  compact,
}: {
  bpm: number;
  onTap: () => void;
  compact?: boolean;
}) {
  return (
    <span className="flex items-center gap-vesper-3">
      <span className="flex items-baseline gap-vesper-1">
        <Typography
          as="output"
          variant={compact ? "heading-md" : "heading-lg"}
          className="min-w-[3ch] text-right tabular-nums leading-vesper-none!"
          aria-live="off"
        >
          {bpm}
        </Typography>
        <Typography
          as="span"
          variant="label-xs-mono"
          className="text-vesper-text-tertiary"
        >
          BPM
        </Typography>
      </span>
      <Tooltip content="Tap tempo (T)">
        <Button
          size="xs"
          variant="tertiary"
          iconLeft={<MetronomeIcon />}
          onClick={onTap}
          aria-label="Tap tempo"
        >
          Tap
        </Button>
      </Tooltip>
    </span>
  );
}

export function Transport(props: TransportProps) {
  const {
    engine,
    playing,
    playStep,
    bpm,
    swing,
    master,
    dispatch,
    onToggle,
    onTap,
  } = props;
  const compact = useMediaQuery("(max-width: 39.999rem)");
  const reducedMotion = useReducedMotion();

  const tempoSlider = (
    <Slider
      min={BPM_MIN}
      max={BPM_MAX}
      value={bpm}
      onValueChange={(v) => dispatch({ type: "setBpm", bpm: v })}
      thumbAriaLabel="Tempo in beats per minute"
    />
  );
  const swing$ = (
    <Param label="Swing" value={<Value>{swingLabel(swing)}</Value>}>
      <Slider
        min={SWING_MIN}
        max={SWING_MAX}
        value={swing}
        onValueChange={(v) => dispatch({ type: "setSwing", swing: v })}
        thumbAriaLabel="Swing percentage"
      />
    </Param>
  );
  const master$ = (
    <Param label="Master" value={<Value>{master}</Value>}>
      <Slider
        min={0}
        max={100}
        value={master}
        onValueChange={(v) => dispatch({ type: "setMaster", volume: v })}
        thumbAriaLabel="Master volume"
      />
    </Param>
  );

  if (compact) {
    return (
      <Material
        as="section"
        variant="raised"
        aria-labelledby="transport-heading"
        className="flex flex-col gap-vesper-3 p-vesper-3"
      >
        <h2 id="transport-heading" className="sr-only">
          Transport
        </h2>
        <div className="flex items-center justify-between gap-vesper-3">
          <PlayButton playing={playing} onToggle={onToggle} compact />
          <TempoReadout bpm={bpm} onTap={onTap} compact />
        </div>
        <Accordion title="Tempo and mix">
          <div className="flex flex-col gap-vesper-4 pt-vesper-2 pb-vesper-1">
            <Param label="Tempo" value={<Value>{bpm}</Value>}>
              {tempoSlider}
            </Param>
            {swing$}
            {master$}
          </div>
        </Accordion>
      </Material>
    );
  }

  const bar =
    playStep === null
      ? null
      : { beat: Math.floor(playStep / 4) + 1, sixteenth: (playStep % 4) + 1 };

  return (
    <Material
      as="section"
      variant="raised"
      aria-labelledby="transport-heading"
      className="grid grid-cols-[auto_minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)] items-end gap-x-vesper-6 gap-y-vesper-4 p-vesper-5 lg:grid-cols-[auto_minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,0.8fr)_minmax(12rem,1.1fr)]"
    >
      <h2 id="transport-heading" className="sr-only">
        Transport
      </h2>
      <div className="self-center">
        <PlayButton playing={playing} onToggle={onToggle} />
      </div>
      <Param label="Tempo" value={<TempoReadout bpm={bpm} onTap={onTap} />}>
        {tempoSlider}
      </Param>
      {swing$}
      {master$}
      <Material
        variant="inset"
        className="relative col-span-4 h-14 self-stretch overflow-hidden lg:col-span-1 lg:h-auto lg:min-h-16"
      >
        <Scope engine={engine} playing={playing} still={reducedMotion} />
        <Typography
          as="span"
          variant="label-xxs-mono"
          className="absolute top-vesper-1 left-vesper-2 text-vesper-text-tertiary"
          aria-hidden="true"
        >
          {bar ? `BEAT ${bar.beat}.${bar.sixteenth}` : "STOPPED"}
        </Typography>
      </Material>
    </Material>
  );
}
