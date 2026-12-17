import { crc32, deflateSync } from "node:zlib";

import { type RGBA, toByte } from "./rgba";

/** every png file starts with these bytes */
const PNG_SIGNATURE = Uint8Array.of(
  0x89,
  0x50,
  0x4e,
  0x47,
  0x0d,
  0x0a,
  0x1a,
  0x0a,
);

/**
 * creates a png chunk: its length, type, data, and a checksum of its type and
 * data
 *
 * @see https://www.w3.org/TR/png-3/#5Chunk-layout
 */
const createChunk = (type: string, data: Uint8Array) => {
  const chunk = Buffer.alloc(12 + data.length);

  chunk.writeUInt32BE(data.length, 0);
  chunk.write(type, 4, "ascii");
  chunk.set(data, 8);
  chunk.writeUInt32BE(
    crc32(chunk.subarray(4, 8 + data.length)),
    8 + data.length,
  );

  return chunk;
};

/**
 * encodes a png, with the color of each pixel given by `getPixel`
 *
 * the png has an alpha channel, so translucent colors stay translucent
 *
 * @param width the width of the image, in pixels
 * @param height the height of the image, in pixels
 * @param getPixel returns the color of the pixel at `x`, `y` (from the top left)
 *
 * @example
 * encodePng(10, 10, () => [5, 15, 14, 255]);
 */
export const encodePng = (
  width: number,
  height: number,
  getPixel: (x: number, y: number) => RGBA,
) => {
  // @see https://www.w3.org/TR/png-3/#11IHDR
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.writeUInt8(8, 8); // bit depth: 8 bits per channel
  header.writeUInt8(6, 9); // color type: truecolor with alpha (rgba)
  header.writeUInt8(0, 10); // compression method: deflate
  header.writeUInt8(0, 11); // filter method: adaptive
  header.writeUInt8(0, 12); // interlace method: none

  // each row starts with its filter type (0: none, which `alloc` fills in),
  // followed by its pixels
  const rowLength = 1 + width * 4;
  const pixels = Buffer.alloc(height * rowLength);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      pixels.set(getPixel(x, y).map(toByte), y * rowLength + 1 + x * 4);
    }
  }

  return Buffer.concat([
    PNG_SIGNATURE,
    createChunk("IHDR", header),
    createChunk("IDAT", deflateSync(pixels)),
    createChunk("IEND", new Uint8Array()),
  ]);
};
