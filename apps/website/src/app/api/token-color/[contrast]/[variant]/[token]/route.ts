import {
  COLOR_CONTRASTS,
  COLOR_THEMES,
  getColorTokenNames,
  isColorContrast,
  isColorTheme,
} from "@/lib/tokens/color";
import { renderColorTokenPreview } from "@/lib/tokens/preview";

/** every preview is rendered at build time */
export const dynamic = "force-static";

/** any path that isn't a preview (eg. an unknown token) 404s */
export const dynamicParams = false;

const PNG_EXTENSION = ".png";

const HEADERS = {
  "content-type": "image/png",
  // anyone (or anything) can embed a preview, from anywhere
  "access-control-allow-origin": "*",
};

/** a preview of every color token, in every contrast level and theme */
export function generateStaticParams() {
  const tokens = getColorTokenNames();

  return COLOR_CONTRASTS.flatMap((contrast) =>
    COLOR_THEMES.flatMap((theme) =>
      tokens.map((token) => ({
        contrast,
        variant: theme,
        token: `${token}${PNG_EXTENSION}`,
      })),
    ),
  );
}

/**
 * serves `/api/token-color/[contrast]/[variant]/[token].png`, a 10x10 png
 * preview of a color token in a contrast level (`standard` or `high`) and
 * theme (`light` or `dark`)
 *
 * @example
 * GET /api/token-color/standard/dark/background-primary.png
 * GET /api/token-color/high/dark/text-error.png
 *
 * @see [`renderColorTokenPreview`](apps/website/src/lib/tokens/preview.ts)
 */
export async function GET(
  _: Request,
  context: RouteContext<"/api/token-color/[contrast]/[variant]/[token]">,
) {
  const { contrast, variant, token: file } = await context.params;

  const token = file.endsWith(PNG_EXTENSION)
    ? file.slice(0, -PNG_EXTENSION.length)
    : undefined;

  const png =
    token && isColorContrast(contrast) && isColorTheme(variant)
      ? renderColorTokenPreview(token, { theme: variant, contrast })
      : undefined;

  if (!png) return new Response("Not found", { status: 404 });

  return new Response(new Uint8Array(png), { headers: HEADERS });
}
