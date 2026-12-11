/**
 * A plain bar for how far along something is against a target (time seated
 * against the turn, minutes waited against the quote). Neutral until it passes
 * the target, then amber. The target is a tick when the bar can run past it.
 */
export function Meter({
  value,
  target,
  max,
}: {
  value: number;
  target: number;
  max?: number;
}) {
  const scale = max ?? Math.max(target * 1.25, value);
  const share = Math.min(1, value / scale);
  const over = value > target;
  return (
    <div
      className="h-vesper-2 rounded-vesper-1 bg-vesper-tint-neutral-300 relative"
      aria-hidden="true"
    >
      <div
        className="rounded-vesper-1 h-full"
        style={{
          width: `${share * 100}%`,
          background: over
            ? "var(--vesper-color-background-warning-base)"
            : "var(--vesper-color-icon-tertiary)",
        }}
      />
      <span
        className="-top-vesper-1 -bottom-vesper-1 bg-vesper-border-strong absolute w-px"
        style={{ left: `${(target / scale) * 100}%` }}
      />
    </div>
  );
}
