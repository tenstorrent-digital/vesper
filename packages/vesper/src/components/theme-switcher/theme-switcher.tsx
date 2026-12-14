"use client";

import {
  useLayoutEffect,
  useState,
  useSyncExternalStore,
  type ComponentProps,
} from "react";

import { ModeDark, ModeLight, ModeSystem } from "@/components/icons/icons";
import { cn } from "@/utils/cn";

import {
  getThemePersistenceScript,
  setupThemePersistence,
} from "./theme-persistence";

export const THEME_SWITCHER_SIZES = ["sm", "lg"] as const;

export const VESPER_THEMES = ["system", "light", "dark"] as const;

export type ThemeSwitcherSize = (typeof THEME_SWITCHER_SIZES)[number];

export type VesperTheme = (typeof VESPER_THEMES)[number];

const THEME_ICONS = {
  system: ModeSystem,
  light: ModeLight,
  dark: ModeDark,
};

const THEME_ATTRIBUTE = "data-vesper-theme";

export interface ThemeSwitcherProps extends Omit<
  ComponentProps<"div">,
  "children"
> {
  /** The size of the theme switcher. @default lg */
  size?: ThemeSwitcherSize;
  /** The theme to display during server rendering and hydration, when the document's theme can't be read yet. @default system */
  serverTheme?: VesperTheme | null;
}

const parseTheme = (theme?: string | null): VesperTheme =>
  VESPER_THEMES.find((t) => t === theme) ?? "system";

const readActiveTheme = (): VesperTheme =>
  parseTheme(document.documentElement.getAttribute(THEME_ATTRIBUTE));

const setTheme = (theme: VesperTheme) => {
  document.documentElement.setAttribute(THEME_ATTRIBUTE, theme);
};

const subscribe = (listener: () => void) => {
  const observer = new MutationObserver(listener);
  observer.observe(document.documentElement, {
    attributeFilter: [THEME_ATTRIBUTE],
  });
  return () => observer.disconnect();
};

/**
 * A hook for reading and setting the active color theme, which is stored in the `data-vesper-theme` attribute on the document root.
 *
 * Every component that calls `useTheme` (including `ThemeSwitcher`) shares the same state, and re-renders when the theme is changed.
 *
 * @param {VesperTheme} [serverTheme] - (optional) The theme to return during server rendering and hydration. @default system
 *
 * @example
 * const [theme, setTheme] = useTheme();
 *
 * @example
 * // render the user's saved theme on the server
 * const [theme, setTheme] = useTheme(savedTheme);
 *
 * @example
 * <Button onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
 *   Toggle dark mode
 * </Button>
 */
export const useTheme = (
  serverTheme?: VesperTheme | null,
): [VesperTheme, (theme: VesperTheme) => void] => {
  const theme = useSyncExternalStore(
    subscribe,
    readActiveTheme,
    () => serverTheme ?? "system",
  );
  return [theme, setTheme] as const;
};

/**
 * A three-way toggle for switching between system, light, and dark color themes by setting the `data-vesper-theme` attribute on the document root.
 *
 * @param {ThemeSwitcherSize} [props.size] - (optional) The size of the theme switcher. @default lg
 *
 * You may also pass any additional props to the underlying `div` element
 *
 * @example
 * <ThemeSwitcher />
 *
 * @example
 * <ThemeSwitcher size="sm" />
 *
 * @example
 * // render the user's saved theme on the server
 * <ThemeSwitcher serverTheme={savedTheme} />
 */
export function ThemeSwitcher(props: ThemeSwitcherProps) {
  const { className, size = "lg", serverTheme, ...rest } = props;
  const [currentTheme, setCurrentTheme] = useTheme(serverTheme);

  return (
    <div
      {...rest}
      className={cn(
        "vesper-theme-switcher",
        `vesper-theme-switcher-${size}`,
        `vesper-theme-switcher-${currentTheme}`,
        className,
      )}
    >
      {VESPER_THEMES.map((theme) => {
        const Icon = THEME_ICONS[theme];
        return (
          <button
            key={theme}
            type="button"
            className="vesper-theme-switcher-button"
            onClick={() => setCurrentTheme(theme)}
            aria-label={`Switch color theme to ${theme} ${theme === "system" ? "preference" : "mode"}`}
            data-vesper-theme-value={theme}
          >
            <Icon />
          </button>
        );
      })}
      <span className="vesper-theme-switcher-indicator" />
    </div>
  );
}

/** A `subscribe` function for `useSyncExternalStore`, for values that never change */
const subscribeToNothing = () => () => {};

/**
 * Returns `true` while rendering on the server or hydrating server rendered HTML, and `false` when rendering in the browser
 */
const useIsServerOrHydrating = () =>
  useSyncExternalStore(
    subscribeToNothing,
    () => false,
    () => true,
  );

export interface ThemePersistenceScriptProps extends Omit<
  ComponentProps<"script">,
  "children" | "dangerouslySetInnerHTML"
> {
  /** The `localStorage` key to save the theme to. @default vesper-theme */
  storageKey?: string;
}

/**
 * An inline script that saves the theme to `localStorage`, and applies the saved theme before the page is first painted. Render it once, in the document's `<head>`.
 *
 * Once it runs, the theme is saved whenever the `data-vesper-theme` attribute on the document changes. Themes saved in other browser tabs are applied too. Clearing `localStorage` in another tab resets the theme to `system`.
 *
 * The script only runs in server rendered HTML, since React doesn't run scripts that it renders in the browser. When `ThemePersistenceScript` is first rendered in the browser, it doesn't render a script, and sets up persistence before the browser paints instead. In apps that are only rendered in the browser, the page can be painted before your app renders. Add the script to their HTML with `getThemePersistenceScript` (from `@tenstorrent/vesper/theme-persistence`) to apply the saved theme before then.
 *
 * @param {string} [props.storageKey] - (optional) The `localStorage` key to save the theme to. @default vesper-theme
 *
 * You may also pass any additional props to the underlying `script` element
 *
 * @example
 * <html lang="en" suppressHydrationWarning>
 *   <head>
 *     <ThemePersistenceScript />
 *   </head>
 *   <body>{children}</body>
 * </html>
 *
 * @example
 * // save the theme under a different `localStorage` key
 * <ThemePersistenceScript storageKey="my-app-theme" />
 *
 * @example
 * // with a Content Security Policy that uses a nonce
 * <ThemePersistenceScript nonce={nonce} />
 */
export function ThemePersistenceScript(props: ThemePersistenceScriptProps) {
  const { storageKey, ...rest } = props;

  const isServerOrHydrating = useIsServerOrHydrating();
  // only the first render's value is kept. This keeps the script in the document after hydration finishes
  const [isServerRendered] = useState(isServerOrHydrating);

  // set up persistence for scripts that didn't run. React doesn't run scripts that it renders in the browser, and browsers don't run server rendered scripts that are blocked (eg. by a Content Security Policy). Persistence is only set up once per page, so this does nothing when the script already ran
  useLayoutEffect(() => {
    setupThemePersistence(storageKey);
  }, [storageKey]);

  // rendering a script in the browser makes React log an error, since it won't run
  if (!isServerRendered) return null;

  return (
    <script
      {...rest}
      dangerouslySetInnerHTML={{
        __html: getThemePersistenceScript(storageKey),
      }}
    />
  );
}
