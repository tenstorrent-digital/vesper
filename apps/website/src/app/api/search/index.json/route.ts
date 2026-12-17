import { getSearchRecords } from "@/lib/search/records";

export const dynamic = "force-static";

/**
 * serves `/api/search/index.json`, every search record (`SearchRecord[]`)
 *
 * built along with the rest of the site - the search dialog fetches it to
 * search the full text of the docs, which it does in the browser
 *
 * @see [`SEARCH_INDEX_PATH`](apps/website/src/lib/search/engine.ts)
 * @see [`/api/search`](apps/website/src/app/api/search/route.ts) - to search
 * the same records on the server
 */
export function GET() {
  return Response.json(getSearchRecords(), {
    headers: { "access-control-allow-origin": "*" },
  });
}
