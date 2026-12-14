import type { NextConfig } from "next";

import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

/**
 * the examples are built as static files that the docs site serves:
 * `build:static` copies them into `apps/website/public`, and the docs site
 * rewrites each example's paths to its page
 *
 * in development, the docs site sends those paths to this app's dev server
 * instead (on port 3001), for fast refresh
 *
 * @see `apps/website/next.config.ts`
 */
const shared: NextConfig = {
  /**
   * serves next's own files (`/_next/*`) under a prefix that's unique to the
   * examples, apart from the docs site's own `/_next` files
   *
   * must match the rewrites in `apps/website/next.config.ts`, and the folder
   * `scripts/copy-static.mjs` copies them to
   */
  assetPrefix: "/examples-static",
};

export default function config(phase: string): NextConfig {
  if (phase !== PHASE_DEVELOPMENT_SERVER) {
    // writes every example as static html to `out/`
    return { ...shared, output: "export" };
  }

  return {
    ...shared,
    async redirects() {
      return [
        /**
         * the dev server has no page at its root or at `/examples`, so send
         * them to the docs site's list of examples
         */
        {
          source: "/",
          destination: "http://localhost:3000/examples",
          permanent: false,
        },
        {
          source: "/examples",
          destination: "http://localhost:3000/examples",
          permanent: false,
        },
      ];
    },
  };
}
