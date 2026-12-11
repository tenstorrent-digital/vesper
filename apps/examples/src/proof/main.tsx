import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "./index.css";

import { Toasts } from "@tenstorrent/vesper/toast";

import { App } from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
    <Toasts />
  </StrictMode>,
);
