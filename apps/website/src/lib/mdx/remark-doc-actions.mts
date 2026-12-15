/**
 * remark plugin that renders a doc's actions right below its headline (its
 * first `#` heading), as a `<DocActions>` (see `src/components/doc-actions.tsx`):
 *
 * - "view as markdown" links to the doc's markdown, eg. `/components/button.md`
 * - "view source" links to a component's folder on github (on `main`), for
 *   docs of a component only, eg. `docs/components/button.mdx` links to
 *   `packages/vesper/src/components/button/`
 * - "view in storybook" links to a component's stories (if it has any) in
 *   storybook, eg. `?path=/story/components-button`
 *
 * documents without a headline, and files outside `docs/` (other than the
 * changelog), are left alone
 */

import type { Root } from "mdast";
import type { MdxJsxAttribute, MdxJsxFlowElement } from "mdast-util-mdx-jsx";
import type { Transformer } from "unified";

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { CHANGELOG_SLUG, isChangelog, REPOSITORY_URL } from "../changelog.mts";
import { type DocumentSlug, documentSlug } from "./doc-slug.mts";

/**
 * monorepo root
 *
 * resolved from this file (`apps/website/src/lib/mdx/`) rather than `cwd` so
 * the plugin works no matter where the build is run from
 */
const REPO_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../..",
);

/** source of `@tenstorrent/vesper`, relative to the monorepo root */
const SRC_PATH = "packages/vesper/src";

/**
 * github url of the folder holding a component's code on `main`, or
 * `undefined` if the doc isn't of a component
 *
 * links to the folder rather than a file, since some components are made up of
 * more than one module (eg. the theme switcher)
 *
 * - ["components", "button"] -> `.../tree/main/packages/vesper/src/components/button`
 * - ["getting-started"] -> `undefined`
 */
const getSourceHref = (slug: DocumentSlug): string | undefined => {
  // don't link to a folder that isn't there
  const modulePath = `${SRC_PATH}/${slug.join("/")}`;
  if (!fs.existsSync(path.join(REPO_DIR, modulePath))) return undefined;

  return `${REPOSITORY_URL}/tree/main/${modulePath}`;
};

/**
 * storybook id of a component's stories, or `undefined` if the doc isn't of a
 * component with stories
 *
 * stories aren't given a `title`, so storybook titles them after their path
 * in `packages/vesper/src/` (dropping a file name that repeats its folder's
 * name), and derives their id from that title:
 *
 * - ["components", "button"] -> `components-button` (from `components/button/button.stories.tsx`)
 * - ["getting-started"] -> `undefined`
 *
 * @see https://storybook.js.org/docs/configure/user-interface/sidebar-and-urls#csf-30-auto-titles
 */
const getStorybookId = (slug: DocumentSlug): string | undefined => {
  const storiesPath = path.join(
    REPO_DIR,
    SRC_PATH,
    ...slug,
    `${slug.at(-1)}.stories.tsx`,
  );
  if (!fs.existsSync(storiesPath)) return undefined;

  return slug.join("-");
};

const attribute = (name: string, value: string): MdxJsxAttribute => ({
  type: "mdxJsxAttribute",
  name,
  value,
});

export default function remarkDocActions(): Transformer<Root> {
  return (tree, file) => {
    const slug = isChangelog(file.path)
      ? CHANGELOG_SLUG
      : documentSlug(file.path);
    if (!slug) return;

    const headline = tree.children.findIndex(
      (node) => node.type === "heading" && node.depth === 1,
    );
    if (headline === -1) return;

    const sourceHref = getSourceHref(slug);
    const storybookId = getStorybookId(slug);

    const actions: MdxJsxFlowElement = {
      type: "mdxJsxFlowElement",
      name: "DocActions",
      attributes: [
        attribute("markdownHref", `/${slug.join("/")}.md`),
        ...(sourceHref ? [attribute("sourceHref", sourceHref)] : []),
        ...(storybookId ? [attribute("storybookId", storybookId)] : []),
      ],
      children: [],
    };

    tree.children.splice(headline + 1, 0, actions);
  };
}
