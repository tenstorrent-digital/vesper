import { now } from "../lib/clock";
import {
  type CareEvent,
  type Plant,
  type WaterState,
  speciesOf,
} from "../lib/model";
import { PlantGlyph } from "./icons";

/** Whether a watering was logged moments ago, so its refill should play. */
function justLogged(event: CareEvent | null | undefined) {
  return !!event && now().getTime() - new Date(event.at).getTime() < 2500;
}

/**
 * A plant's identity and its water in one mark: its growth form's silhouette
 * in a tile that shows the water left in the pot. The level drains as the soil
 * dries and is empty on the day the plant is due. Past due, the tile is hatched
 * amber (dry). When a watering was logged moments ago, the tile refills from
 * the bottom in teal and settles to neutral, which is Sprout's one signature
 * moment.
 */
export function PlantMark({
  plant,
  size = 40,
  state,
  watering,
}: {
  plant: Pick<Plant, "speciesId">;
  size?: number;
  /** where the plant is in its watering cycle; without it the tile is plain */
  state?: WaterState;
  /** the watering that just refilled it, if any */
  watering?: CareEvent | null;
}) {
  const dry = !!state && state.late > 0;
  const refill = justLogged(watering);
  return (
    <span
      aria-hidden="true"
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-vesper-2 border bg-vesper-background-secondary text-vesper-icon-secondary ${
        dry
          ? "tile-dry border-vesper-border-warning-subtle"
          : "border-vesper-border-tertiary"
      }`}
      style={{ width: size, height: size }}
    >
      {state && !dry && (
        <span
          key={refill ? watering!.id : "steady"}
          className={`absolute inset-x-0 bottom-0 bg-vesper-tint-neutral-400 ${refill ? "tile-refill" : ""}`}
          style={{ height: `${state.left * 100}%` }}
        />
      )}
      <PlantGlyph
        form={speciesOf(plant).form}
        size={Math.round(size * 0.62)}
        className="relative"
      />
    </span>
  );
}

/** How a plant's tile reads, for screen readers next to its name. */
export function waterWords(state: WaterState): string {
  if (state.late > 0)
    return `dry, ${state.late} ${state.late === 1 ? "day" : "days"} late`;
  if (state.left <= 0) return "no water left";
  return `${Math.round(state.left * 100)}% of its water left`;
}
