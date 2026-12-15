import type { ComponentType } from "react";

export type DocExtension = "md" | "mdx";

export type TOCItem = {
  id: string;
  text: string;
  depth: 1 | 2 | 3 | 4 | 5 | 6;
};

/**
 * frontmatter fields
 *
 * every field is optional so missing values don't fail builds
 */
export interface Frontmatter {
  /** page title, used for `<title>`, the sidebar, and breadcrumbs */
  title?: string;
  /** short summary, used for `<meta name="description">` */
  description?: string;
  /**
   * name of the sidebar group a top-level doc belongs to, which has to be
   * declared in `docs/meta.yml` (or be the name of a folder in `docs/`)
   *
   * ignored for docs inside a folder, which always belong to their folder's
   * group - top-level docs without a group are listed before every group
   */
  group?: string;
  /** sort weight within the doc's group - unordered docs sort alphabetically */
  order?: number;
  /**
   * deepest heading level listed in the doc's table of contents
   * @default 6
   */
  maxTocDepth?: number;
}

/**
 * a doc rendered on the site that lives outside of `docs/` (and so can't be
 * found by its path, or declare its own frontmatter)
 */
export interface ExternalDoc {
  /** see `DocEntry["slug"]` */
  slug: string[];
  /** merged over the doc's own frontmatter (if any) */
  frontmatter: Frontmatter;
}

export interface DocEntry {
  /** absolute path to the doc on disk */
  path: string;
  /** raw text content of the doc file, without frontmatter */
  markdown: string;
  /**
   * array of path segments relative to `docs/`
   *
   * for example, for `docs/components/accordion.mdx`, the slug would
   * be `["components", "accordion"]`
   */
  slug: string[];
  /** route for this doc, eg. `/components/accordion` */
  href: string;
  /** doc's file extension (we need to resolve the right dynamic import) */
  ext: DocExtension;
  frontmatter: Frontmatter;
  toc: TOCItem[];
}

export interface DocModule {
  default: ComponentType;
  frontmatter?: Frontmatter;
}

/**
 * a sidebar group declared in `docs/meta.yml`
 *
 * every folder in `docs/` is also a group - declaring a group with the same
 * name as a folder sets its `title` and `order`
 */
export interface GroupMeta {
  /** matched against a doc's frontmatter `group`, or a folder in `docs/` */
  name: string;
  /**
   * heading for the group, used for the sidebar and `llms.txt`
   * @default the group's name in Title Case
   */
  title?: string;
  /** sort weight among groups - unordered groups sort alphabetically */
  order?: number;
}

/** the contents of `docs/meta.yml` */
export interface DocsMeta {
  groups: GroupMeta[];
}

export interface DocGroup {
  /**
   * name of a folder in `docs/` or a group declared in `docs/meta.yml`
   *
   * `undefined` for top-level docs that don't declare a `group`
   */
  name?: string;
  /** heading for the group (`undefined` when `name` is) */
  title?: string;
  /** sort weight among groups */
  order?: number;
  /** the group's docs, sorted by frontmatter `order`, then alphabetically */
  docs: DocEntry[];
}
