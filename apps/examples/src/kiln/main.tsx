"use client";

import dynamic from "next/dynamic";

// render in the browser only, where `useTheme` reads the saved theme
const Kiln = dynamic(() => import("./App").then((module) => module.App), {
  ssr: false,
});

export default Kiln;
