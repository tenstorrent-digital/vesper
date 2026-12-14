import browserslist from "browserslist";
import { browserslistToTargets, bundle, transform } from "lightningcss";
import fs from "node:fs";
import path from "node:path";

import packageJson from "../package.json" with { type: "json" };
import { resolvePackagePath } from "./utils";

/**
 * Target browsers with >= 0.25% market share
 *
 * https://lightningcss.dev/transpilation.html#browser-targets
 */
const targets = browserslistToTargets(browserslist(">= 0.25%"));

/**
 * the stylesheets consumers can import, as paths relative to `./dist` (and to
 * `./src`, which has the same layout), eg. `styles/styles.css` for
 * `@tenstorrent/vesper/styles.css`
 *
 * read from `exports` in `package.json`, so new css exports get published
 * without any changes here
 */
const EXPORTED_CSS_FILES = Object.values(packageJson.exports).flatMap(
  (target) => {
    if (typeof target !== "string" || !target.endsWith(".css")) {
      return [];
    }

    const relativePath = path.relative("dist", target);

    if (relativePath.startsWith("..")) {
      throw new Error(`css export "${target}" must be inside ./dist`);
    }

    return [relativePath];
  },
);

/**
 * stylesheets (paths relative to `./src`) that are bundled into one file
 * instead of being transformed on their own
 *
 * bundling inlines each `@import "…" layer(name);` as an `@layer name { … }`
 * block, so consumers' bundlers don't need to support `layer()` in `@import`
 *
 * next.js builds that use webpack process css with a fork of `css-loader` 5
 * that doesn't support `layer()` in `@import`, and wrap the imported files in
 * `@media layer(name) { … }` instead, which browsers ignore
 *
 * @see https://github.com/vercel/next.js/issues/55763
 */
const BUNDLED_CSS_FILES = new Set([path.join("styles", "styles.css")]);

/**
 * resolves the `url` of an `@import` in `./src/${relativePath}`
 *
 * @returns the path (relative to `./src`) of the imported stylesheet, or
 * `undefined` if it isn't a local file (eg. `tailwindcss`, or `https://…`),
 * which is left for consumers' bundlers to resolve
 */
const resolveImport = (relativePath: string, url: string) => {
  if (!url.startsWith("./") && !url.startsWith("../")) {
    return undefined;
  }

  const importedPath = path.join(path.dirname(relativePath), url);

  if (
    importedPath.startsWith("..") ||
    !fs.existsSync(resolvePackagePath(`./src/${importedPath}`))
  ) {
    throw new Error(
      `"${url}" (imported by ./src/${relativePath}) must be a file inside ./src`,
    );
  }

  return importedPath;
};

/**
 * compiles `./src/${relativePath}` for `./dist`
 *
 * @returns the compiled css, and the paths (relative to `./src`) of the local
 * stylesheets it still imports, which need to be published along with it
 */
const compileCSS = (relativePath: string) => {
  const sourcePath = resolvePackagePath(`./src/${relativePath}`);

  if (BUNDLED_CSS_FILES.has(relativePath)) {
    // bundling inlines every local stylesheet the file imports
    const { code } = bundle({ filename: sourcePath, minify: true, targets });

    return { code, imports: [] };
  }

  const urls: string[] = [];

  const { code } = transform({
    filename: relativePath,
    code: fs.readFileSync(sourcePath),
    minify: true,
    targets,
    visitor: {
      Rule: {
        import: (rule) => {
          urls.push(rule.value.url);
        },
      },
    },
  });

  const imports = urls.flatMap((url) => resolveImport(relativePath, url) ?? []);

  return { code, imports };
};

/**
 * compiles the stylesheets consumers can import: the css exports, and the
 * local stylesheets they import (recursively)
 *
 * every other stylesheet in `./src` (eg. the token and component stylesheets
 * that `styles.css` bundles) isn't published
 *
 * @returns the compiled css for each stylesheet, keyed by its path relative to
 * `./dist`
 */
const compilePublishedCSS = () => {
  const compiled = new Map<string, Uint8Array>();

  const compileWithImports = (relativePath: string) => {
    if (compiled.has(relativePath)) {
      return;
    }

    const { code, imports } = compileCSS(relativePath);
    compiled.set(relativePath, code);

    for (const importedPath of imports) {
      compileWithImports(importedPath);
    }
  };

  for (const relativePath of EXPORTED_CSS_FILES) {
    compileWithImports(relativePath);
  }

  return compiled;
};

// get paths (relative to `./dist`) of all css files inside `./dist`
const getDistCSSFiles = (relativeDir = ""): string[] => {
  const dirPath = resolvePackagePath(`./dist/${relativeDir}`);

  if (!fs.existsSync(dirPath)) {
    return [];
  }

  const cssFiles: string[] = [];

  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const relativePath = path.join(relativeDir, entry.name);

    if (entry.isDirectory()) {
      cssFiles.push(...getDistCSSFiles(relativePath));
      continue;
    }

    if (entry.isFile() && entry.name.endsWith(".css")) {
      cssFiles.push(relativePath);
    }
  }

  return cssFiles;
};

// remove empty directories inside `./dist` (relative to `./dist`)
const removeEmptyDirectories = (relativeDir = "") => {
  const dirPath = resolvePackagePath(`./dist/${relativeDir}`);

  if (!fs.existsSync(dirPath)) {
    return;
  }

  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      removeEmptyDirectories(path.join(relativeDir, entry.name));
    }
  }

  // never remove `./dist` itself
  if (relativeDir !== "" && fs.readdirSync(dirPath).length === 0) {
    fs.rmSync(dirPath, { recursive: true, force: true });
  }
};

/**
 * write `contents` to `./dist/${relativePath}` only if it differs from what is
 * already on disk
 *
 * @returns whether the file was actually written
 */
const writeIfChanged = (relativePath: string, contents: Buffer): boolean => {
  const destinationPath = resolvePackagePath(`./dist/${relativePath}`);

  if (
    fs.existsSync(destinationPath) &&
    fs.readFileSync(destinationPath).equals(contents)
  ) {
    return false;
  }

  fs.mkdirSync(resolvePackagePath(`./dist/${path.dirname(relativePath)}`), {
    recursive: true,
  });

  /*
    write + rename so consumers never observe a partially written file
    (`rename` is atomic within the same directory)
  */
  const temporaryPath = resolvePackagePath(
    `./dist/${path.join(path.dirname(relativePath), `.${path.basename(relativePath)}.tmp`)}`,
  );

  fs.writeFileSync(temporaryPath, contents);
  fs.renameSync(temporaryPath, destinationPath);

  return true;
};

export const syncCSS = async () => {
  const publishedCSS = compilePublishedCSS();
  const changed: string[] = [];

  for (const [relativePath, code] of publishedCSS) {
    if (writeIfChanged(relativePath, Buffer.from(code))) {
      changed.push(relativePath);
    }
  }

  // remove css that's no longer published (eg. deleted from `./src`)
  for (const relativePath of getDistCSSFiles()) {
    if (publishedCSS.has(relativePath)) {
      continue;
    }

    fs.rmSync(resolvePackagePath(`./dist/${relativePath}`), { force: true });
    changed.push(relativePath);
  }

  removeEmptyDirectories();

  return changed;
};
