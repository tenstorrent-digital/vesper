/**
 * How much water is left in the soil: one segment per day of the plant's
 * interval, filled for the days left. It empties a segment a day and refills
 * left to right when the plant is watered. Each day past due adds a hatched
 * amber segment, the same "dry past due" hatch as the history drawing.
 */
export function WaterMeter({
  interval,
  left,
  size = "sm",
  className = "",
}: {
  interval: number;
  left: number;
  size?: "sm" | "md";
  className?: string;
}) {
  // long intervals group days, so that segments are big enough to read
  const per = Math.ceil(interval / 16);
  const segments = Math.ceil(interval / per);
  const filled = Math.max(0, Math.min(segments, Math.ceil(left / per)));
  const late = Math.min(7, Math.ceil(Math.max(0, -left) / per));
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 gap-[2px] ${size === "sm" ? "h-[6px] w-[4.5rem]" : "h-[8px] w-full max-w-[15rem]"} ${className}`}
      style={{
        gridTemplateColumns: `repeat(${segments + late}, minmax(0, 1fr))`,
      }}
    >
      {Array.from({ length: segments }, (_, index) => (
        <span
          key={index}
          className="sprout-meter-cell rounded-[1px]"
          style={{
            background:
              index < filled
                ? "var(--sprout-water)"
                : "var(--vesper-color-tint-neutral-300)",
            transitionDelay: `${index * 35}ms`,
          }}
        />
      ))}
      {Array.from({ length: late }, (_, index) => (
        <span
          key={`late-${index}`}
          className="sprout-hatch-warning rounded-[1px]"
        />
      ))}
    </span>
  );
}
