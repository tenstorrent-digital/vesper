import { type ReactNode, useId, useRef } from "react";

import { IconButton } from "@tenstorrent/vesper/icon-button";
import { Add, Minus } from "@tenstorrent/vesper/icons";
import { Slider } from "@tenstorrent/vesper/slider";
import { Typography } from "@tenstorrent/vesper/typography";

/** Section heading: one style per screen (heading-sm) */
export function SectionTitle({
  children,
  aside,
  id,
  as = "h2",
}: {
  children: ReactNode;
  aside?: ReactNode;
  id?: string;
  as?: "h1" | "h2";
}) {
  return (
    <div className="flex items-baseline justify-between gap-vesper-3">
      <Typography as={as} variant="heading-sm" id={id}>
        {children}
      </Typography>
      {aside}
    </div>
  );
}

/** Group label, in Vesper's eyebrow style (label-xs-mono, uppercase, tertiary) */
export function Eyebrow({
  children,
  as = "h3",
  id,
  className = "",
}: {
  children: ReactNode;
  as?: "h3" | "h4" | "span" | "p";
  id?: string;
  className?: string;
}) {
  return (
    <Typography
      as={as}
      variant="label-xs-mono"
      id={id}
      className={`eyebrow ${className}`}
    >
      {children}
    </Typography>
  );
}

/** A labelled slider row: label on the left, formatted value on the right */
export function SliderField({
  label,
  value,
  display,
  hint,
  min,
  max,
  step = 1,
  onChange,
  icon,
  aside,
}: {
  label: string;
  value: number;
  /** formatted value, also used as the slider's aria-valuetext ("23 °C") */
  display: string;
  hint?: string;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  icon?: ReactNode;
  aside?: ReactNode;
}) {
  const wrapper = useRef<HTMLDivElement>(null);
  // Vesper's Slider doesn't expose the thumb input's id, so a <label htmlFor> can't
  // point at it; clicking the label focuses the thumb instead.
  const focusThumb = () =>
    wrapper.current
      ?.querySelector<HTMLInputElement>('input[type="range"]')
      ?.focus();
  return (
    <div ref={wrapper} className="flex flex-col gap-vesper-2">
      <div className="flex flex-wrap items-center justify-between gap-x-vesper-3 gap-y-vesper-1">
        <span className="flex min-w-0 items-center gap-vesper-1">
          {icon && (
            <span className="flex text-vesper-icon-tertiary" aria-hidden>
              {icon}
            </span>
          )}
          <Typography
            as="span"
            variant="copy-sm"
            className="cursor-default"
            onClick={focusThumb}
          >
            {label}
          </Typography>
        </span>
        <span className="flex items-center gap-vesper-3">
          <Typography
            as="span"
            variant="copy-sm-bold"
            className="tabular"
            aria-hidden
          >
            {display}
          </Typography>
          {aside}
        </span>
      </div>
      <Slider
        min={min}
        max={max}
        step={step}
        value={value}
        onValueChange={onChange}
        thumbAriaLabel={label}
        valueLabel={display}
        // Vesper's slider control is 16px tall; pad it (without moving the layout) so the
        // whole 40px band around the track accepts touches
        className="[&>*]:-my-vesper-3 [&>*]:py-vesper-3"
      />
      {hint && (
        <Typography variant="copy-xs" className="text-vesper-text-tertiary">
          {hint}
        </Typography>
      )}
    </div>
  );
}

/** − value + control; Vesper has no number stepper */
export function Stepper({
  label,
  value,
  min,
  max,
  onChange,
  format = String,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-vesper-2">
      <Typography as="span" variant="copy-sm" id={id}>
        {label}
      </Typography>
      {/* the buttons and the count form one named group (a fieldset's default
          min-content sizing could change the layout) */}
      <div
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="group"
        aria-labelledby={id}
        className="flex items-center gap-vesper-2"
      >
        <IconButton
          variant="tertiary"
          size="md"
          icon={<Minus />}
          aria-label={`Fewer ${label.toLowerCase()}`}
          disabled={value <= min}
          onClick={() => onChange(Math.max(min, value - 1))}
        />
        <Typography
          as="output"
          variant="copy-md-bold"
          aria-live="polite"
          className="tabular min-w-vesper-10 text-center"
        >
          {format(value)}
        </Typography>
        <IconButton
          variant="tertiary"
          size="md"
          icon={<Add />}
          aria-label={`More ${label.toLowerCase()}`}
          disabled={value >= max}
          onClick={() => onChange(Math.min(max, value + 1))}
        />
      </div>
    </div>
  );
}

/** Four-step neutral scale for bake ratings (ratings aren't statuses, so no status colors) */
export function RatingScale({
  index,
  total = 4,
  label,
}: {
  index: number;
  total?: number;
  label: string;
}) {
  const top = index === total - 1;
  return (
    <span className="inline-flex items-center gap-vesper-2">
      <span className="flex items-end gap-vesper-half" aria-hidden>
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className={`w-vesper-1 rounded-vesper-half ${
              i <= index
                ? top
                  ? "bg-vesper-background-accent-base"
                  : "bg-vesper-icon-tertiary"
                : "bg-vesper-border-secondary"
            }`}
            style={{ height: `calc(var(--vesper-spacing-1) * ${i + 2})` }}
          />
        ))}
      </span>
      <Typography
        as="span"
        variant="copy-xs"
        className="text-vesper-text-secondary"
      >
        {label}
      </Typography>
    </span>
  );
}
