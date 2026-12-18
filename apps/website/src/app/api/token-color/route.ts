import type { NextRequest } from "next/server";

import { blend } from "culori";

import { BASE_URL } from "@/lib/constants";
import { encodePng } from "@/lib/image/png";
import {
  COLOR_CONTRASTS,
  COLOR_THEMES,
  type ColorVariant,
  isColorContrast,
  isColorTheme,
  parseColor,
  resolveColorToken,
} from "@/lib/tokens/color";

/** the path this route is served at */
const TOKEN_COLOR_API_PATH = "/api/token-color";

/** the width and height of the preview, in pixels */
const PREVIEW_SIZE = 10;

/** the contrast level used when `contrast` isn't given */
const DEFAULT_CONTRAST = "standard";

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

const HEADERS = {
  // anyone (or anything) can embed a preview, from anywhere
  "access-control-allow-origin": "*",
  // tokens only change when the package does, which takes a new deployment
  // (and every deployment has its own cache)
  "cache-control": "public, max-age=300, s-maxage=86400",
};

/** formats a list of values for the usage notes, eg. "`light` or `dark`" */
const formatOptions = (options: readonly string[]) =>
  options.map((option) => `\`${option}\``).join(" or ");

const USAGE = {
  description: `Serves a ${PREVIEW_SIZE}x${PREVIEW_SIZE} PNG of the color a Vesper color token has in the given theme and contrast level. The color is drawn over a checkerboard, which shows how translucent the token is, and is the same for every theme and contrast level.`,
  endpoint: `${BASE_URL}${TOKEN_COLOR_API_PATH}`,
  parameters: {
    token:
      "the name of the color token, without the `--vesper-color-` prefix, eg. `background-primary` (required)",
    theme: `the theme to preview the token in: ${formatOptions(COLOR_THEMES)} (required)`,
    contrast: `the contrast level to preview the token in: ${formatOptions(COLOR_CONTRASTS)}, where \`high\` is the values used with \`@media (prefers-contrast: more)\` (default: \`${DEFAULT_CONTRAST}\`)`,
  },
  examples: [
    `${BASE_URL}${TOKEN_COLOR_API_PATH}?token=background-primary&theme=light`,
    `${BASE_URL}${TOKEN_COLOR_API_PATH}?token=alpha-stone-500&theme=dark`,
    `${BASE_URL}${TOKEN_COLOR_API_PATH}?token=text-error&theme=dark&contrast=high`,
  ],
  related: {
    tokens: `${BASE_URL}/tokens.md`,
  },
};

const errorResponse = (error: string, status: number) =>
  Response.json({ error, usage: USAGE }, { status, headers: HEADERS });

/** resolves a color token, and parses its color (if it's a supported format) */
const getTokenColor = (token: string, variant: ColorVariant) => {
  const value = resolveColorToken(token, variant);
  return value === undefined ? undefined : parseColor(value);
};

/** whether the checkerboard cell a pixel is in is filled (or empty) */
const isFilledCell = (x: number, y: number) =>
  (Math.floor(x / CHECKERBOARD_CELL_SIZE) +
    Math.floor(y / CHECKERBOARD_CELL_SIZE)) %
    2 ===
  1;

/**
 * serves `/api/token-color`, a 10x10 png preview of a color token in a theme
 * (and contrast level)
 *
 * the color is resolved from the token stylesheet in `@tenstorrent/vesper`, so
 * previews always match the tokens published in the package
 *
 * @example
 * GET /api/token-color?token=background-primary&theme=dark
 * GET /api/token-color?token=text-error&theme=dark&contrast=high
 *
 * @see [`resolveColorToken`](apps/website/src/lib/tokens/color.ts)
 */
export function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const token = searchParams.get("token")?.trim() ?? "";
  const theme = searchParams.get("theme")?.trim() ?? "";
  const contrast = searchParams.get("contrast")?.trim() || DEFAULT_CONTRAST;

  if (!token) {
    return errorResponse("Missing the `token` parameter", 400);
  }

  if (!isColorTheme(theme)) {
    return errorResponse(
      theme ? `Unknown theme \`${theme}\`` : "Missing the `theme` parameter",
      400,
    );
  }

  if (!isColorContrast(contrast)) {
    return errorResponse(`Unknown contrast level \`${contrast}\``, 400);
  }

  const variant = { theme, contrast };

  const value = resolveColorToken(token, variant);
  if (value === undefined) {
    return errorResponse(`Unknown color token \`${token}\``, 404);
  }

  const color = parseColor(value);
  if (!color) {
    return errorResponse(
      `Couldn't preview \`${token}\`, its value (\`${value}\`) isn't a supported color`,
      500,
    );
  }

  // (this only fails if the background's tokens are renamed or rewritten)
  const surfaceColor = getTokenColor(SURFACE_TOKEN, BACKGROUND_VARIANT);
  const checkerboardColor = getTokenColor(
    CHECKERBOARD_TOKEN,
    BACKGROUND_VARIANT,
  );
  if (!surfaceColor || !checkerboardColor) {
    return errorResponse(
      `Couldn't draw the background, \`${SURFACE_TOKEN}\` or \`${CHECKERBOARD_TOKEN}\` isn't a supported color`,
      500,
    );
  }

  // `blend` layers colors from the bottom up, like a browser paints them
  const emptyCellPixel = blend([surfaceColor, color]);
  const filledCellPixel = blend([surfaceColor, checkerboardColor, color]);

  const png = encodePng(PREVIEW_SIZE, PREVIEW_SIZE, (x, y) =>
    isFilledCell(x, y) ? filledCellPixel : emptyCellPixel,
  );

  return new Response(new Uint8Array(png), {
    headers: { ...HEADERS, "content-type": "image/png" },
  });
}
