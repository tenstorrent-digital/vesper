import { PRODUCTION_HOST } from "@/lib/production-url.mts";

/**
 * base URL for the current environment
 *
 * resolves based on the deployment environment:
 * - development: http://localhost:3000
 * - preview: https://{branch-url}
 * - production: https://vesper.tenstorrent.com (see `PRODUCTION_HOST`)
 */
export const BASE_URL: string =
  // development
  process.env.NODE_ENV === "development"
    ? "http://localhost:3000"
    : // preview
      process.env.VERCEL_ENV === "preview"
      ? `https://${process.env.VERCEL_BRANCH_URL || process.env.VERCEL_URL || PRODUCTION_HOST}`
      : // otherwise, use production
        `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL || PRODUCTION_HOST}`;

/**
 * port Storybook runs on in @tenstorrent/vesper in dev
 *
 * must match the port in `@tenstorrent/vesper`'s `dev` script, which runs storybook
 * with `--exact-port` so a port clash fails loudly instead of silently
 * relocating and breaking this rewrite
 *
 * (should figure out how to set this across the monorepo later)
 */
export const STORYBOOK_PORT = 5173;

/**
 * the URL of the Storybook instance from @tenstorrent/vesper
 */
export const STORYBOOK_URL =
  process.env.NODE_ENV === "development"
    ? `http://localhost:${STORYBOOK_PORT}`
    : `${BASE_URL}/storybook`;

/**
 * Short summary of the project. This exists as a constant so the homepage
 * copy in `src/app/page.tsx` stays in sync with what gets served at `/llms.txt`
 */
export const VESPER_SUMMARY =
  "Vesper is Tenstorrent's design system for the web: a React component library built on a shared set of design tokens, with light and dark themes, an icon set, and first-class Tailwind support.";
