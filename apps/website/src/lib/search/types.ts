/**
 * types shared by the search index (built on the server, see `./records.ts`),
 * the search engine (`./engine.ts`), the search dialog, and `/api/search`
 *
 * a record is plain, serializable data, so anything that can be turned into
 * one can be searched alongside the docs (eg. GitHub issues and pull requests)
 */

/** where a record came from */
export type SearchSource = "docs";

/** one searchable section of a page: its heading, and the prose below it */
export interface SearchRecord {
  /**
   * the section's route, which also uniquely identifies the record
   *
   * a page's first record (the content above its first heading) links to the
   * page itself, and every other record links to its heading's anchor,
   * eg. `/components/button` and `/components/button#props`
   */
  href: string;
  /** the section's heading, or the page's title for the page's first record */
  title: string;
  /** title of the page the section is on */
  page: string;
  /** title of the sidebar group the page belongs to, if any, eg. "Components" */
  group?: string;
  /**
   * the headings a section is nested under (not including the page's title),
   * eg. `["Examples"]` for an "### Basic usage" below "## Examples"
   */
  parents: string[];
  /** the page's description (only on a page's first record) */
  description?: string;
  /**
   * the section's prose, as plain text (without code blocks)
   *
   * empty in the records sent along with every page, which only hold the
   * titles of the pages and sections (see `toTitleOnlyRecord`)
   */
  text: string;
  /**
   * multiplies the score of the record, so that some records rank lower or
   * higher than others with similar matches
   * @default 1
   */
  boost?: number;
  source: SearchSource;
}

/** a record that matched a query */
export interface SearchHit {
  record: SearchRecord;
  /** relevance, higher is better (only comparable between hits of a query) */
  score: number;
  /**
   * every term in the record that matched the query (lowercased), including
   * those matched by prefix or fuzzy matching, eg. `toasts` for `toast`
   */
  terms: string[];
  /**
   * a short passage of the record's text around its first match, or the
   * page's description if the text doesn't contain one
   */
  excerpt?: string;
}

/**
 * strips the text from a record, leaving its titles (and the page's
 * description)
 *
 * the titles of every page and section are small enough to be sent along with
 * every page, so the search dialog can search them the moment it opens, while
 * the full text (much bigger) is fetched separately
 */
export const toTitleOnlyRecord = (record: SearchRecord): SearchRecord => ({
  ...record,
  text: "",
});
