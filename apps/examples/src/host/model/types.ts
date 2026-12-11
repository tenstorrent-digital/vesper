export type RoomId = "dining" | "bar" | "patio";
export type TableShape = "round" | "square" | "rect";

export interface Room {
  id: RoomId;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Table {
  id: string;
  room: RoomId;
  seats: number;
  shape: TableShape;
  /** center, in floor units */
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Notes {
  /** e.g. "Peanut allergy" */
  allergy?: string;
  occasion?: "Birthday" | "Anniversary";
  highChairs?: number;
  /** anything else the guest asked for */
  note?: string;
}

export type PartyKind = "reservation" | "walkin";

/**
 * booked: a reservation that hasn't arrived
 * waiting: here (or texted) and waiting for a table
 * seated: at a table now
 * done: left the table (the table may still need clearing)
 * left: walked away from the waitlist
 * noshow: a reservation that never came
 */
export type PartyStatus =
  | "booked"
  | "waiting"
  | "seated"
  | "done"
  | "left"
  | "noshow";

export interface Party {
  id: string;
  kind: PartyKind;
  name: string;
  size: number;
  phone: string;
  notes: Notes;
  status: PartyStatus;
  /** reservation time (epoch ms) */
  time?: number;
  /** when a reservation checked in, or when a walk-in joined the waitlist */
  arrivedAt?: number;
  /** a walk-in's quoted wait, in minutes */
  quote?: number;
  textedAt?: number;
  /** tables held for a texted party */
  holdTableIds?: string[];
  seatedAt?: number;
  tableIds?: string[];
  orderedAt?: number;
  dessertAt?: number;
  /** when the party got up from the table */
  leftAt?: number;
  /** when the table was cleared after the party left */
  clearedAt?: number;
  /** when the party left the waitlist, or was marked a no-show */
  removedAt?: number;
}

export interface NightState {
  version: 1;
  /** the service day this night belongs to, "YYYY-MM-DD" */
  day: string;
  parties: Party[];
}
