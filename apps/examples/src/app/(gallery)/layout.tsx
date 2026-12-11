import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import { ThemePersistenceScript } from "@tenstorrent/vesper/theme-switcher";

import { ExampleDocument, THEME_COLOR } from "@/shared/document";
import "@/home/index.css";

export const metadata: Metadata = {
  description:
    "Example apps built with Vesper, Tenstorrent's design system, each one running at its own path.",
};

export const viewport: Viewport = {
  themeColor: THEME_COLOR,
};

export default function GalleryLayout({ children }: { children: ReactNode }) {
  return (
    <ExampleDocument title="Vesper examples" head={<ThemePersistenceScript />}>
      {children}
    </ExampleDocument>
  );
}
