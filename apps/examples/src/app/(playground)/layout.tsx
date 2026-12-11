import type { Viewport } from "next";
import type { ReactNode } from "react";

import { ExampleDocument, THEME_COLOR } from "@/shared/document";
import "@/playground/index.css";

export const viewport: Viewport = {
  // the theme script pins both when a theme is chosen
  themeColor: THEME_COLOR,
};

const THEME_SCRIPT = `
// Apply and persist the Vesper theme before first paint. Mirrors what
// Vesper's ThemePersistenceScript does for server-rendered apps, and
// keeps the browser chrome (theme-color) in step with the chosen theme
(function (key) {
  var themes = ["system", "light", "dark"];
  var colors = { light: "#f8fcfb", dark: "#050f0e" };
  var root = document.documentElement;
  function syncThemeColor(theme) {
    var metas = document.querySelectorAll('meta[name="theme-color"]');
    for (var i = 0; i < metas.length; i++) {
      var scheme = /dark/.test(metas[i].media) ? "dark" : "light";
      metas[i].content = colors[theme] || colors[scheme];
    }
  }
  try {
    var saved = localStorage.getItem(key);
    if (themes.indexOf(saved) > -1)
      root.setAttribute("data-vesper-theme", saved);
    syncThemeColor(root.getAttribute("data-vesper-theme"));
    new MutationObserver(function () {
      var theme = root.getAttribute("data-vesper-theme");
      syncThemeColor(theme);
      if (themes.indexOf(theme) > -1) localStorage.setItem(key, theme);
    }).observe(root, {
      attributes: true,
      attributeFilter: ["data-vesper-theme"],
    });
    // react adds its own theme-color metas as the page hydrates, so set those too
    new MutationObserver(function () {
      syncThemeColor(root.getAttribute("data-vesper-theme"));
    }).observe(document.head, { childList: true });
  } catch (error) {}
})("vesper-theme");
`;

export default function PlaygroundLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <ExampleDocument
      title="Playground · Tenstorrent Cloud"
      head={<script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />}
    >
      {children}
    </ExampleDocument>
  );
}
