import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { Toasts } from "@tenstorrent/vesper/toast";

import { App } from "./App";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
    <Toasts />
  </StrictMode>,
);
