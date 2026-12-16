/**
 * builds the search records for every doc (on the server)
 *
 * each doc is split into one record per section (h2 and h3, or less with
 * `maxTocDepth`), so a search can link straight to the part of a page that
 * matched - the content above a page's first section is the page's own record
 *
 * @see `./types.ts` for the fields of a record
 * @see `./engine.ts` for how they're searched
 */

import type { Nodes, Root } from "mdast";

import { toString } from "mdast-util-to-string";

import { isChangelog } from "@/lib/changelog.mts";
import { getDocTree } from "@/lib/filesystem/docs";
import type { DocEntry } from "@/lib/filesystem/docs/types";
import { convertKebabToTitleCase } from "@/lib/filesystem/utils";
import remarkBlockquoteAlerts from "@/lib/mdx/remark-blockquote-alerts.mts";
import { createUniqueHeadingId, getMarkdownParser } from "@/lib/mdx/utils.mts";

import type { PendingRecord, SearchRecord } from "./types";

/** the deepest heading that starts a new record (deeper ones don't) */
const MAX_SECTION_DEPTH = 3;

/**
 * multiplies the score of a page's own record, to rank a page above its
 * sections when they match a query about as well
 */
const PAGE_BOOST = 1.25;

/**
 * multiplies the score of the changelog's records, to rank the docs for a
 * component above the releases that changed it (since almost every release
 * mentions components by name)
 */
const CHANGELOG_BOOST = 0.5;

/** nodes that aren't prose (and so aren't searched) */
const NON_PROSE_NODES = new Set<string>([
  "code", // code blocks (inline code is kept)
  "definition",
  "html",
  "mdxFlowExpression",
  "mdxTextExpression",
  "mdxjsEsm",
  "toml",
  "yaml",
]);

/**
 * nodes that hold inline content, whose children run together (rather than
 * being separated by whitespace like the children of every other node)
 */
const PHRASING_PARENTS = new Set<string>([
  "delete",
  "emphasis",
  "heading",
  "link",
  "linkReference",
  "mdxJsxTextElement",
  "paragraph",
  "strong",
  "tableCell",
]);

/**
 * the text of a node, without code blocks, and with whitespace between blocks
 * (and table cells) so words from different blocks don't run together, which
 * `mdast-util-to-string` doesn't do
 */
const toPlainText = (node: Nodes): string => {
  if (NON_PROSE_NODES.has(node.type)) return "";
  if (node.type === "text" || node.type === "inlineCode") return node.value;
  if (node.type === "break") return " ";
  if (!("children" in node)) return "";

  const separator = PHRASING_PARENTS.has(node.type) ? "" : " ";
  return node.children.map(toPlainText).join(separator);
};

const collapseWhitespace = (text: string) => text.replace(/\s+/g, " ").trim();

/** parses a doc the way it's rendered (for the parts that matter to search) */
const parseDoc = ({ markdown, ext }: DocEntry): Root => {
  const processor = getMarkdownParser(ext)()
    // strips the `[!NOTE]`-style markers from alerts
    .use(remarkBlockquoteAlerts);

  return processor.runSync(processor.parse(markdown));
};

/** splits a doc into records, one per section */
const getDocRecords = (doc: DocEntry, group?: string): SearchRecord[] => {
  const { frontmatter, href, slug, path } = doc;

  const page =
    frontmatter.title ?? convertKebabToTitleCase(slug.at(-1) ?? href);

  const boost = isChangelog(path) ? CHANGELOG_BOOST : undefined;

  const maxDepth = Math.min(
    frontmatter.maxTocDepth ?? MAX_SECTION_DEPTH,
    MAX_SECTION_DEPTH,
  );

  // every heading gets an id (even those that don't start a record) so ids
  // match the rendered doc (see `getTOC` in `@/lib/filesystem/docs/toc.ts`)
  const getHeadingId = createUniqueHeadingId();

  const records: PendingRecord[] = [];

  const startRecord = (record: Omit<PendingRecord, "text" | "source">) =>
    records.push({ ...record, text: [], source: "docs" });

  startRecord({
    href,
    title: page,
    page,
    group,
    parents: [],
    description: frontmatter.description,
    boost: boost ?? PAGE_BOOST,
  });

  // the headings the current section is nested under (and the section's own)
  let headings: { depth: number; text: string }[] = [];

  for (const node of parseDoc(doc).children) {
    if (node.type === "heading") {
      const id = getHeadingId(toString(node));

      // the page's title, which every record already has
      if (node.depth === 1) continue;

      if (node.depth <= maxDepth) {
        const title = collapseWhitespace(toPlainText(node));

        headings = headings.filter(({ depth }) => depth < node.depth);

        startRecord({
          href: `${href}#${id}`,
          title,
          page,
          group,
          parents: headings.map(({ text }) => text),
          boost,
        });

        headings.push({ depth: node.depth, text: title });
        continue;
      }
    }

    // (deeper headings are part of their section's text)
    records.at(-1)?.text.push(toPlainText(node));
  }

  return records.flatMap(({ text, ...record }, index) => {
    const plainText = collapseWhitespace(text.join(" "));

    // sections with nothing but subsections (eg. "## Examples") are found by
    // their subsections' `parents`, but the page itself is always kept
    if (!plainText && index > 0) return [];

    return [{ ...record, text: plainText }];
  });
};

/**
 * the search records for every doc, in sidebar order
 */
const buildSearchRecords = (): SearchRecord[] =>
  getDocTree().flatMap(({ title, docs }) =>
    docs.flatMap((doc) => getDocRecords(doc, title)),
  );

let cachedRecords: SearchRecord[] | undefined;

/**
 * the search records for every doc, in sidebar order
 *
 * docs can't change during a build (or a deployment), so the records are only
 * built once - except in development, where they change all the time
 *
 * @example
 * const records = getSearchRecords();
 * // [{ href: "/getting-started", title: "Getting Started", page: "Getting Started", group: "Installation", ... }, ...]
 */
export const getSearchRecords = (): SearchRecord[] => {
  if (process.env.NODE_ENV === "development") return buildSearchRecords();

  return (cachedRecords ??= buildSearchRecords());
};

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
