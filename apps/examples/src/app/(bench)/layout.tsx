import type { Viewport } from "next";
import type { ReactNode } from "react";

import { ThemePersistenceScript } from "@tenstorrent/vesper/theme-switcher";

import { ExampleDocument, THEME_COLOR } from "@/shared/document";
import "@/bench/index.css";

export const viewport: Viewport = {
  themeColor: THEME_COLOR,
};

export default function BenchLayout({ children }: { children: ReactNode }) {
  return (
    <ExampleDocument title="Bench" head={<ThemePersistenceScript />}>
      {children}
    </ExampleDocument>
  );
}
