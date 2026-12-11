"use client";

import dynamic from "next/dynamic";

// render in the browser only: the simulation starts from the browser's clock
// as its module loads, and the router reads `window`
const Fleet = dynamic(
  async () => {
    const [{ App }, { startSimulation }] = await Promise.all([
      import("./App"),
      import("./sim/store"),
    ]);
    // start the live updates before the app renders
    startSimulation();
    return App;
  },
  { ssr: false },
);

export default Fleet;
