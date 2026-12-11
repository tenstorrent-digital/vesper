"use client";

import dynamic from "next/dynamic";

// render in the browser only: the router, clock and store read `window` and
// `localStorage` as their modules load
const Triage = dynamic(() => import("./App").then((module) => module.App), {
  ssr: false,
});

export default Triage;
