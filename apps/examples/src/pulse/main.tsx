"use client";

import dynamic from "next/dynamic";

// render in the browser only: the app loads its pattern from `localStorage`
// and the URL as it first renders
const Pulse = dynamic(() => import("./App").then((module) => module.App), {
  ssr: false,
});

export default Pulse;
