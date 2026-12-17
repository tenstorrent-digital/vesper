/**
 * a color's red, green, blue and alpha channels, each from 0 to 255
 *
 * channels aren't rounded (eg. an alpha of `0.1` is `25.5`) until the color is
 * written to an image, since rounding earlier skews colors layered over others
 */
export type RGBA = readonly [
  red: number,
  green: number,
  blue: number,
  alpha: number,
];

export const TRANSPARENT: RGBA = [0, 0, 0, 0];

/** clamps a channel to 0-255 */
export const clampChannel = (value: number) =>
  Math.min(Math.max(value, 0), 255);

/** clamps and rounds a channel to a byte (0-255), eg. to write it to an image */
export const toByte = (value: number) => Math.round(clampChannel(value));

/**
 * paints `top` over `bottom` the way browsers do by default (the
 * "source-over" operator), eg. to layer a translucent color over another one
 *
 * @see https://www.w3.org/TR/compositing-1/#porterduffcompositingoperators_srcover
 *
 * @example
 * compositeOver([0, 0, 0, 127.5], [255, 255, 255, 255]); // [127.5, 127.5, 127.5, 255]
 */
export const compositeOver = (top: RGBA, bottom: RGBA): RGBA => {
  const topAlpha = top[3] / 255;
  // how much of `bottom` shows through `top`
  const bottomAlpha = (bottom[3] / 255) * (1 - topAlpha);
  const alpha = topAlpha + bottomAlpha;

  if (alpha === 0) return TRANSPARENT;

  const channel = (index: 0 | 1 | 2) =>
    clampChannel((top[index] * topAlpha + bottom[index] * bottomAlpha) / alpha);

  return [channel(0), channel(1), channel(2), clampChannel(alpha * 255)];
};
