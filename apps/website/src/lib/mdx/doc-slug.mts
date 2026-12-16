/**
 * maps a document's file on disk to its route in the monorepo root `docs/` folder
 *
 * shared by the remark plugins in this folder, which are loaded by node's type
 * stripping, so this file can only use erasable syntax
 *
 * @see https://nodejs.org/api/typescript.html#type-stripping
 */

import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * monorepo root `docs/` folder
 *
 * resolved from this file (`apps/website/src/lib/mdx/`) rather than `cwd` so
 * the plugins work no matter where the build is run from
 */
const DOCS_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../../..",
  "docs",
);

/** a document's own path segments, relative to `docs/` */
export type DocumentSlug = string[];

/**
 * get a document's own path segments, relative to `docs/`
 *
 * - `docs/getting-started.mdx` -> ["getting-started"]
 * - `docs/components/accordion.mdx` -> ["components", "accordion"]
 * - `docs/guides/react/forms.mdx` -> ["guides", "react", "forms"]
 *
 * returns `null` for files outside `docs/` (eg. `src/app/page.mdx`), which
 * have no doc route
 *
 * (`VFile["path"]` (the virtual file used under the hood by `remark` and `rehype`)
 * is typed as a `string`, but is `undefined` for a file
 * compiled from a value rather than read from disk)
 */
export const documentSlug = (
  filePath: string | undefined,
): DocumentSlug | null => {
  if (!filePath) return null;

  const relativePath = path.relative(DOCS_DIR, filePath);
  if (!relativePath || relativePath.startsWith("..")) return null;

  return relativePath.replace(/\.mdx?$/, "").split(/[\\/]/);
};
