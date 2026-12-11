import type { NextConfig } from "next";

import path from "node:path";
import { fileURLToPath } from "node:url";

const appRoot = path.dirname(fileURLToPath(import.meta.url));
const monorepoRoot = path.join(appRoot, "..", "..");

/**
 * the examples are a zone of the docs site: `apps/website` rewrites `/examples`
 * and this zone's asset prefix to this app, so both apps share one domain
 *
 * @see https://nextjs.org/docs/app/guides/multi-zones
 */
const nextConfig: NextConfig = {
  /**
   * serves next's own files (`/_next/*`) under a prefix that's unique to this
   * zone, apart from the docs site's own `/_next` files
   *
   * must match the rewrites in `apps/website/next.config.ts`
   */
  assetPrefix: "/examples-static",

  /**
   * pin the workspace root so turbopack can resolve `packages/vesper` through
   * its symlink in `node_modules` (see `apps/website/next.config.ts`)
   */
  turbopack: {
    root: monorepoRoot,
  },

  experimental: {
    /**
     * `@tenstorrent/vesper` is compiled into `dist` by a separate watcher, so
     * don't let turbopack restore stale CSS and components from its dev cache
     * (see `apps/website/next.config.ts`)
     */
    turbopackFileSystemCacheForDev: false,
  },

  async redirects() {
    return [
      /**
       * everything this zone serves is under `/examples`, so send its root
       * there when it runs on its own (at http://localhost:3001)
       */
      { source: "/", destination: "/examples", permanent: false },
    ];
  },
};

export default nextConfig;
