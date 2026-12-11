import { useId } from "react";

type SparklineProps = {
  data: number[];
  /** Fixed y-range. Defaults to the data's own range. */
  min?: number;
  max?: number;
  height?: number;
  /** Any CSS color, usually a Vesper token. */
  color?: string;
  fill?: boolean;
  /** Draws a dashed horizontal line, eg. a temperature limit. */
  threshold?: number;
  label: string;
  className?: string;
};

/** Minimal SVG line chart. Vesper has no chart primitives, so this is hand-rolled on tokens. */
export function Sparkline({
  data,
  min,
  max,
  height = 32,
  color = "var(--vesper-color-border-accent-base)",
  fill = true,
  threshold,
  label,
  className,
}: SparklineProps) {
  const gradientId = useId();
  const width = 100;
  if (data.length < 2) {
    return <div style={{ height }} className={className} aria-hidden />;
  }
  const lo = min ?? Math.min(...data);
  const hi = max ?? Math.max(...data);
  const range = hi - lo || 1;
  const pad = 2;
  const y = (v: number) =>
    pad +
    (height - pad * 2) * (1 - (Math.min(hi, Math.max(lo, v)) - lo) / range);
  const step = width / (data.length - 1);
  const points = data.map(
    (v, i) => `${(i * step).toFixed(2)},${y(v).toFixed(2)}`,
  );
  const line = `M${points.join(" L")}`;
  const area = `${line} L${width},${height} L0,${height} Z`;

  return (
    <svg
      // an inline SVG chart can't be an <img>: role="img" and the label make
      // it one image
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="img"
      aria-label={label}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className={className}
      style={{ width: "100%", height, display: "block", overflow: "visible" }}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.28} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      {fill && <path d={area} fill={`url(#${gradientId})`} />}
      {threshold !== undefined && threshold > lo && threshold < hi && (
        <line
          x1={0}
          x2={width}
          y1={y(threshold)}
          y2={y(threshold)}
          stroke="var(--vesper-color-border-warning-base)"
          strokeDasharray="3 3"
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
        />
      )}
      <path
        d={line}
        fill="none"
        stroke={color}
        strokeWidth={1.5}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
