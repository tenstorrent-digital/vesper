"use client";

import dynamic from "next/dynamic";

// render in the browser only: the router, clock and saved sessions read
// `window` and `localStorage`
const KernelConf = dynamic(() => import("./App").then((module) => module.App), {
  ssr: false,
});

export default KernelConf;
