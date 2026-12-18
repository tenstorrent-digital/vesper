/**
 * the production docs site
 *
 * documents point at it with absolute urls wherever a relative url only works
 * on the site itself (eg. images it serves, which github would otherwise load
 * from github.com)
 *
 * this is loaded by node's type stripping (from the remark plugins), so it
 * must stay erasable syntax only
 *
 * @see [`remark-site-images`](apps/website/src/lib/mdx/remark-site-images.mts)
 */

/** the host of the production docs site */
export const PRODUCTION_HOST = "vesper.tenstorrent.com";

/** the url of the production docs site, without a trailing slash */
export const PRODUCTION_URL = `https://${PRODUCTION_HOST}`;
