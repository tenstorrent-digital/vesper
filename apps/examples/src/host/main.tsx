"use client";

import dynamic from "next/dynamic";

import { Toasts } from "@tenstorrent/vesper/toast";

// render in the browser only: the router and store read `window` and
// `localStorage` as their modules load
const App = dynamic(() => import("./App").then((module) => module.App), {
  ssr: false,
});

export default function Host() {
  return (
    <>
      <App />
      <Toasts />
    </>
  );
}
