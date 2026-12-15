/**
 * the search engine, which runs on both the client (the search dialog) and the
 * server (`/api/search`) to rank results the same way in both
 *
 * records are indexed with MiniSearch, for full-text search with BM25 ranking
 * and prefix and fuzzy matching
 *
 * the search dialog imports this module, so it can't import anything that
 * only runs on the server
 *
 * @see https://lucaong.github.io/minisearch/
 */

import MiniSearch, { type SearchOptions } from "minisearch";

import type { SearchHit, SearchRecord } from "./types";

/** where the search records are served from, as JSON (`SearchRecord[]`) */
export const SEARCH_INDEX_PATH = "/api/search/index.json";

/** where the search API (for agents) is served from */
export const SEARCH_API_PATH = "/api/search";

/** how many hits `search` returns by default */
export const DEFAULT_SEARCH_LIMIT = 20;

/** the fields of a record that are searched */
type SearchField = keyof Pick<
  SearchRecord,
  "title" | "page" | "parents" | "description" | "text"
>;

const FIELDS: SearchField[] = [
  "title",
  "page",
  "parents",
  "description",
  "text",
];

const isSearchField = (field: string): field is SearchField =>
  (FIELDS as readonly string[]).includes(field);

/**
 * how much a match in each field multiplies a record's score, compared to a
 * match in `text`
 *
 * every section of a page also matches the page's title (`page`), so that
 * eg. "button sizes" finds the "Sizes" section of the button docs - but a
 * match on a section's own title scores higher, which ranks the page itself
 * first for "button"
 */
const FIELD_BOOSTS: Record<SearchField, number> = {
  title: 4,
  page: 2,
  parents: 1.5,
  description: 1.5,
  text: 1,
};

/**
 * words left out of a query (unless it's made up of nothing else), since
 * every term of a query has to match, and these rarely say anything about
 * what's being searched for, eg. "how do i close a modal"
 */
const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "are",
  "can",
  "do",
  "does",
  "for",
  "how",
  "i",
  "in",
  "is",
  "it",
  "of",
  "on",
  "or",
  "the",
  "to",
  "what",
  "when",
  "where",
  "which",
  "why",
  "with",
]);

/**
 * splits text into words: runs of letters and numbers, or version-like
 * numbers (eg. `0.5.3`, as one word)
 *
 * (MiniSearch's default only splits on whitespace and punctuation, which would
 * index `<Modal>` as `<modal>`, since `<` and `>` are symbols)
 */
const WORD = /\d+(?:\.\d+)+|[\p{L}\p{N}]+/gu;

const tokenize = (text: string) => text.match(WORD) ?? [];

/** the words of a query, without stop words (see `STOP_WORDS`) */
const getQueryTerms = (query: string) => {
  const terms = tokenize(query.toLowerCase());
  const meaningful = terms.filter((term) => !STOP_WORDS.has(term));

  return meaningful.length > 0 ? meaningful : terms;
};

const SEARCH_OPTIONS: SearchOptions = {
  boost: FIELD_BOOSTS,
  // search as you type, eg. "tool" matches "tooltip"
  prefix: true,
  // allow a typo for every 5 characters or so, eg. "accordian", but not in
  // short words, which would match too many other short words (eg. "modal"
  // and "model")
  fuzzy: (term) => (term.length > 5 ? 0.2 : false),
  // every word of a query has to match (see `search` for the fallback)
  combineWith: "AND",
};

/** a search index, made by `createSearchIndex` */
export interface SearchIndex {
  /** how many records the index holds */
  size: number;
  /** finds the records that match a query, best match first */
  search: (query: string, options?: { limit?: number }) => SearchHit[];
}

/**
 * indexes records for searching
 *
 * @example
 * createSearchIndex(records).search("toast duration", { limit: 5 });
 */
export const createSearchIndex = (
  records: readonly SearchRecord[],
): SearchIndex => {
  const recordsByHref = new Map(records.map((record) => [record.href, record]));

  const minisearch = new MiniSearch<SearchRecord>({
    idField: "href",
    fields: FIELDS,
    tokenize,
    extractField: (record, field) => {
      // (MiniSearch also gets a record's id with this)
      if (field === "href") return record.href;
      if (!isSearchField(field)) return undefined;

      const value = record[field];
      return Array.isArray(value) ? value.join(" ") : value;
    },
    searchOptions: {
      ...SEARCH_OPTIONS,
      boostDocument: (href: string) => recordsByHref.get(href)?.boost ?? 1,
    },
  });

  minisearch.addAll(records);

  const search: SearchIndex["search"] = (
    query,
    { limit = DEFAULT_SEARCH_LIMIT } = {},
  ) => {
    const terms = getQueryTerms(query);
    if (terms.length === 0) return [];

    const queryString = terms.join(" ");

    let results = minisearch.search(queryString);

    // nothing matches every word, so match any word instead (ranking records
    // that match more of them first), since the alternative is no results
    if (results.length === 0 && terms.length > 1)
      results = minisearch.search(queryString, { combineWith: "OR" });

    return results
      .slice(0, limit)
      .flatMap(({ id, score, terms: matchedTerms }) => {
        const record = recordsByHref.get(String(id));
        if (!record) return [];

        return [
          {
            record,
            score,
            terms: matchedTerms,
            excerpt: getExcerpt(record, matchedTerms),
          },
        ];
      });
  };

  return { size: records.length, search };
};

const escapeRegExp = (text: string) =>
  text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * matches any of the terms at the start of a word (case-insensitive)
 *
 * longer terms come first, so the whole of "toasts" is matched instead of the
 * "toast" inside it
 */
const getTermsPattern = (terms: readonly string[]) => {
  const alternatives = terms
    .filter(Boolean)
    .toSorted((a, b) => b.length - a.length)
    .map(escapeRegExp);
  if (alternatives.length === 0) return undefined;

  return new RegExp(`(?<![\\p{L}\\p{N}])(${alternatives.join("|")})`, "giu");
};

/** how long an excerpt is (roughly, since it's cut between words) */
const EXCERPT_LENGTH = 160;

/** how much text an excerpt shows before its match (roughly) */
const EXCERPT_LEAD = 40;

/**
 * a passage of the record's text around the first of the terms in it,
 * cut between words
 *
 * falls back to the start of the text (or the page's description) when none
 * of the terms are in it, since the record matched on one of its titles
 */
export const getExcerpt = (
  record: SearchRecord,
  terms: readonly string[],
): string | undefined => {
  const text = record.text || record.description;
  if (!text) return undefined;

  const match = getTermsPattern(terms)?.exec(text)?.index ?? 0;

  let start = 0;
  if (match > EXCERPT_LEAD) {
    // cut at the first space before the lead-in, or the match itself
    const space = text.lastIndexOf(" ", match - EXCERPT_LEAD);
    start = space === -1 ? match : space + 1;
  }

  let end = text.length;
  if (end - start > EXCERPT_LENGTH) {
    const space = text.indexOf(" ", start + EXCERPT_LENGTH);
    end = space === -1 ? text.length : space;
  }

  return [
    start > 0 ? "…" : "",
    text.slice(start, end).trim(),
    end < text.length ? "…" : "",
  ].join("");
};

/**
 * splits text into the parts that match the terms (from a `SearchHit`), and
 * the parts that don't, so the matches can be highlighted
 *
 * @example
 * splitHighlights("Self-dismissing toasts", ["toasts"]);
 * // [{ text: "Self-dismissing ", highlight: false }, { text: "toasts", highlight: true }]
 */
export const splitHighlights = (
  text: string,
  terms: readonly string[],
): { text: string; highlight: boolean }[] => {
  const pattern = getTermsPattern(terms);
  if (!pattern) return [{ text, highlight: false }];

  // splitting on a capturing group alternates text, match, text, match...
  return text
    .split(pattern)
    .map((part, index) => ({ text: part, highlight: index % 2 === 1 }))
    .filter((part) => part.text.length > 0);
};
