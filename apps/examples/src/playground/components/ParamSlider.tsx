import { useId, useState } from "react";

import { Info } from "@tenstorrent/vesper/icons";
import { Slider } from "@tenstorrent/vesper/slider";
import { TextInput } from "@tenstorrent/vesper/text-input";
import { Tooltip } from "@tenstorrent/vesper/tooltip";
import { Typography } from "@tenstorrent/vesper/typography";

interface NumberFieldProps {
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  "aria-label": string;
  id?: string;
  name?: string;
}

function decimals(step: number) {
  return step < 1 ? (String(step).split(".")[1]?.length ?? 0) : 0;
}

/** Numeric text field that lets the user type freely and commits a clamped value */
function NumberField({
  value,
  min,
  max,
  step,
  onChange,
  id,
  name,
  ...rest
}: NumberFieldProps) {
  const [draft, setDraft] = useState(String(value));
  // Show the new value when it changes elsewhere, eg. on the slider
  const [shown, setShown] = useState(value);
  if (value !== shown) {
    setShown(value);
    setDraft(String(value));
  }

  const commit = () => {
    const parsed = Number.parseFloat(draft);
    if (Number.isNaN(parsed)) {
      setDraft(String(value));
      return;
    }
    const clamped = Math.min(max, Math.max(min, parsed));
    const rounded = Number(clamped.toFixed(decimals(step)));
    setDraft(String(rounded));
    onChange(rounded);
  };

  return (
    <TextInput
      id={id}
      name={name}
      size="sm"
      inputMode="decimal"
      autoComplete="off"
      spellCheck={false}
      aria-label={rest["aria-label"]}
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") commit();
      }}
      className="w-[4.5rem] shrink-0 [&_input]:text-right [&_input]:font-vesper-mono [&_input]:tabular-nums"
    />
  );
}

interface ParamSliderProps {
  label: string;
  /** Form field name, eg. `temperature` */
  name: string;
  description: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}

/** A labelled slider with a synced numeric input and an info tooltip */
export function ParamSlider({
  label,
  name,
  description,
  value,
  min,
  max,
  step,
  onChange,
}: ParamSliderProps) {
  const id = useId();

  return (
    <div className="flex flex-col gap-vesper-2">
      <div className="flex items-center justify-between gap-vesper-2">
        <div className="flex min-w-0 items-center gap-vesper-1">
          <Typography as="label" htmlFor={id} variant="label-md">
            {label}
          </Typography>
          <Tooltip
            wrapWithButton
            content={description}
            side="left"
            aria-label={`About ${label}`}
            className="flex cursor-help text-vesper-icon-tertiary hover:text-vesper-icon-primary"
          >
            <Info width={14} height={14} aria-hidden />
          </Tooltip>
        </div>
        <NumberField
          id={id}
          name={name}
          aria-label={label}
          value={value}
          min={min}
          max={max}
          step={step}
          onChange={onChange}
        />
      </div>
      <Slider
        thumbAriaLabel={label}
        value={value}
        min={min}
        max={max}
        step={step}
        onValueChange={onChange}
      />
    </div>
  );
}
