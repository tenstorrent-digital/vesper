import type { Viewport } from "next";
import type { ComponentProps, ReactNode } from "react";

import { RestoreScroll } from "./restore-scroll";

/** Vesper's fonts from Google Fonts, in the weights the examples use */
const FONTS_URL =
  "https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=Inter+Tight:wght@300;400;500&display=swap";

/**
 * The browser's theme color for most examples, Vesper's `background-primary`
 * color in each theme. Use it as `themeColor` in an example's `viewport`.
 */
export const THEME_COLOR = [
  { media: "(prefers-color-scheme: light)", color: "#f8fcfb" },
  { media: "(prefers-color-scheme: dark)", color: "#050f0e" },
] satisfies Viewport["themeColor"];

/**
 * The document an example renders in, returned by its root layout: its title,
 * Vesper's fonts, the example's own `<head>` content, and the `#root` element
 * the example renders into.
 *
 * @param {string} props.title - The page's title until the example sets its own
 * @param {ReactNode} props.children - The example's page
 * @param {ReactNode} [props.head] - (optional) More `<head>` content, like the example's theme script
 *
 * Other props, like a `data-vesper-theme` to start in, go to the `<html>` element.
 *
 * @example
 * <ExampleDocument title="Sprout" head={<ThemePersistenceScript />}>
 *   {children}
 * </ExampleDocument>
 *
 * @example
 * // start in dark mode until a saved theme is applied
 * <ExampleDocument
 *   title="Pulse"
 *   head={<ThemePersistenceScript />}
 *   data-vesper-theme="dark"
 * >
 *   {children}
 * </ExampleDocument>
 */
export function ExampleDocument({
  title,
  children,
  head,
  ...props
}: {
  title: string;
  children: ReactNode;
  head?: ReactNode;
} & Omit<ComponentProps<"html">, "children">) {
  return (
    // the theme script sets `data-vesper-theme` before react hydrates
    <html lang="en" suppressHydrationWarning {...props}>
      {/* the app router's root layouts render `<head>`, through this component */}
      {/* oxlint-disable-next-line nextjs/no-head-element */}
      <head>
        {/*
          not `metadata.title`: next hydrates that after the example has
          rendered, which resets the title the example sets for itself
        */}
        <title>{title}</title>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link rel="stylesheet" href={FONTS_URL} />
        {head}
      </head>
      <body>
        <div id="root">{children}</div>
        <RestoreScroll />
      </body>
    </html>
  );
}
