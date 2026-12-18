import type { Viewport } from "next";
import type { ReactNode } from "react";

import { ThemePersistenceScript } from "@tenstorrent/vesper/theme-switcher";

import { ExampleDocument, THEME_COLOR } from "@/shared/document";
import "@/sprout/index.css";

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: THEME_COLOR,
};

export default function SproutLayout({ children }: { children: ReactNode }) {
  return (
    <ExampleDocument title="Sprout" head={<ThemePersistenceScript />}>
      {children}
    </ExampleDocument>
  );
}
