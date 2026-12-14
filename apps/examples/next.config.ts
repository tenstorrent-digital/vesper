import type { NextConfig } from "next";

/**
 * the examples are a zone of the docs site: `apps/website` rewrites `/examples`
 * and this zone's asset prefix to this app, so both apps share one domain
 *
 * @see https://nextjs.org/docs/app/guides/multi-zones
 */
/**
 * where the docs site lists the examples, at `/examples`: this zone serves
 * only the examples themselves, under `/examples/<name>`
 */
const GALLERY_URL =
  process.env.NODE_ENV === "development"
    ? "http://localhost:3000/examples"
    : "https://vesper.tenstorrent.com/examples";

const nextConfig: NextConfig = {
  /**
   * serves next's own files (`/_next/*`) under a prefix that's unique to this
   * zone, apart from the docs site's own `/_next` files
   *
   * must match the rewrites in `apps/website/next.config.ts`
   */
  assetPrefix: "/examples-static",

  async redirects() {
    return [
      /**
       * this zone has no page at its root or at `/examples`, so send them to
       * the docs site's list of examples when it runs on its own (at
       * http://localhost:3001)
       */
      { source: "/", destination: GALLERY_URL, permanent: false },
      { source: "/examples", destination: GALLERY_URL, permanent: false },
    ];
  },
};

export default nextConfig;
