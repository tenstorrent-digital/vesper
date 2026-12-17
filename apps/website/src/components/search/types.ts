import type { SearchHit } from "@/lib/search/types";

/** the hits on one page, listed under the page's title */
export interface HitGroup {
  /** the page's route */
  value: string;
  page: string;
  items: SearchHit[];
}
