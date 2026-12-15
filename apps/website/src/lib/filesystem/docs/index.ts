import fs from "node:fs";
import path from "node:path";

import {
  CHANGELOG_DESCRIPTION,
  CHANGELOG_PATH,
  CHANGELOG_SLUG,
  CHANGELOG_TITLE,
} from "@/lib/changelog.mts";
import { convertKebabToTitleCase } from "@/lib/filesystem/utils";

import type {
  DocEntry,
  DocExtension,
  DocGroup,
  ExternalDoc,
  GroupMeta,
} from "./types";

import { readFrontmatter, stripFrontmatter } from "./frontmatter";
import { getDocsMeta } from "./meta";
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
      // (see `docs/meta.yml`)
      group: "handbook",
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
 * compares two optional `order`s: ordered items sort first (lowest to highest)
 * and unordered items sort last
 *
 * returns `0` for a tie, so a fallback can be chained with `||`
 */
const compareOrder = (x: number | undefined, y: number | undefined) => {
  if (x !== undefined && y !== undefined) return x - y;
  if (x !== undefined) return -1;
  if (y !== undefined) return 1;
  return 0;
};

/**
 * sort parsed docs according to the `order` property in their frontmatter (if available),
 * falling back to the doc's href
 */
const docsSortOrder = (a: DocEntry, b: DocEntry) =>
  compareOrder(a.frontmatter.order, b.frontmatter.order) ||
  a.href.localeCompare(b.href);

/**
 * sort groups according to their `order` in `docs/meta.yml` (if available),
 * falling back to the group's name
 */
const groupsSortOrder = (a: DocGroup, b: DocGroup) =>
  compareOrder(a.order, b.order) || (a.name ?? "").localeCompare(b.name ?? "");

/** returns an array of slug segments for every doc */
export const getDocsSlugs = () => getDocsPaths().map(getDocSlug);

/**
 * the folder a doc is in, or `undefined` for top-level docs
 *
 * only the first segment counts - `docs/a/b/c.mdx` is in `a`
 */
const getDocFolder = ({ slug }: DocEntry) =>
  slug.length > 1 ? slug[0] : undefined;

/**
 * get every doc in `docs/`, grouped for navigation
 *
 * - docs in a folder belong to the folder's group
 * - top-level docs belong to the group named by their frontmatter `group`
 * - top-level docs without a `group` come first, untitled
 *
 * every folder is a group titled after its name, and `docs/meta.yml` declares
 * the rest (or sets the title and order of a folder's group) - groups are
 * sorted by their `order` first, then alphabetically
 *
 * docs inside a group are sorted by frontmatter `order` first, then
 * alphabetically
 *
 * @throws if a doc's `group` isn't a folder or declared in `docs/meta.yml`
 *
 * @example
 * const tree = getDocTree();
 * // [{ name: "install", title: "Installation", docs: [...] }, { name: "components", title: "Components", docs: [...] }]
 */
export const getDocTree = (): DocGroup[] => {
  // sorted up front: pushing to a group (below) keeps this order
  const docs = getDocsPaths().map(parseDoc).toSorted(docsSortOrder);

  const groups = new Map<string, DocGroup>();
  const addGroup = ({ name, title, order }: GroupMeta) =>
    groups.set(name, {
      name,
      title: title ?? convertKebabToTitleCase(name),
      order,
      docs: [],
    });

  // every folder is a group...
  for (const folder of new Set(docs.map(getDocFolder))) {
    if (folder) addGroup({ name: folder });
  }

  // ...as is every group in `meta.yml` (which overrides a folder's defaults)
  getDocsMeta().groups.forEach(addGroup);

  const ungrouped: DocGroup = { docs: [] };

  docs.forEach((doc) => {
    const name = getDocFolder(doc) ?? doc.frontmatter.group;
    const group = name === undefined ? ungrouped : groups.get(name);

    if (!group)
      throw new Error(
        `"${doc.path}" declares \`group: ${name}\` in its frontmatter, but ` +
          `"${name}" isn't a folder in \`docs/\` or a group in \`docs/meta.yml\``,
      );

    group.docs.push(doc);
  });

  return [ungrouped, ...[...groups.values()].toSorted(groupsSortOrder)].filter(
    (group) => group.docs.length > 0,
  );
};

export const getSidebarData = () => {
  const items = getDocTree().map(({ name, title, docs }) => ({
    name,
    title,
    pages: docs.map(({ href, frontmatter }) => ({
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
