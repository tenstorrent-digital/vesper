import type { NextRequest } from "next/server";

import { BASE_URL } from "@/lib/constants";
import {
  createSearchIndex,
  SEARCH_API_PATH,
  SEARCH_INDEX_PATH,
} from "@/lib/search/engine";
import { getSearchRecords } from "@/lib/search/records";
import type { SearchHit, SearchIndex } from "@/lib/search/types";

/** how many results are returned when `limit` isn't given */
const DEFAULT_LIMIT = 10;

/** the most results that can be asked for */
const MAX_LIMIT = 50;

const HEADERS = {
  // anyone (or anything) can search the docs, from anywhere
  "access-control-allow-origin": "*",
  // results only change when the docs do, which takes a new deployment (and
  // every deployment has its own cache)
  "cache-control": "public, max-age=300, s-maxage=86400",
};

const USAGE = {
  description:
    "Searches the full text of the Vesper documentation, and returns the best matching sections first. Fetch a result's `markdown` URL to read its whole page.",
  endpoint: `${BASE_URL}${SEARCH_API_PATH}`,
  parameters: {
    q: "what to search for (required)",
    limit: `how many results to return, from 1 to ${MAX_LIMIT} (default: ${DEFAULT_LIMIT})`,
  },
  examples: [
    `${BASE_URL}${SEARCH_API_PATH}?q=toast+duration`,
    `${BASE_URL}${SEARCH_API_PATH}?q=polymorphic+as+prop&limit=3`,
  ],
  related: {
    index: `${BASE_URL}${SEARCH_INDEX_PATH}`,
    llms: `${BASE_URL}/llms.txt`,
    "llms-full": `${BASE_URL}/llms-full.txt`,
  },
};

let cachedIndex: SearchIndex | undefined;

/**
 * the search index, built from the docs when it's first needed (and rebuilt
 * for every request in development, where docs change all the time)
 */
const getSearchIndex = () => {
  if (process.env.NODE_ENV === "development") {
    return createSearchIndex(getSearchRecords());
  }
  return (cachedIndex ??= createSearchIndex(getSearchRecords()));
};

/** reads `limit`, falling back to the default for anything invalid */
const parseLimit = (value: string | null) => {
  const limit = Number.parseInt(value ?? "", 10);
  if (Number.isNaN(limit)) return DEFAULT_LIMIT;

  return Math.min(Math.max(limit, 1), MAX_LIMIT);
};

const toResult = ({ record, score, excerpt }: SearchHit) => {
  const { href, title, page, group, parents } = record;

  const isPage = !href.includes("#");
  const pathname = href.split("#")[0];

  return {
    title,
    // eg. ["Components", "Toast", "Examples", "Self-dismissing toasts"]
    breadcrumbs: [
      ...(group ? [group] : []),
      page,
      ...(isPage ? [] : [...parents, title]),
    ],
    url: `${BASE_URL}${href}`,
    markdown: `${BASE_URL}${pathname}.md`,
    excerpt,
    score: Math.round(score * 100) / 100,
  };
};

/**
 * serves `/api/search`, which searches the docs (for agents)
 *
 * searches the same records as the search dialog, with the same engine, so
 * they find the same results
 *
 * @example
 * GET /api/search?q=toast+duration&limit=5
 *
 * @see [`createSearchIndex`](apps/website/src/lib/search/engine.ts)
 */
export function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const query = searchParams.get("q")?.trim() ?? "";

  if (!query) {
    return Response.json(
      { error: "Missing the `q` parameter", usage: USAGE },
      { status: 400, headers: HEADERS },
    );
  }

  const limit = parseLimit(searchParams.get("limit"));
  const hits = getSearchIndex().search(query, { limit });

  return Response.json(
    { query, results: hits.map(toResult) },
    { headers: HEADERS },
  );
}
