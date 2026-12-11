"use client";

import dynamic from "next/dynamic";

// render in the browser only: the store reads `localStorage` and listens on
// `window` as its module loads
const Shelf = dynamic(() => import("./App").then((module) => module.App), {
  ssr: false,
});

export default Shelf;
