import type { CatalogEntry, Genre } from "./types";

type Row = [
  title: string,
  author: string,
  genre: Genre,
  pages: number,
  year: number,
];

const rows: Row[] = [
  // fiction
  ["The Remains of the Day", "Kazuo Ishiguro", "fiction", 258, 1989],
  ["Klara and the Sun", "Kazuo Ishiguro", "fiction", 303, 2021],
  ["Never Let Me Go", "Kazuo Ishiguro", "fiction", 288, 2005],
  ["Pachinko", "Min Jin Lee", "fiction", 490, 2017],
  ["Middlemarch", "George Eliot", "fiction", 880, 1871],
  ["The Secret History", "Donna Tartt", "fiction", 559, 1992],
  [
    "Tomorrow, and Tomorrow, and Tomorrow",
    "Gabrielle Zevin",
    "fiction",
    401,
    2022,
  ],
  ["Demon Copperhead", "Barbara Kingsolver", "fiction", 548, 2022],
  ["Stoner", "John Williams", "fiction", 288, 1965],
  ["Normal People", "Sally Rooney", "fiction", 273, 2018],
  ["Intermezzo", "Sally Rooney", "fiction", 448, 2024],
  ["The Overstory", "Richard Powers", "fiction", 502, 2018],
  ["Lessons in Chemistry", "Bonnie Garmus", "fiction", 390, 2022],
  ["Small Things Like These", "Claire Keegan", "fiction", 118, 2021],
  ["Train Dreams", "Denis Johnson", "fiction", 116, 2011],
  // science fiction & fantasy
  ["The Left Hand of Darkness", "Ursula K. Le Guin", "sff", 304, 1969],
  ["The Dispossessed", "Ursula K. Le Guin", "sff", 387, 1974],
  ["A Wizard of Earthsea", "Ursula K. Le Guin", "sff", 183, 1968],
  ["Project Hail Mary", "Andy Weir", "sff", 476, 2021],
  ["The Fifth Season", "N. K. Jemisin", "sff", 468, 2015],
  ["Children of Time", "Adrian Tchaikovsky", "sff", 600, 2015],
  ["Station Eleven", "Emily St. John Mandel", "sff", 333, 2014],
  ["Sea of Tranquility", "Emily St. John Mandel", "sff", 255, 2022],
  ["Piranesi", "Susanna Clarke", "sff", 272, 2020],
  ["Dune", "Frank Herbert", "sff", 617, 1965],
  ["Exhalation", "Ted Chiang", "sff", 350, 2019],
  ["Annihilation", "Jeff VanderMeer", "sff", 195, 2014],
  ["A Memory Called Empire", "Arkady Martine", "sff", 462, 2019],
  // crime & mystery
  ["The Thursday Murder Club", "Richard Osman", "crime", 382, 2020],
  ["In the Woods", "Tana French", "crime", 429, 2007],
  ["The Searcher", "Tana French", "crime", 451, 2020],
  ["The Big Sleep", "Raymond Chandler", "crime", 231, 1939],
  ["Magpie Murders", "Anthony Horowitz", "crime", 496, 2016],
  ["The Talented Mr. Ripley", "Patricia Highsmith", "crime", 290, 1955],
  // history & biography
  ["The Guns of August", "Barbara W. Tuchman", "history", 511, 1962],
  ["SPQR", "Mary Beard", "history", 608, 2015],
  ["The Power Broker", "Robert A. Caro", "history", 1336, 1974],
  ["Empire of Pain", "Patrick Radden Keefe", "history", 535, 2021],
  ["Say Nothing", "Patrick Radden Keefe", "history", 441, 2018],
  [
    "The Dawn of Everything",
    "David Graeber & David Wengrow",
    "history",
    704,
    2021,
  ],
  ["The Warmth of Other Suns", "Isabel Wilkerson", "history", 622, 2010],
  // science & nature
  ["Entangled Life", "Merlin Sheldrake", "science", 368, 2020],
  ["The Hidden Life of Trees", "Peter Wohlleben", "science", 288, 2015],
  ["The Gene", "Siddhartha Mukherjee", "science", 592, 2016],
  ["An Immense World", "Ed Yong", "science", 464, 2022],
  ["Braiding Sweetgrass", "Robin Wall Kimmerer", "science", 408, 2013],
  ["The Emperor of All Maladies", "Siddhartha Mukherjee", "science", 571, 2010],
  ["H Is for Hawk", "Helen Macdonald", "science", 300, 2014],
  // essays & memoir
  ["Educated", "Tara Westover", "essays", 334, 2018],
  ["Crying in H Mart", "Michelle Zauner", "essays", 239, 2021],
  ["The Year of Magical Thinking", "Joan Didion", "essays", 227, 2005],
  ["Slouching Towards Bethlehem", "Joan Didion", "essays", 238, 1968],
  ["Bird by Bird", "Anne Lamott", "essays", 238, 1994],
  ["Know My Name", "Chanel Miller", "essays", 357, 2019],
  ["Pilgrim at Tinker Creek", "Annie Dillard", "essays", 288, 1974],
  ["Upstream", "Mary Oliver", "essays", 178, 2016],
];

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export const CATALOG: CatalogEntry[] = rows.map(
  ([title, author, genre, pages, year]) => ({
    id: slug(title),
    title,
    author,
    genre,
    pages,
    // audiobooks run about 1.9 minutes per printed page; round to 5 minutes
    audioMinutes: Math.round((pages * 1.9) / 5) * 5,
    year,
  }),
);

export const catalogById = new Map(CATALOG.map((entry) => [entry.id, entry]));
