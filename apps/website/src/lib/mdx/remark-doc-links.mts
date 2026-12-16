/**
 * remark plugin to rewrite relative links before we render them
 *
 * this way links resolve both:
 * - on github (where it points at the real file)
 * - on the website (where this plugin rewrites it to the document's route)
 *
 * for example:
 * - [Icon Button](./icon-button.mdx) -> /components/icon-button
 * - [Getting Started](../getting-started.mdx#installation) -> /getting-started#installation
 */

import type { Link, Nodes, Root } from "mdast";
import type { Transformer } from "unified";

import { type DocumentSlug, documentSlug } from "./doc-slug.mts";

/** only rewrite relative links that point at a document */
export const isRelativeDoc = (url: string): boolean =>
  /^\.{1,2}\//.test(url) && /\.mdx?($|[#?])/.test(url);

/**
 * rewrite a doc's relative links between documents in the monorepo root `docs/` folder
 *
 * - `./theming.mdx` -> `/theming`
 * - `../components/button.mdx#props` -> `/components/button#props`
 */
export const resolveDocUrl = (
  url: string,
  slug: DocumentSlug,
): string | null => {
  // split the url into path and hash/query (if any)
  const splitAt = url.search(/[#?]/);
  // url path is before the splitAt
  const [urlPath, hash] =
    splitAt === -1 ? [url, ""] : [url.slice(0, splitAt), url.slice(splitAt)];

  const segments = slug.slice(0, -1); // the document's own folder
  for (const segment of urlPath.split("/")) {
    if (segment === "." || segment === "") continue; // skip current/parent folder segments
    if (segment === "..") {
      // go up a level for parent folder segments, bailing out of links that
      // point above the `docs/` folder
      if (segments.length === 0) return null;
      segments.pop();
    } else segments.push(segment.replace(/\.mdx?$/, ""));
  }

  // then we can return the resolved path and add the hash/queries back
  return `/${segments.join("/")}${hash}`;
};

/**
 * visit all links in the MD/MDX and rewrites relative doc links
 */
const visitLinks = (node: Nodes, visit: (link: Link) => void): void => {
  if (node.type === "link") visit(node);
  if ("children" in node)
    node.children.forEach((child) => visitLinks(child, visit));
};

export default function remarkDocLinks(): Transformer<Root> {
  return (tree, file) => {
    const slug = documentSlug(file.path);

    // leave links in documents outside `docs/` alone
    if (!slug) return;

    visitLinks(tree, (node) => {
      if (isRelativeDoc(node.url)) {
        const resolvedUrl = resolveDocUrl(node.url, slug);
        if (resolvedUrl) node.url = resolvedUrl;
      }
    });
  };
}
