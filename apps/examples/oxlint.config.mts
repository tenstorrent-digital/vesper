import { defineConfig } from "oxlint";

import { sharedIgnorePatterns } from "@repo/oxlint-config/ignore-patterns";
import nextConfig from "@repo/oxlint-config/next";

/**
 * oxlint configuration for the example apps, a next.js zone of the docs site,
 * with the same react and accessibility rules as the docs site
 */
export default defineConfig({
  extends: [nextConfig],
  ignorePatterns: [...sharedIgnorePatterns],
  rules: {
    // the examples copy react state with spreads in `map` instead of mutating
    // it, which is what the rule's fix does
    "oxc/no-map-spread": "off",
    // `next/image` requests `/_next/image`, which is the docs site's optimizer
    // and not this zone's, and the examples' images are sized previews and
    // data urls anyway
    "nextjs/no-img-element": "off",
  },
  settings: {
    react: {
      // oxlint's "react" plugin doesn't support "detect" mode, so
      // this needs to match the version of the `react` dependency
      version: "19.3",
    },
  },
});
