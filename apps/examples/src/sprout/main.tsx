"use client";

import dynamic from "next/dynamic";

// render in the browser only: the router and store read `window` and
// `localStorage` as their modules load
const Sprout = dynamic(() => import("./App").then((module) => module.App), {
  ssr: false,
});

export default Sprout;
