import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";

import { Material } from "@tenstorrent/vesper/material";
import { Typography } from "@tenstorrent/vesper/typography";

import type { TaskFilter } from "../data/models";

import {
  answer,
  dominator,
  frontierOf,
  ranked,
  withinNoise,
  type Axis,
  type Row,
} from "../data/score";
import {
  atPrice,
  fmt1,
  fmtInt,
  fmtUsd,
  gap1,
  NBSP,
  priceRatio,
} from "../lib/format";
import { navigate } from "../lib/router";

/* the frontier draws in once per page load, per chart kind */
const drawn = new Set<string>();

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver(([entry]) =>
      setWidth(entry.contentRect.width),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

const PRICE_TICKS = [0.1, 0.25, 0.5, 1];

/* one empty list for the `highlight` default, so it's the same on every render */
const NONE: string[] = [];

const onKey = (event: KeyboardEvent, row: Row) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    navigate(`/models/${row.model.id}`);
  }
};

interface Props {
  task: TaskFilter;
  axis?: Axis;
  kind: "mini" | "full";
  height: number;
  /** restrict to these models (e.g. the filtered leaderboard) */
  ids?: string[];
  /** models to mark and label, e.g. the leader or the model being viewed */
  highlight?: string[];
  /** the model whose page this is */
  selected?: string;
  /** label for the chart, read by assistive tech */
  label: string;
  /** called when the hovered model changes */
  onHover?: (id: string | null) => void;
}

interface Box {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

export function FrontierChart({
  task,
  axis = "price",
  kind,
  height,
  ids,
  highlight = NONE,
  selected,
  label,
  onHover,
}: Props) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hovered, setHovered] = useState<string | null>(null);
  const [animate] = useState(() => !drawn.has(kind));
  useEffect(() => {
    drawn.add(kind);
  }, [kind]);

  const idKey = ids?.join() ?? "";
  const list = ranked(task).filter((r) => !ids || ids.includes(r.model.id));
  const front = frontierOf(list, axis);
  // models outside the filters stay as faint ghosts, so the full field still shows
  const ghosts = ids
    ? ranked(task).filter((r) => !ids.includes(r.model.id))
    : [];
  const frontIds = new Set(front.map((r) => r.model.id));
  // beaten, but only by a margin inside the 95% interval
  const noisyIds = new Set(
    list
      .filter((r) => !frontIds.has(r.model.id))
      .filter((r) => {
        const d = dominator(r, list, axis);
        return d ? withinNoise(r, d) : false;
      })
      .map((r) => r.model.id),
  );

  const mini = kind === "mini";
  const m = mini
    ? { top: 12, right: 12, bottom: 22, left: 30 }
    : { top: 16, right: 24, bottom: 48, left: 40 };
  const w = Math.max(0, width - m.left - m.right);
  const h = height - m.top - m.bottom;

  // scales use every model, so filtering never rescales the chart
  const allRanked = ranked(task);
  const scores = allRanked.map((r) => r.score as number);
  // mini charts zoom to the top 30 points, where the decision is; models below sit on the floor
  const rawMin = mini
    ? Math.max(Math.min(...scores) - 2, Math.max(...scores) - 30)
    : Math.min(...scores) - 2;
  const yMin =
    Math.max(...scores) - rawMin > 30
      ? Math.floor(rawMin / 10) * 10
      : Math.floor(rawMin / 5) * 5;
  const yMax = Math.ceil((Math.max(...scores) + 1) / 5) * 5;
  const y = (v: number) =>
    m.top + h - ((Math.max(v, yMin) - yMin) / (yMax - yMin || 1)) * h;
  const belowCount = list.filter((r) => (r.score as number) < yMin).length;

  const prices = allRanked.map((r) => r.price);
  const pMin = Math.min(...prices) * 0.8;
  const pMax = Math.max(...prices) * 1.2;
  const tMax =
    Math.ceil((Math.max(...allRanked.map((r) => r.tps)) * 1.1) / 20) * 20;
  const xPrice = (p: number) =>
    m.left +
    ((Math.log(p) - Math.log(pMin)) / (Math.log(pMax) - Math.log(pMin))) * w;
  const x = (r: Row) =>
    axis === "price" ? xPrice(r.price) : m.left + (r.tps / tMax) * w;

  const yStep = yMax - yMin > 30 ? 10 : 5;
  const yTicks: number[] = [];
  for (let v = yMin; v <= yMax; v += yStep) yTicks.push(v);
  const xTicks =
    axis === "price"
      ? PRICE_TICKS.filter((p) => p >= pMin && p <= pMax).map((p) => ({
          at: xPrice(p),
          label: `$${p.toFixed(2)}`,
        }))
      : Array.from({ length: tMax / 20 + 1 }, (_, i) => ({
          at: m.left + ((i * 20) / tMax) * w,
          label: `${i * 20}`,
        }));

  // stepped frontier: the best score attainable at each price (or speed), ending at the last model
  const points = front.map((r) => ({ x: x(r), y: y(r.score as number) }));
  let path = "";
  const segments: Box[] = [];
  points.forEach((p, i) => {
    if (i === 0) {
      path += `M${p.x.toFixed(1)},${p.y.toFixed(1)}`;
      return;
    }
    const prev = points[i - 1];
    path += `H${p.x.toFixed(1)}V${p.y.toFixed(1)}`;
    segments.push({
      x0: Math.min(prev.x, p.x),
      x1: Math.max(prev.x, p.x),
      y0: prev.y - 1,
      y1: prev.y + 1,
    });
    segments.push({
      x0: p.x - 1,
      x1: p.x + 1,
      y0: Math.min(prev.y, p.y),
      y1: Math.max(prev.y, p.y),
    });
  });

  // the model page's subject and the model that dominates it, linked permanently in the mini chart
  const selRow = selected
    ? (list.find((r) => r.model.id === selected) ?? null)
    : null;
  const selBy = selRow ? dominator(selRow, list, axis) : null;
  // when the two points overlap, the link can't be drawn; label the subject only
  const selByFar = !!(
    selRow &&
    selBy &&
    Math.hypot(
      x(selRow) - x(selBy),
      y(selRow.score as number) - y(selBy.score as number),
    ) > 24
  );

  // labels are placed from the layout alone, so hovering never reshuffles them
  const showLabel = (r: Row) => {
    if (mini)
      return (
        highlight.includes(r.model.id) ||
        r.model.id === selected ||
        (selByFar && r.model.id === selBy?.model.id)
      );
    if (width < 560) return frontIds.has(r.model.id) || r.model.id === selected;
    return true;
  };
  const fontSize = mini ? 11 : 12;
  const result = axis === "price" ? answer(list) : null;
  // the cheapest model within 5 points is ringed, even when that's the leader itself
  const band = result
    ? {
        top: result.leader.score as number,
        leader: result.leader.model.name,
        value: result.value?.model.id ?? result.leader.model.id,
      }
    : null;
  const dots: Box[] = list.map((r) => ({
    x0: x(r) - 6,
    x1: x(r) + 6,
    y0: y(r.score as number) - 6,
    y1: y(r.score as number) + 6,
  }));
  const labels = width
    ? placeLabels(
        list.filter(showLabel).map((r) => ({
          id: r.model.id,
          text: r.model.name,
          x: x(r),
          y: y(r.score as number),
          priority:
            r.model.id === selected
              ? 3
              : frontIds.has(r.model.id) || highlight.includes(r.model.id)
                ? 2
                : 1,
        })),
        [...segments, ...dots],
        { left: m.left, right: m.left + w, top: 0, bottom: m.top + h + 6 },
        fontSize,
      )
    : [];

  const linkId = hovered ?? (mini && selByFar ? (selected ?? null) : null);
  const hoveredRow = list.find((r) => r.model.id === linkId) ?? null;
  const beatenBy = hoveredRow ? dominator(hoveredRow, list, axis) : null;
  const focusIds = new Set(
    [linkId, beatenBy?.model.id].filter(Boolean) as string[],
  );
  const dim = (id: string) => (hovered && !focusIds.has(id) ? 0.3 : 1);

  const setHover = (id: string | null) => {
    setHovered(id);
    onHover?.(id);
  };

  // the model that dominates the hovered one gets a label even when it had none
  const extraLabels = placeLabels(
    [hoveredRow, beatenBy]
      .filter((r): r is Row => !!r && !labels.some((l) => l.id === r.model.id))
      .map((r) => ({
        id: r.model.id,
        text: r.model.name,
        x: x(r),
        y: y(r.score as number),
        priority: 3,
      })),
    [
      ...labels.map((l) => labelBox(l, fontSize)),
      ...list.map((r) => ({
        x0: x(r) - 6,
        x1: x(r) + 6,
        y0: y(r.score as number) - 6,
        y1: y(r.score as number) + 6,
      })),
    ],
    { left: m.left, right: m.left + w, top: 0, bottom: m.top + h + 6 },
    fontSize,
  );

  const order = list.toSorted((a, b) => x(a) - x(b));

  // readout goes in the corner around the hovered point that covers the fewest marks
  let readout: { left: number; top: number } | null = null;
  if (hoveredRow && hovered) {
    const hx = x(hoveredRow);
    const hy = y(hoveredRow.score as number);
    const rw = 272;
    const rh = 66;
    const corners = [
      { left: hx + 16, top: hy + 12 },
      { left: hx - 16 - rw, top: hy + 12 },
      { left: hx + 16, top: hy - 12 - rh },
      { left: hx - 16 - rw, top: hy - 12 - rh },
    ].filter(
      (c) =>
        c.left >= 0 &&
        c.left + rw <= width &&
        c.top >= 0 &&
        c.top + rh <= height,
    );
    const marks = list.map((r) => ({ x: x(r), y: y(r.score as number) }));
    const line = beatenBy
      ? {
          x0: Math.min(hx, x(beatenBy)),
          x1: Math.max(hx, x(beatenBy)),
          y0: Math.min(hy, y(beatenBy.score as number)),
          y1: Math.max(hy, y(beatenBy.score as number)),
        }
      : null;
    const cost = (c: { left: number; top: number }) =>
      marks.filter(
        (p) =>
          p.x > c.left - 8 &&
          p.x < c.left + rw + 8 &&
          p.y > c.top - 8 &&
          p.y < c.top + rh + 8,
      ).length +
      (line &&
      c.left < line.x1 &&
      c.left + rw > line.x0 &&
      c.top < line.y1 &&
      c.top + rh > line.y0
        ? 3
        : 0);
    readout = corners.toSorted((a, b) => cost(a) - cost(b))[0] ?? {
      left: Math.max(0, hx - rw / 2),
      top: Math.min(hy + 12, height - rh),
    };
  }

  return (
    <div
      ref={ref}
      className="relative w-full"
      style={{ height }}
      onPointerLeave={() => setHover(null)}
    >
      {width > 0 && (
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          // the chart is one SVG, named as a group of model links (a
          // fieldset would announce a form)
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
          role="group"
          aria-label={label}
          className="block overflow-visible"
          style={{
            fontFamily: "var(--vesper-font-sans)",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {yTicks.map((v) => (
            <g key={v}>
              <line
                x1={m.left}
                x2={m.left + w}
                y1={y(v)}
                y2={y(v)}
                style={{
                  stroke: "var(--vesper-color-border-tertiary)",
                  strokeWidth: 1,
                  strokeDasharray: mini ? "2 4" : undefined,
                }}
              />
              <text
                x={m.left - 8}
                y={y(v)}
                dy="0.32em"
                textAnchor="end"
                style={{
                  fill: "var(--vesper-color-text-tertiary)",
                  fontSize: mini ? 10 : 11,
                }}
              >
                {v}
              </text>
            </g>
          ))}
          {xTicks.map((t) => (
            <text
              key={t.label}
              x={t.at}
              y={m.top + h + (mini ? 16 : 20)}
              textAnchor="middle"
              style={{
                fill: "var(--vesper-color-text-tertiary)",
                fontSize: mini ? 10 : 11,
              }}
            >
              {t.label}
            </text>
          ))}
          {!mini && (
            <text
              x={m.left + w}
              y={m.top + h + 40}
              textAnchor="end"
              style={{
                fill: "var(--vesper-color-text-tertiary)",
                fontSize: 11,
              }}
            >
              {axis === "price"
                ? "Price per 1M tokens, log scale →"
                : "Decode tokens per second per user →"}
            </text>
          )}
          {mini && belowCount > 0 && (
            <text
              x={m.left + 4}
              y={m.top + h - 5}
              style={{
                fill: "var(--vesper-color-text-tertiary)",
                fontSize: 10,
              }}
            >
              {`${belowCount} below ${yMin} ↓`}
            </text>
          )}
          {!mini && (
            <text
              x={m.left - 8}
              y={m.top - 4}
              textAnchor="end"
              style={{
                fill: "var(--vesper-color-text-tertiary)",
                fontSize: 11,
              }}
            >
              Score
            </text>
          )}

          <path
            key={`${task}-${axis}-${idKey}`}
            d={path}
            pathLength={1}
            className={animate ? "frontier-draw" : undefined}
            style={{
              fill: "none",
              stroke: hovered
                ? "var(--vesper-color-border-secondary)"
                : "var(--vesper-color-icon-accent)",
              strokeWidth: mini ? 1.5 : 2,
              strokeLinejoin: "round",
              transition:
                "stroke var(--vesper-transition-duration-fast) var(--ease-out)",
            }}
          />

          {band && (
            <g aria-hidden="true">
              <rect
                x={m.left}
                width={w}
                y={y(band.top)}
                height={Math.max(0, y(band.top - 5) - y(band.top))}
                style={{
                  fill: "var(--vesper-color-icon-accent)",
                  opacity: 0.07,
                }}
              />
              {!mini && width >= 560 && (
                <text
                  x={m.left + w}
                  y={y(band.top - 5) - 5}
                  textAnchor="end"
                  style={{
                    fill: "var(--vesper-color-text-tertiary)",
                    fontSize: 11,
                  }}
                >
                  {`within 5 of ${band.leader}`}
                </text>
              )}
            </g>
          )}

          {/* 95% intervals, faint, so "beaten" can be read against the noise */}
          {!mini &&
            list.map((r) => (
              <line
                key={`ci-${r.model.id}`}
                x1={x(r)}
                x2={x(r)}
                y1={y((r.score as number) - (r.ci ?? 0))}
                y2={y((r.score as number) + (r.ci ?? 0))}
                style={{
                  stroke:
                    noisyIds.has(r.model.id) || frontIds.has(r.model.id)
                      ? "var(--vesper-color-icon-accent)"
                      : "var(--vesper-color-border-secondary)",
                  strokeWidth: 1,
                  opacity:
                    dim(r.model.id) *
                    (noisyIds.has(r.model.id) || frontIds.has(r.model.id)
                      ? 0.6
                      : 1),
                }}
              />
            ))}

          {ghosts.map((r) => (
            <circle
              key={`ghost-${r.model.id}`}
              cx={x(r)}
              cy={y(r.score as number)}
              r={mini ? 2.5 : 3.5}
              style={{ fill: "var(--vesper-color-tint-neutral-300)" }}
            >
              <title>{`${r.model.name} (filtered out)`}</title>
            </circle>
          ))}

          {hoveredRow && beatenBy && (
            <line
              x1={x(hoveredRow)}
              y1={y(hoveredRow.score as number)}
              x2={x(beatenBy)}
              y2={y(beatenBy.score as number)}
              style={{
                stroke: "var(--vesper-color-icon-primary)",
                strokeWidth: 1.5,
                strokeDasharray: "4 3",
              }}
            />
          )}

          {order.map((r, i) => {
            const id = r.model.id;
            const onFront = frontIds.has(id);
            const isSel = id === selected;
            const isFocus = focusIds.has(id);
            const cx = x(r);
            const cy = y(r.score as number);
            const radius = mini ? (isSel ? 4.5 : 3.5) : isSel ? 6 : 5;
            return (
              <g
                key={id}
                // each mark is a group of SVG circles, made a link by its role,
                // `tabIndex` and key handler
                // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
                role="link"
                tabIndex={0}
                aria-label={`${r.model.name}: ${fmt1(r.score)}, ${fmtUsd(r.price)} per 1M tokens, ${fmtInt(r.tps)} tokens per second${onFront ? ", on the frontier" : noisyIds.has(id) ? ", within noise of the frontier" : ""}`}
                className={`chart-dot cursor-pointer ${animate ? "dot-in" : ""}`}
                style={{
                  animationDelay: animate ? `${120 + i * 35}ms` : undefined,
                  opacity: dim(id),
                  transition:
                    "opacity var(--vesper-transition-duration-fast) var(--ease-out)",
                }}
                onPointerEnter={() => setHover(id)}
                onFocus={() => setHover(id)}
                onBlur={() => setHover(null)}
                onClick={() => navigate(`/models/${id}`)}
                onKeyDown={(e) => onKey(e, r)}
              >
                <circle
                  cx={cx}
                  cy={cy}
                  r={mini ? 9 : 14}
                  style={{ fill: "transparent" }}
                />
                <circle
                  className="chart-dot-focus"
                  cx={cx}
                  cy={cy}
                  r={radius + 7}
                />
                {band?.value === id && !isFocus && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={mini ? 7 : 9}
                    style={{
                      fill: "none",
                      stroke: "var(--vesper-color-icon-accent)",
                      strokeWidth: 1.5,
                    }}
                  />
                )}
                {/* within-noise points are on or near the line; a halo masks the line around their centers */}
                {noisyIds.has(id) && !isSel && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={radius + 2}
                    style={{ fill: "var(--vesper-color-background-primary)" }}
                  />
                )}
                {(isFocus || isSel) && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={radius + 4}
                    style={{
                      fill: "none",
                      stroke:
                        isFocus || isSel
                          ? "var(--vesper-color-border-strong)"
                          : "var(--vesper-color-border-secondary)",
                      strokeWidth: 1.25,
                    }}
                  />
                )}
                <circle
                  cx={cx}
                  cy={cy}
                  r={radius}
                  style={
                    noisyIds.has(id) && !isSel
                      ? {
                          fill: "color-mix(in srgb, var(--vesper-color-icon-accent) 28%, var(--vesper-color-background-primary))",
                          stroke: "var(--vesper-color-icon-accent)",
                          strokeWidth: 1.5,
                        }
                      : {
                          fill: onFront
                            ? "var(--vesper-color-icon-accent)"
                            : isSel
                              ? "var(--vesper-color-icon-primary)"
                              : "var(--vesper-color-background-primary)",
                          stroke:
                            onFront || isSel
                              ? "var(--vesper-color-background-primary)"
                              : "var(--vesper-color-icon-tertiary)",
                          strokeWidth: onFront || isSel ? 1.5 : 1.25,
                        }
                  }
                />
              </g>
            );
          })}

          {[...labels, ...extraLabels].map((l) => (
            <text
              key={l.id}
              x={l.x}
              y={l.y}
              dy="0.32em"
              textAnchor={l.anchor}
              pointerEvents="none"
              className={animate ? "dot-in" : undefined}
              style={{
                fill:
                  l.priority >= 2 || focusIds.has(l.id)
                    ? "var(--vesper-color-text-primary)"
                    : "var(--vesper-color-text-secondary)",
                fontSize,
                fontWeight: l.priority >= 3 || focusIds.has(l.id) ? 500 : 400,
                animationDelay: animate ? "500ms" : undefined,
                opacity: dim(l.id),
                transition:
                  "opacity var(--vesper-transition-duration-fast) var(--ease-out)",
              }}
            >
              {l.text}
            </text>
          ))}
        </svg>
      )}
      {readout && hoveredRow && hovered && (
        <div
          className="pointer-events-none absolute z-10"
          style={{ left: readout.left, top: readout.top }}
        >
          <Material
            variant="floating"
            className="w-[17rem] px-vesper-3 py-vesper-2"
          >
            <Typography
              variant="label-sm-bold"
              className="whitespace-nowrap tabular-nums"
            >
              {hoveredRow.model.name} · {fmt1(hoveredRow.score)} ·{" "}
              {axis === "price"
                ? `${fmtUsd(hoveredRow.price)}${NBSP}/ 1M`
                : `${fmtInt(hoveredRow.tps)}${NBSP}tok/s`}
            </Typography>
            <Typography
              variant="copy-xs"
              className="mt-vesper-1 text-vesper-text-secondary tabular-nums"
            >
              {dominanceText(
                hoveredRow,
                beatenBy,
                axis,
                beatenBy ? withinNoise(hoveredRow, beatenBy) : false,
              )}
            </Typography>
          </Material>
        </div>
      )}
    </div>
  );
}

/** one-line description of a model against the one that dominates it */
export function dominanceText(
  row: Row,
  beatenBy: Row | null,
  axis: Axis,
  noisy = false,
): string {
  if (!beatenBy) {
    return axis === "price"
      ? "On the frontier: nothing scores higher for less."
      : "On the frontier: nothing scores higher and runs faster.";
  }
  const gain = gap1(beatenBy.score as number, row.score as number);
  if (axis === "price") {
    const ratio = priceRatio(beatenBy.price, row.price);
    const cost =
      Math.abs(ratio - 1) < 0.005 ? "at the same price" : atPrice(ratio);
    if (noisy)
      return `Within noise of ${beatenBy.model.name}, which comes ${cost}.`;
    return `${beatenBy.model.name} scores ${fmt1(gain)} higher ${cost}.`;
  }
  const faster = `${fmtInt(beatenBy.tps - row.tps)}${NBSP}tok/s faster`;
  if (noisy)
    return `Within noise of ${beatenBy.model.name}, which runs ${faster}.`;
  return `${beatenBy.model.name} scores ${fmt1(gain)} higher and runs ${faster}.`;
}

/** the box a placed label occupies */
function labelBox(l: LabelOut, fontSize: number): Box {
  const tw = l.text.length * fontSize * 0.55;
  const x0 =
    l.anchor === "start" ? l.x : l.anchor === "end" ? l.x - tw : l.x - tw / 2;
  return {
    x0,
    x1: x0 + tw,
    y0: l.y - (fontSize + 2) / 2,
    y1: l.y + (fontSize + 2) / 2,
  };
}

interface LabelIn {
  id: string;
  text: string;
  x: number;
  y: number;
  priority: number;
}
interface LabelOut extends LabelIn {
  anchor: "start" | "end" | "middle";
}

/** greedy label placement around each point, avoiding dots, the frontier line and other labels */
function placeLabels(
  items: LabelIn[],
  obstacles: Box[],
  bounds: { left: number; right: number; top: number; bottom: number },
  fontSize: number,
): LabelOut[] {
  const charW = fontSize * 0.55;
  const lineH = fontSize + 2;
  const placed: Box[] = [];
  const out: LabelOut[] = [];
  const hits = (b: Box, list: Box[]) =>
    list.some((p) => b.x0 < p.x1 && b.x1 > p.x0 && b.y0 < p.y1 && b.y1 > p.y0);
  const sorted = items.toSorted((a, b) => b.priority - a.priority || a.x - b.x);
  for (const item of sorted) {
    const tw = item.text.length * charW;
    const gap = item.priority >= 3 ? 14 : 9;
    const own: Box = {
      x0: item.x - 6,
      x1: item.x + 6,
      y0: item.y - 6,
      y1: item.y + 6,
    };
    const others = obstacles.filter(
      (o) => !(o.x0 === own.x0 && o.y0 === own.y0),
    );
    const box = (x0: number, yc: number): Box => ({
      x0,
      x1: x0 + tw,
      y0: yc - lineH / 2,
      y1: yc + lineH / 2,
    });
    const candidates: {
      x: number;
      y: number;
      anchor: LabelOut["anchor"];
      b: Box;
    }[] = [
      {
        x: item.x + gap,
        y: item.y,
        anchor: "start",
        b: box(item.x + gap, item.y),
      },
      {
        x: item.x - gap,
        y: item.y,
        anchor: "end",
        b: box(item.x - gap - tw, item.y),
      },
      {
        x: item.x - 6,
        y: item.y - 13,
        anchor: "end",
        b: box(item.x - 6 - tw, item.y - 13),
      },
      {
        x: item.x + 6,
        y: item.y - 13,
        anchor: "start",
        b: box(item.x + 6, item.y - 13),
      },
      {
        x: item.x,
        y: item.y - 14,
        anchor: "middle",
        b: box(item.x - tw / 2, item.y - 14),
      },
      {
        x: item.x,
        y: item.y + 15,
        anchor: "middle",
        b: box(item.x - tw / 2, item.y + 15),
      },
      {
        x: item.x - 6,
        y: item.y + 14,
        anchor: "end",
        b: box(item.x - 6 - tw, item.y + 14),
      },
      {
        x: item.x + 6,
        y: item.y + 14,
        anchor: "start",
        b: box(item.x + 6, item.y + 14),
      },
    ];
    // the page's own model reads best above its mark, clear of the cluster around it
    if (item.priority >= 3)
      candidates.unshift(candidates[4], candidates[2], candidates[3]);
    const fit = candidates.find(
      (c) =>
        c.b.x0 >= bounds.left &&
        c.b.x1 <= bounds.right + 8 &&
        c.b.y0 >= bounds.top &&
        c.b.y1 <= bounds.bottom &&
        !hits(c.b, placed) &&
        !hits(c.b, others),
    );
    if (fit) {
      placed.push(fit.b);
      out.push({ ...item, x: fit.x, y: fit.y, anchor: fit.anchor });
    } else if (item.priority >= 3) {
      const inBounds = (c: (typeof candidates)[number]) =>
        c.b.x0 >= bounds.left &&
        c.b.x1 <= bounds.right + 8 &&
        c.b.y0 >= bounds.top;
      const c =
        candidates.find((c) => inBounds(c) && !hits(c.b, placed)) ??
        candidates.find(inBounds) ??
        candidates[0];
      placed.push(c.b);
      out.push({ ...item, x: c.x, y: c.y, anchor: c.anchor });
    }
  }
  return out;
}
