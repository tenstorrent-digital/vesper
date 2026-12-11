"use client";

import dynamic from "next/dynamic";

// render in the browser only: the router and pages read the URL from `window`,
// and the pins from `localStorage`
const Bench = dynamic(() => import("./App").then((module) => module.App), {
  ssr: false,
});

export default Bench;
