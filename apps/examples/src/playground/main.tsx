"use client";

import dynamic from "next/dynamic";

// render in the browser only: the app reads its first state from the URL as
// it renders
const Playground = dynamic(() => import("./App").then((module) => module.App), {
  ssr: false,
});

export default Playground;
