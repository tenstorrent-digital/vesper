import fs from "node:fs";
import path from "node:path";

import {
  CHANGELOG_DESCRIPTION,
  CHANGELOG_PATH,
  CHANGELOG_SLUG,
  CHANGELOG_TITLE,
} from "@/lib/changelog.mts";

import type { DocEntry, DocExtension, DocGroup, ExternalDoc } from "./types";

import { readFrontmatter, stripFrontmatter } from "./frontmatter";
import { getTOC } from "./toc";

const REPO_DIR = path.join(
  process.cwd(), // `apps/website/`
  "..",
  "..",
);

const DOCS_DIR = path.join(REPO_DIR, "docs");

const VESPER_DIR = path.join(REPO_DIR, "packages", "vesper");

/**
 * docs rendered on the site from outside of `docs/`, keyed by their path
 *
 * NOTE: each of these also has to be imported by `loadDoc` (in `./load.ts`)
 */
const EXTERNAL_DOCS: Record<string, ExternalDoc> = {
  [CHANGELOG_PATH]: {
    slug: CHANGELOG_SLUG,
    frontmatter: {
      title: CHANGELOG_TITLE,
      description: CHANGELOG_DESCRIPTION,
      // list releases only (not their "Patch Changes", "Minor Changes", etc.)
      maxTocDepth: 2,
    },
  },
};

export const getVesperPackageJson = () =>
  JSON.parse(
    fs.readFileSync(path.join(VESPER_DIR, "package.json"), {
      encoding: "utf-8",
    }),
  );

/**
 * returns an array of absolute paths pointing to files on disk that
 * should be compiled to a `DocEntry` and rendered on the docs website
 */
const getDocsPaths = () => [
  ...fs
    .readdirSync(DOCS_DIR, { withFileTypes: true, recursive: true })
    .filter(
      (entry) =>
        entry.isFile() &&
        entry.name.toLowerCase() !== "readme.md" &&
        /\.(md|mdx)$/.test(entry.name),
    )
    .map((entry) => path.join(entry.parentPath, entry.name)),
  ...Object.keys(EXTERNAL_DOCS),
];

/** extracts a doc's slug from its filesystem path */
const getDocSlug = (docPath: string) =>
  EXTERNAL_DOCS[docPath]?.slug ??
  path
    .relative(DOCS_DIR, docPath)
    .replace(/\.[^/.]+$/, "")
    .split(path.sep);

/** extracts a doc's extension from its filesystem path */
const getDocExt = (docPath: string): DocExtension =>
  docPath.endsWith(".mdx") ? "mdx" : "md";

/** gets the raw text content of a doc file */
const getRawDoc = (docPath: string) =>
  fs.readFileSync(docPath, { encoding: "utf-8" });

/** given a path to a doc, parses the doc into a `DocEntry` */
export const parseDoc = (docPath: string): DocEntry => {
  const external = EXTERNAL_DOCS[docPath];

  const slug = getDocSlug(docPath);
  const ext = getDocExt(docPath);
  const raw = getRawDoc(docPath);
  const markdown = stripFrontmatter(raw);
  const frontmatter = { ...readFrontmatter(raw), ...external?.frontmatter };
  const toc = getTOC(markdown, ext, frontmatter.maxTocDepth);
  const href = `/${slug.join("/")}`;

  return { path: docPath, toc, slug, ext, markdown, frontmatter, href };
};

/**
 * get a single doc by its slug (path relative to `docs/`)
 *
 * @param {string[]} slug - slug of the doc to get (note that we use an array of segments here, not a string)
 *
 * @example
 * const accordionDoc = getDoc(["components", "accordion"]);
 *
 * @see [`loadDoc`](apps/website/src/lib/filesystem/docs/load.ts) - for _loading_ the doc
 */
export const getDoc = (slug: string[]) => {
  const path = getDocsPaths().find(
    (path) => slug.join("/") === getDocSlug(path).join("/"),
  );
  if (!path) return undefined;

  return parseDoc(path);
};

/**
 * sort parsed docs according to the `order` property in their frontmatter (if available),
 * falling back to the doc's href
 */
export const docsSortOrder = (a: DocEntry, b: DocEntry) => {
  const [x, y] = [a.frontmatter.order, b.frontmatter.order];

  // sort by `order` (if avail)
  if (x !== undefined && y !== undefined && x !== y) return x - y;
  if (x !== undefined && y === undefined) return -1;
  if (y !== undefined && x === undefined) return 1;

  // then by href
  return a.href.localeCompare(b.href);
};

/** returns an array of slug segments for every doc */
export const getDocsSlugs = () => getDocsPaths().map(getDocSlug);

/**
 * get every doc in `docs/`, grouped by folder for navigation
 *
 * top-level docs come first, then each folder alphabetically
 *
 * docs inside a group are sorted by frontmatter `order` first, then
 * alphabetical
 *
 * @example
 * const tree = getDocTree();
 * // [{ docs: [getting-started] }, { folder: "components", docs: [...] }]
 */
export const getDocTree = (): DocGroup[] => {
  const groups = new Map<string, string[]>();

  getDocsPaths().forEach((path) => {
    const slug = getDocSlug(path);

    // only the first segment groups a doc — `docs/a/b/c.mdx` groups under `a`
    const folder = slug.length > 1 ? slug[0]! : "";
    groups.set(folder, [...(groups.get(folder) ?? []), path]);
  });

  return (
    [...groups.entries()]
      // sort top-level docs first, then folders alphabetically
      .toSorted(([a], [b]) =>
        a === "" ? -1 : b === "" ? 1 : a.localeCompare(b),
      )
      .map(([folder, docPaths]) => ({ folder: folder || undefined, docPaths }))
  );
};

export const getSidebarData = () => {
  const items = getDocTree().map(({ folder, docPaths }) => ({
    folder,
    pages: docPaths
      .map(parseDoc)
      .toSorted(docsSortOrder)
      .map(({ href, frontmatter }) => ({
        href,
        title: frontmatter.title,
      })),
  }));

  const packageJson = getVesperPackageJson();

  return { items, packageJson };
};

export const getPageTitles = () =>
  Object.fromEntries(
    getDocsPaths().flatMap((doc) => {
      const { frontmatter, href } = parseDoc(doc);
      return frontmatter.title ? [[href, frontmatter.title]] : [];
    }),
  );

export const markdownFileAsPrompt = (title: string, markdown: string) =>
  [
    `You are helping me use Vesper, Tenstorrent's React design system.`,
    `Below is the full documentation for "${title}".`,
    `Answer using only these APIs, and prefer the documented defaults.`,
    ``,
    `---`,
    ``,
    markdown,
  ].join("\n");
