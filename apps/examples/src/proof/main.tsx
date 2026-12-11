"use client";

import dynamic from "next/dynamic";

import { Toasts } from "@tenstorrent/vesper/toast";

// render in the browser only: the hash router and the saved state read
// `window` and `localStorage` as they render
const App = dynamic(() => import("./App").then((module) => module.App), {
  ssr: false,
});

export default function Proof() {
  return (
    <>
      <App />
      <Toasts />
    </>
  );
}
