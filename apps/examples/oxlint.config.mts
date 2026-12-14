import { defineConfig } from "oxlint";

/**
 * oxlint configuration for the example apps, with the same rules as the docs
 * site: oxlint's correctness, suspicious and perf rules (type-aware), and the
 * react, accessibility and next.js plugins
 */
export default defineConfig({
  /**
   * rulesets (plugins)
   * @see https://oxc.rs/docs/guide/usage/linter/plugins.html#supported-plugins
   */
  plugins: [
    "eslint",
    "typescript",
    "unicorn",
    "oxc",
    "react",
    "jsx-a11y",
    "nextjs",
  ],
  /**
   * groups of related rules, from every plugin above
   * @see https://oxc.rs/docs/guide/usage/linter/config.html#enable-groups-of-rules-with-categories
   */
  categories: {
    correctness: "error",
    suspicious: "warn",
    perf: "error",
  },

  options: {
    // enable type-aware (typescript/*) rules
    // see: https://oxc.rs/docs/guide/usage/linter/type-aware.html
    typeAware: true,
    reportUnusedDisableDirectives: "error",
  },
  env: {
    builtin: true,
    browser: true,
    node: true,
  },
  globals: {
    React: "readonly",
    JSX: "readonly",
  },
  ignorePatterns: [
    "**/node_modules/**",
    "**/.next/**",
    "**/*.config.js",
    "**/*.config.mjs",
    "**/next-env.d.ts",
  ],

  rules: {
    // allow shadowing
    "no-shadow": "off",
    "no-unused-vars": [
      "warn",
      {
        // allow args/vars starting with `_` to be unused
        argsIgnorePattern: "^_",
        varsIgnorePattern: "^_",
      },
    ],
    // allow using JSX without React in scope
    "react/react-in-jsx-scope": "off",
    "no-underscore-dangle": "off",
    // lists of fixed demo content are keyed by position
    "react/no-array-index-key": "off",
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
