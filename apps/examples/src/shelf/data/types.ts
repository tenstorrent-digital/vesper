export type Genre =
  | "fiction"
  | "sff"
  | "crime"
  | "history"
  | "science"
  | "essays";
export type Format = "paper" | "ebook" | "audio";
export type Status = "reading" | "want" | "finished";

export interface CatalogEntry {
  id: string;
  title: string;
  author: string;
  genre: Genre;
  pages: number;
  /** length of the audiobook edition, in minutes */
  audioMinutes: number;
  year: number;
}

export interface Book {
  id: string;
  catalogId: string;
  title: string;
  author: string;
  genre: Genre;
  format: Format;
  /** pages for paper and ebook, minutes for audio */
  length: number;
  /** current page, or minutes listened */
  position: number;
  status: Status;
  addedAt: string;
  startedAt?: string;
  finishedAt?: string;
  lastReadAt?: string;
}

export interface Session {
  id: string;
  bookId: string;
  /** ISO date (yyyy-mm-dd) of the evening the session belongs to */
  date: string;
  /** start and end position: pages, or minutes for audio */
  from: number;
  to: number;
  /** time spent reading or listening */
  minutes: number;
}

export interface Note {
  id: string;
  bookId: string;
  kind: "quote" | "note";
  text: string;
  /** page, or minute for audio */
  at?: number;
  createdAt: string;
}

export interface ShelfState {
  version: 1;
  goal: number;
  /** false until the reader picks a goal (new libraries) */
  goalSet?: boolean;
  books: Book[];
  sessions: Session[];
  notes: Note[];
}

export const GENRES: Record<Genre, { label: string; hue: string }> = {
  fiction: { label: "Fiction", hue: "sky" },
  sff: { label: "Science fiction & fantasy", hue: "purple" },
  crime: { label: "Crime & mystery", hue: "pink" },
  history: { label: "History & biography", hue: "yellow" },
  science: { label: "Science & nature", hue: "mint" },
  essays: { label: "Essays & memoir", hue: "stone" },
};

export const FORMAT_LABEL: Record<Format, string> = {
  paper: "Paper",
  ebook: "Ebook",
  audio: "Audio",
};
