import type { Viewport } from "next";
import type { ReactNode } from "react";

import { ExampleDocument } from "@/shared/document";
import "@/fleet/index.css";

export const viewport: Viewport = {
  viewportFit: "cover",
  // Vesper's `background-secondary` color in each theme
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eef6f6" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1817" },
  ],
};

// apply and save the theme, and set the theme-color metas from `viewport`
// (rendered before this script) to match it
const THEME_SCRIPT = `
// Persist the Vesper theme (ThemeSwitcher sets data-vesper-theme on <html>)
// and apply the saved one before first paint.
(function () {
  var KEY = "vesper-theme";
  var root = document.documentElement;
  try {
    var saved = localStorage.getItem(KEY);
    if (saved === "light" || saved === "dark" || saved === "system") {
      root.setAttribute("data-vesper-theme", saved);
    }
  } catch (e) {}
  var COLORS = { light: "#eef6f6", dark: "#0b1817" };
  function syncThemeColor(theme) {
    var metas = document.querySelectorAll('meta[name="theme-color"]');
    for (var i = 0; i < metas.length; i++) {
      var media = metas[i].getAttribute("media") || "";
      var own = media.indexOf("dark") >= 0 ? "dark" : "light";
      metas[i].setAttribute(
        "content",
        COLORS[COLORS[theme] ? theme : own],
      );
    }
  }
  syncThemeColor(root.getAttribute("data-vesper-theme"));
  new MutationObserver(function () {
    var theme = root.getAttribute("data-vesper-theme");
    syncThemeColor(theme);
    try {
      if (theme) localStorage.setItem(KEY, theme);
    } catch (e) {}
  }).observe(root, { attributeFilter: ["data-vesper-theme"] });
  // react adds its own theme-color metas as the page hydrates, so set those too
  new MutationObserver(function () {
    syncThemeColor(root.getAttribute("data-vesper-theme"));
  }).observe(document.head, { childList: true });
})();
`;

export default function FleetLayout({ children }: { children: ReactNode }) {
  return (
    <ExampleDocument
      title="Fleet · yyz-01"
      head={<script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />}
    >
      {children}
    </ExampleDocument>
  );
}
