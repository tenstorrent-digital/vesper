import { parse, type Rgb, toGamut } from "culori";
import fs from "node:fs";
import path from "node:path";
import postcss from "postcss";

/** the themes a color token can be resolved for */
export const COLOR_THEMES = ["light", "dark"] as const;

export type ColorTheme = (typeof COLOR_THEMES)[number];

/**
 * the contrast levels a color token can be resolved for, where `high` is the
 * values used with `@media (prefers-contrast: more)`
 */
export const COLOR_CONTRASTS = ["standard", "high"] as const;

export type ColorContrast = (typeof COLOR_CONTRASTS)[number];

/** the theme and contrast level to resolve a color token for */
export interface ColorVariant {
  theme: ColorTheme;
  contrast: ColorContrast;
}

/** every color token is a css variable with this prefix */
const COLOR_TOKEN_PREFIX = "--vesper-color-";

/** the stylesheet that defines every color token, for every theme */
const COLOR_CSS_PATH = path.join(
  process.cwd(), // `apps/website/`
  "..",
  "..",
  "packages",
  "vesper",
  "src",
  "styles",
  "color.css",
);

export const isColorTheme = (value: string): value is ColorTheme =>
  COLOR_THEMES.some((theme) => theme === value);

export const isColorContrast = (value: string): value is ColorContrast =>
  COLOR_CONTRASTS.some((contrast) => contrast === value);

/**
 * the media features the color tokens depend on, and the values they have
 * for a variant
 *
 * the system's color scheme is assumed to match the theme, though it only
 * decides the tokens when no theme is set
 */
const getMediaFeatures = ({
  theme,
  contrast,
}: ColorVariant): Record<string, string> => ({
  "prefers-color-scheme": theme,
  "prefers-contrast": contrast === "high" ? "more" : "no-preference",
});

/** matches a media feature, eg. `(prefers-contrast: more)` */
const MEDIA_FEATURE_PATTERN = /^\(\s*([\w-]+)\s*:\s*([\w-]+)\s*\)$/;

/**
 * whether a `@media` query matches `features`
 *
 * only queries made of media features are supported, eg.
 * `(prefers-color-scheme: dark) and (prefers-contrast: more)`, and any other
 * query (eg. `screen`) never matches
 */
const matchesMedia = (query: string, features: Record<string, string>) =>
  // a list of queries matches when any of them do
  query.split(",").some((part) =>
    // and a query matches when all of its media features do
    part.split(/\s+and\s+/i).every((condition) => {
      const [, feature = "", value] =
        MEDIA_FEATURE_PATTERN.exec(condition.trim()) ?? [];
      return features[feature] !== undefined && features[feature] === value;
    }),
  );

/** strips quotes and whitespace, so selectors compare however they're written */
const normalizeSelector = (selector: string) => selector.replace(/["'\s]/g, "");

/**
 * how specific a rule's selector is, when it applies to `theme`
 *
 * a theme's own rule (eg. `html[data-vesper-theme="dark"]`) ranks above
 * `:root` (it's more specific)
 *
 * @returns the rank of the most specific selector that applies, or `0` if none do
 */
const getSelectorRank = (selectors: string[], theme: ColorTheme) =>
  Math.max(
    0,
    ...selectors.map((selector) => {
      const normalized = normalizeSelector(selector);
      if (normalized === `html[data-vesper-theme=${theme}]`) return 2;
      if (normalized === ":root") return 1;
      return 0;
    }),
  );

/**
 * reads the color token declarations that apply to a variant, keyed by their
 * css variable name
 *
 * declarations are cascaded the way a browser would, with the variant's theme
 * set by the theme switcher (`html[data-vesper-theme]`):
 * - rules inside a `@media` query only apply if it matches the variant
 * - rules inside any other at-rule never apply
 * - a more specific rule overrides a less specific one, and a later rule
 *   overrides an earlier one that's as specific
 */
const readColorDeclarations = (root: postcss.Root, variant: ColorVariant) => {
  const features = getMediaFeatures(variant);
  const cascade = new Map<string, { value: string; rank: number }>();

  const readContainer = (container: postcss.Container) => {
    container.each((node) => {
      if (node.type === "atrule") {
        if (node.name === "media" && matchesMedia(node.params, features)) {
          readContainer(node);
        }
        return;
      }

      if (node.type !== "rule") return;

      const rank = getSelectorRank(node.selectors, variant.theme);
      if (rank === 0) return;

      node.each((child) => {
        if (
          child.type !== "decl" ||
          !child.prop.startsWith(COLOR_TOKEN_PREFIX)
        ) {
          return;
        }

        const current = cascade.get(child.prop);
        if (!current || rank >= current.rank) {
          cascade.set(child.prop, { value: child.value, rank });
        }
      });
    });
  };

  readContainer(root);

  return new Map(
    Array.from(cascade, ([name, { value }]) => [name, value] as const),
  );
};

/** a key for each variant, eg. `dark/high` */
const getVariantKey = ({ theme, contrast }: ColorVariant) =>
  `${theme}/${contrast}`;

const readColorTokens = () => {
  const root = postcss.parse(fs.readFileSync(COLOR_CSS_PATH, "utf-8"), {
    from: COLOR_CSS_PATH,
  });

  return new Map(
    COLOR_THEMES.flatMap((theme) =>
      COLOR_CONTRASTS.map((contrast) => {
        const variant = { theme, contrast };
        return [
          getVariantKey(variant),
          readColorDeclarations(root, variant),
        ] as const;
      }),
    ),
  );
};

let cachedColorTokens: ReturnType<typeof readColorTokens> | undefined;

/**
 * the color token declarations for every variant, read when they're first
 * needed (and reread for every request in development, so changes to the
 * tokens show up right away)
 */
const getColorTokens = () => {
  if (process.env.NODE_ENV === "development") {
    return readColorTokens();
  }
  return (cachedColorTokens ??= readColorTokens());
};

/** matches a value that is nothing but a `var()`, like the value of a semantic token */
const VAR_PATTERN = /^var\(\s*(--[\w-]+)\s*(?:,(.*))?\)$/s;

/**
 * resolves the `var()` a value aliases (and whatever that aliases, and so on)
 *
 * a value that can't be resolved (eg. a missing variable without a fallback,
 * or variables that alias each other) is returned as it is
 */
const resolveValue = (
  value: string,
  declarations: Map<string, string>,
  seen = new Set<string>(),
): string => {
  const match = VAR_PATTERN.exec(value.trim());
  if (!match?.[1]) return value.trim();

  const [, name, fallback] = match;
  const aliased = seen.has(name) ? undefined : declarations.get(name);

  if (aliased !== undefined) {
    return resolveValue(aliased, declarations, new Set(seen).add(name));
  }
  if (fallback !== undefined) {
    return resolveValue(fallback, declarations, seen);
  }

  return value.trim();
};

/**
 * resolves a color token to the css color it has in a variant
 *
 * @param token the token's name without its prefix (see `COLOR_TOKEN_PREFIX`), eg. `background-primary`
 * @param variant the theme and contrast level to resolve the token for
 * @returns the token's color (eg. `#050f0e`), or `undefined` if there's no such token
 *
 * @example
 * resolveColorToken("background-primary", { theme: "dark", contrast: "standard" }); // "#050f0e"
 * resolveColorToken("text-error", { theme: "light", contrast: "high" }); // "#531609"
 */
export const resolveColorToken = (token: string, variant: ColorVariant) => {
  const declarations = getColorTokens().get(getVariantKey(variant));
  const value = declarations?.get(`${COLOR_TOKEN_PREFIX}${token}`);
  if (!declarations || value === undefined) return undefined;

  return resolveValue(value, declarations);
};

/**
 * the names of every color token, without their prefix (see
 * `COLOR_TOKEN_PREFIX`), eg. `background-primary`
 */
export const getColorTokenNames = () => {
  const names = new Set<string>();

  for (const declarations of getColorTokens().values()) {
    for (const name of declarations.keys()) {
      names.add(name.slice(COLOR_TOKEN_PREFIX.length));
    }
  }

  return [...names];
};

/**
 * converts a color to srgb (the color space of the previews), and maps colors
 * outside of it (eg. a wide gamut `oklch()` color) into it, with the gamut
 * mapping from css color 4 (which reduces a color's chroma in oklch until it
 * fits)
 *
 * (`oklch` is also the default, but `@types/culori` requires it)
 */
const toSrgb = toGamut("rgb", "oklch");

/**
 * parses a css color, and converts it to srgb
 *
 * accepts the formats from css color 4, eg. hex colors, named colors,
 * `transparent`, `rgb()`, `hsl()`, `oklch()` and `color()`
 *
 * @returns the color in srgb (with channels from 0 to 1), or `undefined` if
 * the value isn't a color
 *
 * @example
 * parseColor("rgba(7, 22, 20, 0.2)"); // { mode: "rgb", r: 0.027…, g: 0.086…, b: 0.078…, alpha: 0.2 }
 */
export const parseColor = (value: string): Rgb | undefined => {
  const color = parse(value);
  return color ? toSrgb(color) : undefined;
};
