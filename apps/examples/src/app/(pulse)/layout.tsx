import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import { ThemePersistenceScript } from "@tenstorrent/vesper/theme-switcher";

import { ExampleDocument, THEME_COLOR } from "@/shared/document";
import "@/pulse/index.css";

export const metadata: Metadata = {
  description: "Pulse is a 16-step drum machine that runs in your browser.",
};

export const viewport: Viewport = {
  themeColor: THEME_COLOR,
};

export default function PulseLayout({ children }: { children: ReactNode }) {
  return (
    // start in dark mode until a theme is saved
    <ExampleDocument
      title="Pulse · drum machine"
      head={<ThemePersistenceScript />}
      data-vesper-theme="dark"
    >
      {children}
    </ExampleDocument>
  );
}
