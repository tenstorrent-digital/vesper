import type { Health } from "../lib/care";

const FILLED: Record<Health, number> = { thriving: 3, okay: 2, struggling: 1 };

/** A plant's condition, as a reading on a small neutral three-step scale. */
export function HealthMark({ health }: { health: Health }) {
  const filled = FILLED[health];
  return (
    <span
      aria-hidden="true"
      className="inline-flex h-[10px] items-end gap-[2px]"
    >
      {[4, 7, 10].map((height, index) => (
        <span
          key={height}
          className="w-[3px] rounded-[1px]"
          style={{
            height,
            background:
              index < filled
                ? "var(--vesper-color-icon-secondary)"
                : "var(--vesper-color-tint-neutral-400)",
          }}
        />
      ))}
    </span>
  );
}
