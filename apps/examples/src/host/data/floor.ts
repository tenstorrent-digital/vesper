/**
 * The restaurant's floor plan, with its rooms and tables and which tables can be joined.
 *
 * Mock data for the demo. Replace with the restaurant's own floor plan.
 * Coordinates are in floor units (1 unit ≈ 1 px at the tablet size): x and y
 * are the table's center, w and h its size without chairs.
 */
import type { Room, Table } from "../model/types";

export const FLOOR_SIZE = { w: 780, h: 660 };

export const ROOMS: Room[] = [
  { id: "dining", name: "Dining room", x: 0, y: 0, w: 492, h: 452 },
  { id: "bar", name: "Bar", x: 508, y: 0, w: 272, h: 452 },
  { id: "patio", name: "Patio", x: 0, y: 468, w: 780, h: 192 },
];

/** The bar counter, drawn for orientation only (its stools aren't seated by the host). */
export const BAR_COUNTER = { x: 744, y: 56, w: 22, h: 364 };

const round2 = (
  id: string,
  room: Table["room"],
  x: number,
  y: number,
  d = 60,
): Table => ({
  id,
  room,
  seats: 2,
  shape: "round",
  x,
  y,
  w: d,
  h: d,
});

const square4 = (
  id: string,
  room: Table["room"],
  x: number,
  y: number,
  s = 60,
): Table => ({
  id,
  room,
  seats: 4,
  shape: "square",
  x,
  y,
  w: s,
  h: s,
});

export const TABLES: Table[] = [
  // dining room: the banquette row of two-tops
  round2("1", "dining", 50, 78),
  round2("2", "dining", 128, 78),
  round2("3", "dining", 206, 78),
  round2("4", "dining", 284, 78),
  round2("5", "dining", 362, 78),
  round2("6", "dining", 440, 78),
  // dining room: four-tops
  square4("7", "dining", 62, 198),
  square4("8", "dining", 164, 198),
  square4("9", "dining", 266, 198),
  square4("10", "dining", 62, 306),
  square4("11", "dining", 164, 306),
  square4("12", "dining", 266, 306),
  // dining room: six-tops along the wall
  {
    id: "13",
    room: "dining",
    seats: 6,
    shape: "rect",
    x: 404,
    y: 210,
    w: 60,
    h: 100,
  },
  {
    id: "14",
    room: "dining",
    seats: 6,
    shape: "rect",
    x: 404,
    y: 352,
    w: 60,
    h: 100,
  },
  // dining room: the long table and the last four-top
  {
    id: "15",
    room: "dining",
    seats: 8,
    shape: "rect",
    x: 113,
    y: 408,
    w: 136,
    h: 52,
  },
  square4("16", "dining", 266, 408, 56),
  // bar: high-tops and two four-tops
  round2("21", "bar", 580, 92),
  round2("22", "bar", 580, 182),
  round2("23", "bar", 580, 272),
  round2("24", "bar", 580, 362),
  square4("25", "bar", 672, 182, 56),
  square4("26", "bar", 672, 292, 56),
  // patio
  round2("31", "patio", 64, 574),
  round2("32", "patio", 144, 574),
  round2("33", "patio", 224, 574),
  round2("34", "patio", 304, 574),
  square4("35", "patio", 420, 574),
  square4("36", "patio", 522, 574),
  square4("37", "patio", 624, 574),
  square4("38", "patio", 726, 574),
];

/** Pairs of neighbouring tables that can be pushed together for a bigger party. */
export const JOINS: [string, string][] = [
  ["3", "4"],
  ["5", "6"],
  ["7", "8"],
  ["10", "11"],
  ["13", "14"],
  ["25", "26"],
  ["33", "34"],
  ["35", "36"],
  ["37", "38"],
];

export const TABLE_BY_ID = new Map(TABLES.map((table) => [table.id, table]));
export const ROOM_BY_ID = new Map(ROOMS.map((room) => [room.id, room]));
export const TOTAL_SEATS = TABLES.reduce((sum, table) => sum + table.seats, 0);
