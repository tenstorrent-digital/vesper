import { SuccessSolid } from "@tenstorrent/vesper/icons";

export type StepState = "done" | "current" | "upcoming";

/**
 * The one step-state language used on Plan and Bake.
 * Done: a check. Current: a filled ring. Upcoming: a hollow dot.
 */
export function StepMarker({
  state,
  tone,
}: {
  state: StepState;
  tone?: "warning";
}) {
  return (
    <span
      aria-hidden
      className="flex size-vesper-4 shrink-0 items-center justify-center"
    >
      {state === "done" ? (
        <SuccessSolid
          width={16}
          height={16}
          className="text-vesper-icon-tertiary"
        />
      ) : state === "current" ? (
        <span className="flex size-vesper-4 items-center justify-center rounded-full border-vesper-strong border-vesper-border-accent-base">
          <span className="size-vesper-2 rounded-full bg-vesper-background-accent-base" />
        </span>
      ) : (
        <span
          className={`size-vesper-2 rounded-full border-vesper-base ${
            tone === "warning"
              ? "border-vesper-border-warning-base"
              : "border-vesper-border-primary"
          } bg-vesper-background-secondary`}
        />
      )}
    </span>
  );
}
