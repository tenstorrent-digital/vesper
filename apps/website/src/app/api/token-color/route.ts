import { BASE_URL } from "@/lib/constants";
import { COLOR_CONTRASTS, COLOR_THEMES } from "@/lib/tokens/color";
import {
  getPreviewPath,
  PREVIEW_SIZE,
  TOKEN_COLOR_API_PATH,
} from "@/lib/tokens/preview";

/** the usage notes are built with the site */
export const dynamic = "force-static";

/** formats a list of values for the usage notes, eg. "`light` or `dark`" */
const formatOptions = (options: readonly string[]) =>
  options.map((option) => `\`${option}\``).join(" or ");

const USAGE = {
  description: `Serves a ${PREVIEW_SIZE}x${PREVIEW_SIZE} PNG of the color a Vesper color token has in a contrast level and theme. The color is drawn over a checkerboard, which shows how translucent the token is, and is the same for every contrast level and theme.`,
  endpoint: `${BASE_URL}${TOKEN_COLOR_API_PATH}/{contrast}/{variant}/{token}.png`,
  parameters: {
    contrast: `the contrast level to preview the token in: ${formatOptions(COLOR_CONTRASTS)}, where \`high\` is the values used with \`@media (prefers-contrast: more)\``,
    variant: `the theme to preview the token in: ${formatOptions(COLOR_THEMES)}`,
    token:
      "the name of the color token, without the `--vesper-color-` prefix, eg. `background-primary`",
  },
  examples: [
    `${BASE_URL}${getPreviewPath("background-primary", { theme: "light", contrast: "standard" })}`,
    `${BASE_URL}${getPreviewPath("alpha-stone-500", { theme: "dark", contrast: "standard" })}`,
    `${BASE_URL}${getPreviewPath("text-error", { theme: "dark", contrast: "high" })}`,
  ],
  related: {
    tokens: `${BASE_URL}/tokens.md`,
  },
};

/**
 * serves `/api/token-color`, which describes the color token previews (for
 * agents)
 *
 * @see [`/api/token-color/[contrast]/[variant]/[token]`](apps/website/src/app/api/token-color/[contrast]/[variant]/[token]/route.ts)
 */
export function GET() {
  return Response.json(USAGE, {
    headers: { "access-control-allow-origin": "*" },
  });
}
