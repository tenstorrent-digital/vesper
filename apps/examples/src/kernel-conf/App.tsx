import { useEffect } from "react";

import { Toasts } from "@tenstorrent/vesper/toast";

import { SessionSheet, SpeakerSheet } from "./components/Sheets";
import { Footer, Header } from "./components/Shell";
import { useLocation } from "./lib/router";
import { Cfp } from "./pages/Cfp";
import { Conduct, NotFound } from "./pages/Conduct";
import { Home } from "./pages/Home";
import { Schedule } from "./pages/Schedule";
import { Speakers } from "./pages/Speakers";
import { Tickets } from "./pages/Tickets";
import { Venue } from "./pages/Venue";

const PAGES = {
  "/": {
    component: Home,
    title: "Kernel Conf 2026 · Toronto, September 17–18",
  },
  "/schedule": { component: Schedule, title: "Schedule · Kernel Conf 2026" },
  "/speakers": { component: Speakers, title: "Speakers · Kernel Conf 2026" },
  "/tickets": { component: Tickets, title: "Tickets · Kernel Conf 2026" },
  "/venue": { component: Venue, title: "Venue and travel · Kernel Conf 2026" },
  "/cfp": { component: Cfp, title: "Call for proposals · Kernel Conf 2026" },
  "/conduct": {
    component: Conduct,
    title: "Code of conduct · Kernel Conf 2026",
  },
} as const;

export function App() {
  const { path } = useLocation();
  const page = PAGES[path as keyof typeof PAGES];
  const Page = page?.component ?? NotFound;

  useEffect(() => {
    document.title = page?.title ?? "Page not found · Kernel Conf 2026";
  }, [page]);

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-vesper-2 focus:left-vesper-2 focus:z-50 focus:rounded-vesper-1 focus:bg-vesper-background-primary focus:p-vesper-2"
      >
        Skip to content
      </a>
      <Header />
      <main id="main" className="min-h-[60svh]">
        <Page />
      </main>
      <Footer />
      <SessionSheet />
      <SpeakerSheet />
      <Toasts />
    </>
  );
}
