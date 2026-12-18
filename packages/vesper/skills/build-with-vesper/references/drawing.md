# Drawing the domain

The most memorable part of a product is usually a drawing of its domain, such as a rack map, a trace timeline, a step grid or a schedule. Vesper has no charts, and a generic chart library makes every product look the same. Small drawings made with SVG or divs and Vesper tokens look native, and they're quick to build.

## Principles

- **Draw with tokens.** In SVG, set colors through `style` (`style={{ fill: "var(--vesper-color-…)" }}`), because presentation attributes like `fill="var(…)"` don't resolve CSS variables. Or draw with `currentColor` and set `color`. Both themes then work for free.
- **One teal per meaning.** Accent fills (a band, a bar, an area) use `--vesper-color-background-accent-base`, the teal of the primary button and `ProgressBar`. Accent lines, dots and text use `--vesper-color-icon-accent`, which keeps its contrast in both themes: the fill teal is light in light mode and dark in dark mode. Give a meaning one of the two, never both in one drawing. _Why: two teals side by side look like a mistake._
- **Draw the data the product has.** Never invent data to fill a drawing. When the data isn't there yet, draw the empty state.
- **Normal is quiet, exceptions are loud.**
  - Draw the normal state with `tint-neutral-*` or `stone` tokens.
  - Save saturated color for the states that need attention: `background-warning-base`, `background-error-base`.
  - Hatch whatever is unavailable.
- **Categories get categorical colors.** For tracks, series and types, use primitive families at one step in both themes, because the primitives already flip for dark mode.
  - 500 for fills, 600 for thin lines and small text (it's darker in light mode and lighter in dark), 100 to 200 for tints.
  - Of the hue families, `purple`, `pink` and `sky` are safe, and `mint` and `teal` only where they can't be read as success or the accent.
  - Keep categories off the hues the same screen uses for status: usually yellow and orange (warning), and red and green. Never borrow status colors for categories.
- **Label directly.**
  - Put labels next to the marks, in `label-xs`/`label-xs-mono` with `tabular-nums`, rather than in a distant legend.
  - When you need a legend, keep it to one line under the drawing.
  - Labels never overlap each other, and end labels stay inside the drawing. When two would collide, move one to the other side of its line, or drop the less useful one. The screenshot script flags both.
- **Keep the ink low.** No gridlines unless people read values off them. Show axes at most as a few tertiary ticks.
- **A drawing shows a difference.** Use one scale across rows. Then check that two items that differ in the data look different, and that a little looks different from none. If every mark looks alike, change the scale or drop the drawing.
- **Each pattern means one thing.** Hatching, dashes, rings and fades each mean one thing across the app, like the colors. Write them in the decisions list, and check every new mark against it.
- **Make marks interactive when they mean something.** Hover shows the value: a `Tooltip`, or a readout line in the drawing's header. Clicking selects, and the selection uses `border-strong` or an outline, never a status color. Keyboard focus moves between marks.
- **Motion explains.** Draw in once on first load (≤ 900ms, `--ease-out`). Live values update without animation. Give a change that matters one short highlight.

## Recipes

Each recipe is a plain React component. Copy it and change it to fit.

### A readout (the hero number)

```tsx
import { Typography } from "@tenstorrent/vesper/typography";

export function Readout({
  label,
  value,
  unit,
}: {
  label: string;
  value: string;
  unit?: string;
}) {
  return (
    <div>
      <Typography variant="label-sm" className="text-vesper-text-tertiary">
        {label}
      </Typography>
      <p className="m-0 tabular-nums">
        <Typography as="span" variant="display-sm">
          {value}
        </Typography>
        {unit && (
          <>
            {/* a real space, so screen readers say "71.2 kW", not "71.2kW" */}
            {"\u00a0"}
            <Typography
              as="span"
              variant="heading-sm"
              className="text-vesper-text-tertiary"
            >
              {unit}
            </Typography>
          </>
        )}
      </p>
    </div>
  );
}
```

### A sparkline

```tsx
export function Sparkline({
  values,
  width = 120,
  height = 32,
}: {
  values: number[];
  width?: number;
  height?: number;
}) {
  const max = Math.max(...values);
  const min = Math.min(...values);
  const x = (i: number) => (i / Math.max(1, values.length - 1)) * width;
  const y = (v: number) =>
    height - 2 - ((v - min) / (max - min || 1)) * (height - 4);
  const line = values
    .map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`)
    .join("");
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
      style={{ color: "var(--vesper-color-icon-accent)" }}
    >
      <path
        d={`${line}L${width},${height}L0,${height}Z`}
        style={{ fill: "currentColor", opacity: 0.12 }}
      />
      <path
        d={line}
        style={{
          fill: "none",
          stroke: "currentColor",
          strokeWidth: 1.5,
          strokeLinejoin: "round",
        }}
      />
    </svg>
  );
}
```

### A meter with thresholds

The bar turns amber or red only past a threshold, and the thresholds (such as the points where alerts are sent) are drawn on it:

```tsx
export function Meter({
  value,
  max,
  marks = [],
}: {
  value: number;
  max: number;
  marks?: number[];
}) {
  const share = Math.min(1, value / max);
  const fill =
    share >= 0.95
      ? "--vesper-color-background-error-base"
      : share >= 0.85
        ? "--vesper-color-background-warning-base"
        : "--vesper-color-icon-secondary";
  return (
    <div
      className="relative h-vesper-2 rounded-vesper-1 bg-vesper-tint-neutral-300"
      aria-hidden="true"
    >
      <div
        className="h-full rounded-vesper-1"
        style={{ width: `${share * 100}%`, background: `var(${fill})` }}
      />
      {marks.map((mark) => (
        <span
          key={mark}
          className="absolute -top-vesper-1 -bottom-vesper-1 w-px bg-vesper-border-strong"
          style={{ left: `${(mark / max) * 100}%` }}
        />
      ))}
    </div>
  );
}
```

Put the number and its meaning in text next to it ("88% of $2,000"). The bar is for the eye, and the text is for everyone.

### A cycle

Where something is in a repeating interval, such as days since watering, steps in a pattern or minutes in a round.

```tsx
export function Cycle({ done, of }: { done: number; of: number }) {
  // due is normal; only past due is an exception
  const late = done > of;
  return (
    <div
      role="img"
      aria-label={`${done} of ${of}`}
      className="grid gap-vesper-half"
      style={{ gridTemplateColumns: `repeat(${of}, 1fr)` }}
    >
      {Array.from({ length: of }, (_, i) => (
        <span
          key={i}
          className="h-vesper-1 rounded-vesper-half"
          style={{
            background:
              i < done
                ? `var(${late ? "--vesper-color-background-warning-base" : "--vesper-color-icon-secondary"})`
                : "var(--vesper-color-tint-neutral-300)",
          }}
        />
      ))}
    </div>
  );
}
```

### A status grid with hatching

One cell per thing (server, card, day), quiet when normal, with hatching for unavailable:

```tsx
export function StatusGrid({
  cells,
}: {
  cells: {
    id: string;
    state: "ok" | "idle" | "warning" | "error" | "offline";
  }[];
}) {
  const fill = {
    ok: "var(--vesper-color-tint-neutral-400)",
    idle: "var(--vesper-color-tint-neutral-200)",
    warning: "var(--vesper-color-background-warning-base)",
    error: "var(--vesper-color-background-error-base)",
    offline: "url(#hatch)",
  };
  return (
    <svg
      viewBox={`0 0 ${cells.length * 14} 12`}
      className="w-full"
      role="img"
      aria-label="Status of each node"
    >
      <defs>
        <pattern
          id="hatch"
          width="4"
          height="4"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect
            width="2"
            height="4"
            style={{ fill: "var(--vesper-color-background-error-base)" }}
          />
        </pattern>
      </defs>
      {cells.map((cell, i) => (
        <rect
          key={cell.id}
          x={i * 14}
          width="12"
          height="12"
          rx="2"
          style={{ fill: fill[cell.state] }}
        >
          <title>{`${cell.id}: ${cell.state}`}</title>
        </rect>
      ))}
    </svg>
  );
}
```

Pattern ids are global to the page, so give each drawing its own id (`useId()`) when there's more than one.

### Timeline lanes

Spans of time per lane, such as jobs per machine, steps of a schedule or ops per chip.

```tsx
import { Typography } from "@tenstorrent/vesper/typography";

type Span = {
  id: string;
  lane: string;
  start: number;
  end: number;
  tone?: "normal" | "warning";
};

export function Lanes({
  spans,
  from,
  to,
}: {
  spans: Span[];
  from: number;
  to: number;
}) {
  const lanes = [...new Set(spans.map((span) => span.lane))];
  const at = (t: number) => `${((t - from) / (to - from)) * 100}%`;
  return (
    <div
      className="grid gap-vesper-2"
      style={{ gridTemplateColumns: "max-content 1fr" }}
    >
      {lanes.map((lane) => (
        <div key={lane} className="contents">
          <Typography
            as="span"
            variant="label-xs-mono"
            className="self-center text-vesper-text-tertiary"
          >
            {lane}
          </Typography>
          <div className="relative h-vesper-6 rounded-vesper-1 bg-vesper-tint-neutral-100">
            {spans
              .filter((span) => span.lane === lane)
              .map((span) => (
                <span
                  key={span.id}
                  title={span.id}
                  className="absolute inset-y-vesper-1 rounded-vesper-half"
                  style={{
                    left: at(span.start),
                    width: `calc(${at(span.end)} - ${at(span.start)})`,
                    background:
                      span.tone === "warning"
                        ? "var(--vesper-color-background-warning-base)"
                        : "var(--vesper-color-tint-neutral-400)",
                  }}
                />
              ))}
          </div>
        </div>
      ))}
    </div>
  );
}
```

On phones, a timeline usually scrolls sideways. Pin the lane labels with `position: sticky; left: 0` and an opaque background. Put the padding on the inner track, not on the scroller, or spans show to the left of the pinned labels.

## When to use a chart library

Use one when you need many chart types, zooming, or thousands of points. Then:

- strip it down by removing gridlines, chart borders and the legend box
- put axis labels in `label-xs` tertiary with `tabular-nums`
- set series colors from Vesper tokens, and check that both themes still work.

Even then, draw the parts that make a product memorable by hand, such as its map, its timeline or its grid.
