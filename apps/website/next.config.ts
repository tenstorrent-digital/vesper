import type { NextConfig } from "next";

import createMDX from "@next/mdx";
import path from "node:path";
import { fileURLToPath } from "node:url";

const appRoot = path.dirname(fileURLToPath(import.meta.url));
const monorepoRoot = path.join(appRoot, "..", "..");

/**
 * the examples (`apps/examples`) dev server, which `yarn dev:website` starts
 * too: in development, this site sends the examples' paths to it
 *
 * built, the examples are static files in `public/` instead (copied there by
 * `examples#build:static`), and each example's paths are rewritten to its page
 */
const EXAMPLES_DEV_URL = "http://localhost:3001";

const nextConfig: NextConfig = {
  /**
   * pin the workspace root so next's turbopack (not from the monorepo) can
   * resolve `packages/vesper` via the symlink from turbo in monorepo with
   * `node_modules/@tenstorrent/vesper`
   *
   * (without this, next infers the root from the nearest lockfile)
   */
  turbopack: {
    root: monorepoRoot,
    rules: {
      "*.yaml": {
        loaders: ["yaml-loader"],
        as: "*.js",
      },
      "*.yml": {
        loaders: ["yaml-loader"],
        as: "*.js",
      },
    },
  },

  agentRules: false,

  poweredByHeader: false,

  experimental: {
    /**
     * since we import components from `@tenstorrent/vesper` with turbo, and
     * `@tenstorrent/vesper` is compiled into `dist` by a separate watcher,
     * we want to use turbo's cache in development
     *
     * without this, if the app is shut down or restarted from turbo (ctrl-c)
     * or via `concurrently --kill-others`, turbo sometimes restores an
     * older snapshot from the dev cache, leaving stale CSS and components
     * in the browser
     *
     * @see https://nextjs.org/docs/app/api-reference/config/next-config-js/turbopackFileSystemCache
     */
    turbopackFileSystemCacheForDev: false,
  },

  pageExtensions: [
    "ts",
    "tsx",

    // allow creating next `page.{ext}`s with markdown
    "md",
    "mdx",
  ],

  skipTrailingSlashRedirect: true,

  async rewrites() {
    /**
     * serves each example at `/examples/<name>`, and the files under its asset
     * prefix (the `/examples` page itself is this site's, in
     * `src/app/examples/page.tsx`)
     *
     * must match `assetPrefix` in `apps/examples/next.config.ts`, and the
     * paths in `apps/examples/src/shared/paths.ts`
     */
    const examples =
      process.env.NODE_ENV === "development"
        ? {
            // before `public/`, so a static export left from a build can't
            // stand in for the dev server
            beforeFiles: [
              {
                source: "/examples/:path+",
                destination: `${EXAMPLES_DEV_URL}/examples/:path+`,
              },
              {
                source: "/examples-static/:path+",
                destination: `${EXAMPLES_DEV_URL}/examples-static/:path+`,
              },
            ],
            afterFiles: [],
          }
        : {
            beforeFiles: [],
            // after `public/`, so the export's own files (scripts, icons) are
            // served as they are, and every other path under an example loads
            // its page, where the example's router takes over
            afterFiles: [
              {
                source: "/examples/:name/:path*",
                destination: "/examples/:name.html",
              },
            ],
          };

    return {
      beforeFiles: examples.beforeFiles,
      afterFiles: [
        ...examples.afterFiles,

        /**
         * serves the source of a doc next to the page that renders it
         * @see [`src/app/raw/[...doc]/route.ts`](apps/website/src/app/raw/[...doc]/route.ts)
         */
        { source: "/:doc+.md", destination: "/raw/:doc+" },
      ],
      fallback: [],
    };
  },

  async redirects() {
    return [
      /**
       * redirects requests to `/raw/*` to their `.md`-extended rewrites
       * @see [`src/app/raw/[...doc]/route.ts`](apps/website/src/app/raw/[...doc]/route.ts)
       */
      { source: "/raw/:doc+", destination: "/:doc+.md", permanent: false },

      /**
       * drops the trailing slash from the examples' paths, as next does for
       * this site's own pages (this site skips that redirect)
       */
      { source: "/examples/", destination: "/examples", permanent: true },
      {
        source: "/examples/:path+/",
        destination: "/examples/:path+",
        permanent: true,
      },
    ];
  },
};

const withMDX = createMDX({
  // handle both .md and .mdx files
  extension: /\.(md|mdx)$/,

  options: {
    /**
     * to use remark/rehype plugins with turborepo, we have to
     * specify plugin names using a string (no need for `import`)
     *
     * our own plugins are authored in typescript (`.mts`) and are loaded by
     * node's type stripping, which erases the types at import time - so they
     * must stay erasable syntax only (no `enum`, `namespace`, etc.)
     *
     * @see https://nextjs.org/docs/app/guides/mdx#using-plugins-with-turbopack
     * @see https://nodejs.org/api/typescript.html#type-stripping
     */
    remarkPlugins: [
      "remark-gfm",

      /**
       * add support for accessing frontmatter from md/mdx
       *
       * @see type definitions: apps/website/src/types/mdx.d.ts
       * @see (extremely light) documentation: https://nextjs.org/docs/app/guides/mdx#frontmatter
       */
      "remark-frontmatter",
      "remark-mdx-frontmatter",

      /**
       * rewrites relative links between documents in `docs/**` to their routes,
       * so a link resolves both on GitHub and on the website
       *
       * must be an absolute path: `@next/mdx` resolves plugin strings with
       * `require.resolve` from inside its own loader, so a project-relative
       * path resolves against `node_modules/@next/mdx` and is not found
       */
      path.join(appRoot, "src/lib/mdx/remark-doc-links.mts"),

      /**
       * adds support for github's alert syntax (`> [!NOTE]`, `> [!WARNING]`,
       * etc.), so a blockquote written as a callout renders as the matching
       * `Admonition` variant on the site and as a callout on GitHub
       */
      path.join(appRoot, "src/lib/mdx/remark-blockquote-alerts.mts"),

      /**
       * adapts `packages/vesper/CHANGELOG.md` (rendered at `/changelog`) to
       * the site: links its commits to github and sizes its avatars
       */
      path.join(appRoot, "src/lib/mdx/remark-changelog.mts"),

      /**
       * renders a doc's actions ("view as markdown", and "view source" for
       * components) right below its headline
       */
      path.join(appRoot, "src/lib/mdx/remark-doc-actions.mts"),

      /**
       * keeps text written inside a JSX element from being parsed as markdown
       * flow, so `<Typography>`/`<Accordion>`/`<Admonition>`/etc. render their
       * children as-is instead of wrapping them in a paragraph (which
       * `src/mdx-components.tsx` maps to another component)
       */
      [
        path.join(appRoot, "src/lib/mdx/remark-jsx-text-children.mts"),
        { ignore: [] },
      ],

      /**
       * renders the component a `tsx demo` code block exports right above the
       * code block itself
       *
       * the modules it imports are written before next runs, by
       * `scripts/generate-demos.mts` (see `turbo.jsonc`)
       *
       * runs last so it only ever sees the code blocks the plugins above are
       * done with
       */
      path.join(appRoot, "src/lib/mdx/remark-tsx-demos.mts"),
    ],

    rehypePlugins: [
      /**
       * same idea as `remark-jsx-text-children.mts`, but for blockquotes:
       * markdown turns their content into one paragraph per block, so
       * `<Admonition>` (what `blockquote` maps to in `src/mdx-components.tsx`)
       * would render a `Typography` per paragraph inside the one it already
       * wraps its children in
       *
       * it runs on hast instead of mdast because the paragraphs a blockquote
       * holds are re-padded with `\n` when markdown is turned into html
       *
       * absolute path for the same reason as the plugins above
       */
      path.join(appRoot, "src/lib/mdx/rehype-blockquote-text-children.mts"),

      /** adds ids to heading tags */
      path.join(appRoot, "src/lib/mdx/rehype-heading-ids.mts"),
    ],
  },
});

export default withMDX(nextConfig);
