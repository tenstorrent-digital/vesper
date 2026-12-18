#!/usr/bin/env node
// Static audit of an app built with Vesper. It finds the mistakes screenshots
// can't show, like off-token values or a missing setup step.
//
// usage: node audit.mjs [dir]    (defaults to the current directory)
//
// Exits with 1 when it finds errors, so it can gate a build or a review loop.
// It has no dependencies and runs on Node 18 or later.
// build-with-vesper skill script: run it from your app's folder by its path in
// the skill folder. Don't copy it into apps.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, relative, resolve } from "node:path";

const root = resolve(process.argv[2] ?? ".");
const SKIP = new Set([
  "node_modules",
  "dist",
  "build",
  ".next",
  "out",
  "coverage",
  ".git",
  ".turbo",
]);
const EXTENSIONS = new Set([
  ".tsx",
  ".jsx",
  ".ts",
  ".js",
  ".mjs",
  ".css",
  ".html",
  ".mdx",
]);

function walk(dir, files = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name) || name.startsWith(".")) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, files);
    else if (EXTENSIONS.has(extname(name))) files.push(path);
  }
  return files;
}

const files = walk(root)
  .map((path) => ({
    path,
    rel: relative(root, path),
    ext: extname(path),
    text: readFileSync(path, "utf8"),
  }))
  // copies of this skill's scripts aren't app code
  .filter((file) => !file.text.includes("build-with-vesper skill script"));
const all = files.map((file) => file.text).join("\n");
const findings = [];
const report = (level, rule, file, index, detail) => {
  const line = file ? file.text.slice(0, index).split("\n").length : 0;
  findings.push({
    level,
    rule,
    where: file ? `${file.rel}:${line}` : "(project)",
    detail,
  });
};
const scan = (rule, level, pattern, test, detail) => {
  for (const file of files) {
    if (!test(file)) continue;
    for (const match of file.text.matchAll(pattern)) {
      // skip matches on comment lines
      const lineStart = file.text.lastIndexOf("\n", match.index) + 1;
      if (
        /^\s*(\/\/|\*|\/\*|<!--)/.test(file.text.slice(lineStart, match.index))
      )
        continue;
      report(
        level,
        rule,
        file,
        match.index,
        typeof detail === "function" ? detail(match) : detail,
      );
    }
  }
};
const code = (file) => file.ext !== ".html" && file.ext !== ".mdx";
const markup = (file) => [".tsx", ".jsx", ".mdx"].includes(file.ext);

// ── setup ────────────────────────────────────────────────────────────────────
if (!/vesper\/(styles|tailwind)\.css/.test(all))
  report(
    "error",
    "setup",
    null,
    0,
    "Vesper styles aren't imported (`@tenstorrent/vesper/styles.css`, or `tailwind.css` after `tailwindcss`)",
  );
if (!/Inter[+ _]Tight/.test(all))
  report(
    "error",
    "setup",
    null,
    0,
    "Inter Tight is never loaded; Vesper only ships the font stack (see assets/head.html)",
  );
if (!/IBM[+ _]Plex[+ _]Mono/.test(all))
  report(
    "error",
    "setup",
    null,
    0,
    "IBM Plex Mono is never loaded; buttons, code and mono labels fall back to the system monospace",
  );
if (
  !/--vesper-color-background-(primary|secondary)/.test(all) &&
  !/bg-vesper-background-/.test(all)
)
  report(
    "error",
    "setup",
    null,
    0,
    "nothing sets the page background from a Vesper token: Vesper doesn't style html/body (see assets/base.css)",
  );
if (!/color-scheme/.test(all))
  report(
    "warn",
    "setup",
    null,
    0,
    "`color-scheme` is never set, so native controls and scrollbars stay light in dark mode",
  );
if (
  /ThemeSwitcher|useTheme/.test(all) &&
  !/data-vesper-theme-storage-key|ThemePersistenceScript/.test(all) &&
  !(/localStorage/.test(all) && /data-vesper-theme/.test(all))
)
  report(
    "error",
    "setup",
    null,
    0,
    "ThemeSwitcher is used but the theme is never persisted: add the theme script from assets/head.html (SPA) or <ThemePersistenceScript /> (SSR)",
  );
const serverRendered = [
  "next.config.js",
  "next.config.mjs",
  "next.config.ts",
].some((name) => existsSync(join(root, name)));
if (!serverRendered)
  scan(
    "setup",
    "warn",
    /<ThemePersistenceScript\b/g,
    markup,
    "ThemePersistenceScript only runs when server-rendered; in a client-rendered app use the inline script from assets/head.html in index.html",
  );
scan(
  "fonts",
  "warn",
  /family=Inter\+Tight:(?:ital,)?wght@([^&"']+)/g,
  () => true,
  (m) =>
    /100\.\.900|600|700|800|900/.test(m[1])
      ? `Inter Tight loads weights ${m[1]}; Vesper uses 300;400;500`
      : null,
);
scan(
  "fonts",
  "warn",
  /family=IBM\+Plex\+Mono:(?:ital,)?wght@([^&"']+)/g,
  () => true,
  (m) =>
    /[126789]00|0,1/.test(m[1])
      ? `IBM Plex Mono loads ${m[1]}; Vesper uses 400;500`
      : null,
);

// ── tokens: color ────────────────────────────────────────────────────────────
const palette =
  "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";
scan(
  "color",
  "error",
  new RegExp(
    `(?<![\\w-])(?:[a-z]+:)*(?:bg|text|border|ring|fill|stroke|outline|divide|from|via|to|shadow|accent|caret|decoration|placeholder)-(?:${palette})-(?:50|[1-9]00|950)\\b`,
    "g",
  ),
  markup,
  (m) =>
    `\`${m[0]}\` is Tailwind's palette; use a Vesper semantic class (e.g. \`text-vesper-text-secondary\`, \`bg-vesper-background-secondary\`)`,
);
scan(
  "color",
  "error",
  /(?<![\w-])(?:[a-z]+:)*(?:bg|text|border)-(?:white|black)\b/g,
  markup,
  (m) => `\`${m[0]}\` doesn't follow the theme; use a Vesper semantic class`,
);
scan(
  "color",
  "warn",
  /(?<![&\w])#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b(?![\w-])/g,
  (f) => f.ext === ".css",
  (m) =>
    `raw color \`${m[0]}\`; use a \`--vesper-color-*\` semantic token so both themes work`,
);
// in components, only check hex values in style contexts (arbitrary classes, style objects and SVG paint props)
scan(
  "color",
  "warn",
  /(?:\[|\b(?:fill|stroke|color|stopColor|background(?:Color)?|borderColor|outlineColor)\s*[:=]\s*\{?\s*["'`]?)#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/g,
  (f) => code(f) && f.ext !== ".css",
  (m) =>
    `raw color \`${m[0].slice(m[0].indexOf("#"))}\`; use a \`--vesper-color-*\` semantic token so both themes work`,
);
scan(
  "color",
  "warn",
  /\b(?:rgba?|hsla?|oklch)\(\s*\d/g,
  code,
  (m) =>
    `raw \`${m[0]}…)\` color; use a semantic token (alpha variants: \`--vesper-color-tint-*\`, \`--vesper-color-alpha-*\`)`,
);
scan(
  "color",
  "warn",
  /(?<![\w-])dark:/g,
  markup,
  "Tailwind's `dark:` follows only the OS; use `vesper-dark:` so it follows the Vesper theme",
);

// ── tokens: type ─────────────────────────────────────────────────────────────
scan(
  "type",
  "error",
  /(?<![\w-])(?:[a-z]+:)*font-(?:semibold|bold|extrabold|black)\b/g,
  markup,
  (m) =>
    `\`${m[0]}\`: Vesper's bold is weight 500; use a \`*-bold\` Typography variant`,
);
scan(
  "type",
  "error",
  /font-weight\s*:\s*(?:600|700|800|900|bold)\b|fontWeight\s*:\s*["']?(?:600|700|800|900|bold)/g,
  code,
  "weight above 500: Vesper's bold is 500",
);
scan(
  "type",
  "warn",
  /(?<![\w-])(?:[a-z]+:)*text-(?:xs|sm|base|lg|xl|[2-9]xl)\b/g,
  markup,
  (m) =>
    `\`${m[0]}\` bypasses Vesper's type scale; use a \`Typography\` variant`,
);
scan(
  "type",
  "warn",
  /(?<![\w-])(?:[a-z]+:)*text-\[\d[^\]]*\]/g,
  markup,
  (m) =>
    `\`${m[0]}\`: arbitrary font size; use a \`Typography\` variant (display type may use clamp(), see SKILL.md)`,
);
scan(
  "type",
  "warn",
  /<[A-Za-z][\w.]*\b([^>]*\bvariant=["']label-[a-z-]+["'][^>]*)>([^<{]{48,})</g,
  markup,
  (m) => {
    // JSX indentation isn't text: count only what renders
    const text = m[2].replace(/\s+/g, " ").trim();
    return text.length < 40 ||
      /\b(?:truncate|whitespace-nowrap|text-ellipsis|nowrap)\b/.test(m[1])
      ? null
      : `long text in a \`label-*\` variant ("${text.slice(0, 30)}…"): label-* has 100% line-height and must not wrap; use copy-* (or truncate it)`;
  },
);
scan(
  "type",
  "warn",
  />[^<>{}]*[A-Za-z]\.\.\.(?=[\s<"'`])|["'`][^"'`\n]*[A-Za-z]\.\.\.["'`]/g,
  markup,
  "`...` in UI text; use the ellipsis character `…`",
);

// ── motion and focus ─────────────────────────────────────────────────────────
scan(
  "motion",
  "error",
  /transition\s*:\s*all\b|(?<![\w-])transition-all\b|transition:\s*["']all/g,
  () => true,
  "`transition: all` animates layout and color you didn't mean to; list the properties (transform, opacity, background-color…)",
);
scan(
  "motion",
  "warn",
  /ease-in(?![-\w])|cubic-bezier\(\s*0?\.[4-9]\d*\s*,\s*0\s*,\s*1\s*,\s*1\s*\)/g,
  code,
  "ease-in makes UI feel sluggish; use an ease-out curve (`--ease-out` in assets/base.css)",
);
for (const file of files.filter(code)) {
  // elements you can't tab to (tabIndex -1, e.g. a skip-link target) don't need a ring
  const removes = [
    ...file.text.matchAll(
      /outline\s*:\s*(?:none|0)\b|(?<![\w-])outline-none\b/g,
    ),
  ].filter(
    (match) =>
      !/tab[iI]ndex=(?:\{-1\}|"-1")/.test(
        file.text.slice(Math.max(0, match.index - 200), match.index + 200),
      ),
  );
  if (removes.length && !/focus-visible/.test(file.text))
    report(
      "error",
      "focus",
      file,
      removes[0].index,
      "outline removed with no `:focus-visible` replacement; use `box-shadow: var(--vesper-shadow-focus-ring)`",
    );
}
if (
  /@keyframes|animation\s*:|animate-\[/.test(all) &&
  !/prefers-reduced-motion|motion-reduce|motion-safe/.test(all)
)
  report(
    "warn",
    "motion",
    null,
    0,
    "custom animations exist but nothing handles `prefers-reduced-motion`",
  );

// ── behavior ─────────────────────────────────────────────────────────────────
for (const file of files.filter(markup)) {
  for (const match of file.text.matchAll(/addToast\(/g)) {
    let depth = 0;
    let end = match.index + 8;
    for (; end < file.text.length; end++) {
      if (file.text[end] === "(") depth++;
      if (file.text[end] === ")" && --depth === 0) break;
    }
    const call = file.text.slice(match.index, end);
    if (!/timeout|variant:\s*["']loading/.test(call))
      report(
        "warn",
        "toast",
        file,
        match.index,
        "addToast without `timeout`: Vesper toasts stay until dismissed; give success and info toasts a timeout (e.g. 5000)",
      );
  }
}
scan(
  "surface",
  "warn",
  /<Admonition\b(?![^>]*\bsubtle\b)[^>]*>/g,
  markup,
  "solid Admonition: use `subtle` for in-page notices (solid fills are loud, especially in dark mode)",
);
const rootIsolated =
  /#(?:root|__next|app)\b[^{]*\{[^}]*isolation\s*:\s*isolate/.test(all);
const portalsLifted =
  /\[data-base-ui-portal\]\s*>\s*\*\s*\{[^}]*z-index\s*:\s*(\d+)/.exec(all);
for (const file of files.filter(code)) {
  if (rootIsolated) break;
  // a region with `isolation: isolate` keeps its z-indexes inside, which is the fix
  if (/(?<![\w-])isolate\b|isolation\s*:\s*isolate/.test(file.text)) continue;
  for (const match of file.text.matchAll(
    /z-index\s*:\s*([1-9]\d*)|(?<![\w:-])z-(?:([1-9]\d*)|\[(\d+)\])/g,
  )) {
    // the popup fix itself (`[data-base-ui-portal] > * { z-index }`) is fine
    if (
      /data-base-ui-portal[^{}]*\{[^}]*$/.test(
        file.text.slice(Math.max(0, match.index - 160), match.index),
      )
    )
      continue;
    const value = Number(match[1] ?? match[2] ?? match[3]);
    if (portalsLifted && value < Number(portalsLifted[1])) continue;
    report(
      "info",
      "layering",
      file,
      match.index,
      `\`${match[0]}\`: Vesper's Menu, Select, Combobox and Tooltip popups have no z-index; keep this below the popups (assets/base.css lifts them to 40) or use \`isolation: isolate\``,
    );
  }
}
scan(
  "layering",
  "error",
  /\[data-base-ui-portal\]\s*(?:,[^{]*)?\{[^}]*position\s*:\s*(?:relative|absolute|fixed)/g,
  code,
  "positioning the `[data-base-ui-portal]` wrapper misplaces every popup; lift its children instead: `[data-base-ui-portal] > * { z-index: 40 }`",
);
scan(
  "internals",
  "info",
  /\.vesper-toasts-container\b/g,
  (file) => code(file) || markup(file),
  "offsets Vesper's toast stack through its internal class (fine until Vesper adds an offset prop; re-check after upgrades)",
);
scan(
  "internals",
  "warn",
  /(?<![\w-])\.?vesper-(?!typography\b|typography-|dark\b|dot-pattern|toasts-container\b)[a-z]+(?:-[a-z]+)*(?=[\s\]>:.,{)"'`])/g,
  (file) => code(file) || markup(file),
  (m) =>
    m[0].startsWith(".vesper-") ||
    /\[&/.test(m.input.slice(Math.max(0, m.index - 40), m.index))
      ? `targets Vesper's internal class \`${m[0].replace(/^\./, ".")}\`, which can change between versions; prefer a prop, a wrapper element or a token`
      : null,
);

// ── output ───────────────────────────────────────────────────────────────────
const real = findings.filter((finding) => finding.detail);
const order = { error: 0, warn: 1, info: 2 };
real.sort(
  (a, b) => order[a.level] - order[b.level] || a.rule.localeCompare(b.rule),
);
const icon = { error: "✗", warn: "!", info: "·" };
for (const finding of real)
  console.log(
    `${icon[finding.level]} [${finding.rule}] ${finding.where}  ${finding.detail}`,
  );
const errors = real.filter((finding) => finding.level === "error").length;
const warnings = real.filter((finding) => finding.level === "warn").length;
console.log(
  `\n${errors} error(s), ${warnings} warning(s) in ${files.length} files`,
);
process.exit(errors ? 1 : 0);
