import { defineConfig } from "oxlint";

import base from "@repo/oxlint-config/base";
import { sharedIgnorePatterns } from "@repo/oxlint-config/ignore-patterns";

/**
 * oxlint configuration for the example apps (Vite + React), with the same
 * react and accessibility rules as the documentation website
 */
export default defineConfig({
  extends: [base],
  plugins: ["react", "jsx-a11y"],
  ignorePatterns: [...sharedIgnorePatterns],
  rules: {
    // allow using JSX without React in scope
    "react/react-in-jsx-scope": "off",
    // lists of fixed demo content are keyed by position
    "react/no-array-index-key": "off",
  },
  settings: {
    react: {
      version: "19.3",
    },
  },
});
