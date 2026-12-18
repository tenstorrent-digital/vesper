/**
 * Where the chairs are around each table. The floor plan draws them, and the
 * model uses them for joined tables: pushing two tables together loses the
 * chairs on the sides that touch.
 */
import type { Table } from "./types";

export type Side = "top" | "bottom" | "left" | "right";

export interface Chair {
  side: Side;
  /** position along its side, from the table's center */
  offset: number;
}

/** Chairs in the order guests fill them: alternate sides, like people across a table. */
export function chairsOf(table: Table): Chair[] {
  const { shape, w, h, seats } = table;
  if (shape === "round")
    return [
      { side: "top", offset: 0 },
      { side: "bottom", offset: 0 },
    ];
  if (shape === "square")
    return [
      { side: "top", offset: 0 },
      { side: "bottom", offset: 0 },
      { side: "left", offset: 0 },
      { side: "right", offset: 0 },
    ];
  const perSide = (seats - 2) / 2;
  const chairs: Chair[] = [];
  if (w >= h) {
    for (let i = 0; i < perSide; i++) {
      const offset = -w / 2 + (w * (i + 0.5)) / perSide;
      chairs.push({ side: "top", offset }, { side: "bottom", offset });
    }
    chairs.push({ side: "left", offset: 0 }, { side: "right", offset: 0 });
  } else {
    for (let i = 0; i < perSide; i++) {
      const offset = -h / 2 + (h * (i + 0.5)) / perSide;
      chairs.push({ side: "left", offset }, { side: "right", offset });
    }
    chairs.push({ side: "top", offset: 0 }, { side: "bottom", offset: 0 });
  }
  return chairs;
}

/** The sides of `a` and `b` that touch when the two are pushed together. */
export function facingSides(a: Table, b: Table): [Side, Side] {
  const horizontal = Math.abs(a.x - b.x) >= Math.abs(a.y - b.y);
  if (horizontal) return a.x < b.x ? ["right", "left"] : ["left", "right"];
  return a.y < b.y ? ["bottom", "top"] : ["top", "bottom"];
}

/** The chairs each table keeps when joined to the other. */
export function joinedChairs(a: Table, b: Table): [Chair[], Chair[]] {
  const [sideA, sideB] = facingSides(a, b);
  return [
    chairsOf(a).filter((chair) => chair.side !== sideA),
    chairsOf(b).filter((chair) => chair.side !== sideB),
  ];
}

/** Seats at two tables pushed together. */
export function joinedSeats(a: Table, b: Table): number {
  const [chairsA, chairsB] = joinedChairs(a, b);
  return chairsA.length + chairsB.length;
}
