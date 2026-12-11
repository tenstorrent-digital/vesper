import type { Viewport } from "next";
import type { ReactNode } from "react";

import { ThemePersistenceScript } from "@tenstorrent/vesper/theme-switcher";

import { ExampleDocument, THEME_COLOR } from "@/shared/document";
import "@/host/index.css";

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: THEME_COLOR,
};

export default function HostLayout({ children }: { children: ReactNode }) {
  return (
    <ExampleDocument title="Host" head={<ThemePersistenceScript />}>
      {children}
    </ExampleDocument>
  );
}
