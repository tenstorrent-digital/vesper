import { blend } from "culori";

import { encodePng } from "@/lib/image/png";
import {
  type ColorVariant,
  parseColor,
  resolveColorToken,
} from "@/lib/tokens/color";

/** the path the color token previews are served under */
export const TOKEN_COLOR_API_PATH = "/api/token-color";

/** the width and height of a preview, in pixels */
export const PREVIEW_SIZE = 10;

/**
 * the path a preview is served at, ie.
 * `/api/token-color/{contrast}/{variant}/{token}.png`, where `variant` is the
 * theme, and `contrast` is the contrast level (`high` is the values used with
 * `@media (prefers-contrast: more)`)
 *
 * @example
 * getPreviewPath("stone-0", { theme: "light", contrast: "standard" }); // "/api/token-color/standard/light/stone-0.png"
 * getPreviewPath("text-error", { theme: "dark", contrast: "high" }); // "/api/token-color/high/dark/text-error.png"
 */
export const getPreviewPath = (
  token: string,
  { theme, contrast }: ColorVariant,
) => `${TOKEN_COLOR_API_PATH}/${contrast}/${theme}/${token}.png`;

/**
 * the preview's background is an opaque checkerboard that reveals how
 * translucent a token is
 *
 * every theme and contrast level gets the same background. this lets previews
 * of one token in different themes sit side by side for comparison (like in
 * the color token tables)
 *
 * to guarantee that, the background uses static tokens (with one value in
 * every theme), which are also resolved for one fixed variant
 *
 * the checkerboard has the same pattern as the one underneath `ColorChip`,
 * and the colors it has in the light theme:
 * - `alpha-black-200` cells (the light theme's `alpha-contrast-200`),
 *   alternating with empty cells (starting with an empty cell in the top left)
 * - it's 5 cells wide: the chip is 20px wide with 4px cells, and the preview
 *   is half that size
 *
 * @see [`ColorChip`](apps/website/src/components/color-chip.tsx)
 */
const SURFACE_TOKEN = "static-white";
const CHECKERBOARD_TOKEN = "alpha-black-200";
const CHECKERBOARD_CELL_SIZE = 2;
const BACKGROUND_VARIANT: ColorVariant = {
  theme: "light",
  contrast: "standard",
};

/**
 * resolves a color token, and parses its color
 *
 * @returns the color, or `undefined` if there's no such token
 * @throws if the token's value isn't a color (eg. a `var()` that can't be
 * resolved), so that it fails the build rather than the preview
 */
const getTokenColor = (token: string, variant: ColorVariant) => {
  const value = resolveColorToken(token, variant);
  if (value === undefined) return undefined;

  const color = parseColor(value);
  if (!color) {
    throw new Error(
      `Couldn't preview the \`${token}\` color token, its value (\`${value}\`) isn't a color`,
    );
  }

  return color;
};

/** whether the checkerboard cell a pixel is in is filled (or empty) */
const isFilledCell = (x: number, y: number) =>
  (Math.floor(x / CHECKERBOARD_CELL_SIZE) +
    Math.floor(y / CHECKERBOARD_CELL_SIZE)) %
    2 ===
  1;

/**
 * renders a 10x10 png preview of the color a color token has in a variant,
 * over the preview's background
 *
 * the color is resolved from the token stylesheet in `@tenstorrent/vesper`, so
 * previews always match the tokens published in the package
 *
 * @param token the token's name without its prefix, eg. `background-primary`
 * @param variant the theme and contrast level to render the token in
 * @returns the png, or `undefined` if there's no such token
 * @throws if the token's color (or the background's) isn't a color
 *
 * @example
 * renderColorTokenPreview("text-error", { theme: "dark", contrast: "high" });
 */
export const renderColorTokenPreview = (
  token: string,
  variant: ColorVariant,
) => {
  const color = getTokenColor(token, variant);
  if (!color) return undefined;

  const surfaceColor = getTokenColor(SURFACE_TOKEN, BACKGROUND_VARIANT);
  const checkerboardColor = getTokenColor(
    CHECKERBOARD_TOKEN,
    BACKGROUND_VARIANT,
  );
  if (!surfaceColor || !checkerboardColor) {
    throw new Error(
      `Couldn't draw the background of the color token previews, \`${SURFACE_TOKEN}\` or \`${CHECKERBOARD_TOKEN}\` doesn't exist`,
    );
  }

  // `blend` layers colors from the bottom up, like a browser paints them
  const emptyCellPixel = blend([surfaceColor, color]);
  const filledCellPixel = blend([surfaceColor, checkerboardColor, color]);

  return encodePng(PREVIEW_SIZE, PREVIEW_SIZE, (x, y) =>
    isFilledCell(x, y) ? filledCellPixel : emptyCellPixel,
  );
};
