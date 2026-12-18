/**
 * remark plugin that loads images served by the docs site (eg. the color token
 * previews from `/api/token-color`) from the deployment that renders them
 *
 * documents point these images at the production site with absolute urls, so
 * they also load outside of the site (on github, and in the markdown served
 * for each doc). on the site, this plugin rewrites them to root-relative urls,
 * which every deployment (including local development) serves itself
 *
 * eg.
 * - `<img src="https://vesper.tenstorrent.com/api/token-color/standard/light/stone-0.png" />`
 *   -> `<img src="/api/token-color/standard/light/stone-0.png" />`
 *
 * only `<img>` elements are rewritten: markdown images (`![alt](src)`) render
 * with `next/image` when their url is relative (see `src/mdx-components.tsx`),
 * which stretches them to the full width of the page
 *
 * @see [`PRODUCTION_URL`](apps/website/src/lib/production-url.mts)
 */

import type { Nodes, Root } from "mdast";
import type { MdxJsxFlowElement, MdxJsxTextElement } from "mdast-util-mdx-jsx";
import type { Transformer } from "unified";

import { PRODUCTION_URL } from "../production-url.mts";

/**
 * the root-relative url of an image on the production site, eg.
 * `https://vesper.tenstorrent.com/api/token-color/standard/light/stone-0.png` ->
 * `/api/token-color/standard/light/stone-0.png`
 *
 * @returns the relative url, or `undefined` for images hosted anywhere else
 */
export const toRelativeUrl = (src: string): string | undefined =>
  src.startsWith(`${PRODUCTION_URL}/`)
    ? src.slice(PRODUCTION_URL.length)
    : undefined;

const isImgElement = (
  node: Nodes,
): node is MdxJsxFlowElement | MdxJsxTextElement =>
  (node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement") &&
  node.name === "img";

const rewriteImage = (node: MdxJsxFlowElement | MdxJsxTextElement) => {
  const src = node.attributes.find(
    (attribute) =>
      attribute.type === "mdxJsxAttribute" && attribute.name === "src",
  );

  // a `src` written as an expression (eg. `src={url}`) is left alone
  if (src?.type !== "mdxJsxAttribute" || typeof src.value !== "string") return;

  const relativeUrl = toRelativeUrl(src.value);
  if (relativeUrl) src.value = relativeUrl;
};

const visit = (node: Nodes, visitor: (node: Nodes) => void): void => {
  visitor(node);
  if ("children" in node)
    node.children.forEach((child) => visit(child, visitor));
};

export default function remarkSiteImages(): Transformer<Root> {
  return (tree) => {
    visit(tree, (node) => {
      if (isImgElement(node)) rewriteImage(node);
    });
  };
}
