import { useEffect } from "react";

import { useTheme } from "@tenstorrent/vesper/theme-switcher";

import { CiSection } from "./components/CiSection";
import { Compatibility } from "./components/Compatibility";
import { Faq } from "./components/Faq";
import { Features } from "./components/Features";
import { FinalCta } from "./components/FinalCta";
import { Footer } from "./components/Footer";
import { Header } from "./components/Header";
import { Hero } from "./components/Hero";
import { HowItWorks } from "./components/HowItWorks";

/** keeps the theme picked with ThemeSwitcher across reloads (see `app/(kiln)/layout.tsx`) */
function usePersistedTheme() {
  const [theme] = useTheme();
  useEffect(() => {
    try {
      localStorage.setItem("kiln-theme", theme);
    } catch {
      // storage can be blocked; the theme still applies for this visit
    }
  }, [theme]);
}

export function App() {
  usePersistedTheme();

  return (
    <>
      <a
        href="#main"
        className="sr-only z-20 rounded-vesper-1 bg-vesper-background-inverse-primary px-vesper-3 py-vesper-2 text-vesper-text-inverse-primary focus:not-sr-only focus:fixed focus:top-vesper-3 focus:left-vesper-3"
      >
        Skip to content
      </a>
      <Header />
      <main id="main">
        <Hero />
        <HowItWorks />
        <Features />
        <CiSection />
        <Compatibility />
        <Faq />
        <FinalCta />
      </main>
      <Footer />
    </>
  );
}
