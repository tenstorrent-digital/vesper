import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import { ThemePersistenceScript } from "@tenstorrent/vesper/theme-switcher";

import { ExampleDocument } from "@/shared/document";
import "@/proof/index.css";

export const metadata: Metadata = {
  description: "Proof: a sourdough bake planner",
};

export const viewport: Viewport = {
  viewportFit: "cover",
  // match the page's background in each theme
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eef6f6" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1817" },
  ],
};

export default function ProofLayout({ children }: { children: ReactNode }) {
  return (
    <ExampleDocument
      title="Proof"
      head={<ThemePersistenceScript storageKey="proof-theme" />}
    >
      {children}
    </ExampleDocument>
  );
}
