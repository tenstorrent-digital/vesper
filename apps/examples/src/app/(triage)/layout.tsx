import type { Viewport } from "next";
import type { ReactNode } from "react";

import { ThemePersistenceScript } from "@tenstorrent/vesper/theme-switcher";

import { ExampleDocument, THEME_COLOR } from "@/shared/document";
import "@/triage/styles.css";

export const viewport: Viewport = {
  themeColor: THEME_COLOR,
};

export default function TriageLayout({ children }: { children: ReactNode }) {
  return (
    <ExampleDocument title="Triage" head={<ThemePersistenceScript />}>
      {children}
    </ExampleDocument>
  );
}
