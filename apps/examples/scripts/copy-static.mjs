// Copies the static export in `out/` (from `next build`) into the docs site,
// which serves it. The examples' pages go to `public/examples/`. Next's own
// files go to `public/examples-static/_next/`, under the `assetPrefix` that
// `next.config.ts` sets.

import { cpSync, existsSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";

const out = new URL("../out/", import.meta.url);
const pub = new URL("../../website/public/", import.meta.url);

if (!existsSync(out)) {
  console.error("No `out/` folder: run `next build` first.");
  process.exit(1);
}

const copies = [
  { from: "examples/", folder: "examples/", to: "examples/" },
  { from: "_next/", folder: "examples-static/", to: "examples-static/_next/" },
];

for (const { from, folder, to } of copies) {
  // start from an empty folder, so files from an earlier build don't linger
  rmSync(new URL(folder, pub), { recursive: true, force: true });
  cpSync(new URL(from, out), new URL(to, pub), { recursive: true });
  console.log(`copied out/${from} to ${fileURLToPath(new URL(to, pub))}`);
}
