import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import { ThemePersistenceScript } from "@tenstorrent/vesper/theme-switcher";

import { ExampleDocument, THEME_COLOR } from "@/shared/document";
import "@/kernel-conf/index.css";

export const metadata: Metadata = {
  description:
    "Two days of talks and workshops on open-source AI compilers, kernels and accelerator hardware. Toronto, September 17–18, 2026.",
};

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: THEME_COLOR,
};

export default function KernelConfLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <ExampleDocument
      title="Kernel Conf 2026 · Toronto, September 17–18"
      head={<ThemePersistenceScript />}
    >
      {children}
    </ExampleDocument>
  );
}
