import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import { ThemePersistenceScript } from "@tenstorrent/vesper/theme-switcher";

import { ExampleDocument, THEME_COLOR } from "@/shared/document";
import "@/kiln/index.css";

export const metadata: Metadata = {
  description:
    "Kiln is an open-source profiler for ML workloads on AI accelerators. Record a trace, see time op by op and kernel by kernel across chips, and get concrete fixes.",
};

export const viewport: Viewport = {
  themeColor: THEME_COLOR,
};

export default function KilnLayout({ children }: { children: ReactNode }) {
  return (
    <ExampleDocument
      title="Kiln: see where your model’s time goes"
      head={<ThemePersistenceScript storageKey="kiln-theme" />}
    >
      {children}
    </ExampleDocument>
  );
}
