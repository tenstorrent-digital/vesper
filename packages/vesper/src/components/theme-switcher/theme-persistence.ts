/** The `localStorage` key that the theme is saved under when no other key is given */
const DEFAULT_STORAGE_KEY = "vesper-theme";

/**
 * Converts `value` to a JavaScript string that can be placed inside an inline `<script>` element.
 *
 * `JSON.stringify` escapes quotes and backslashes, but not `<`. Inside a `<script>` element, `</script>` ends the script early, and the start of an HTML comment followed by `<script>` stops the next `</script>` from ending it. Escaping `<` as `\u003c` keeps the string's value the same, and prevents both.
 */
const toInlineScriptString = (value: string) =>
  JSON.stringify(value).replaceAll("<", "\\u003c");

/**
 * Sets up saving the theme under `storageKey` by doing the following:
 * 1. Applies the theme saved in `localStorage` under `storageKey` (if any) to the document
 * 2. Sets up a `MutationObserver` that listens for theme changes and writes them to `localStorage` under `storageKey`
 * 3. Sets up event listeners that respond to theme changes in other tabs
 *
 * Runs as an inline script, so it's converted to a string and can't reference anything outside of itself
 */
function persistTheme(storageKey: string) {
  const root = document.documentElement;
  const attribute = "data-vesper-theme";

  const setup = Symbol.for("vesper-theme-persistence-script");
  if (Reflect.has(window, setup)) return;

  // the script is converted to a string, so it can't use anything from an outer scope
  // oxlint-disable-next-line unicorn/consistent-function-scoping
  const isTheme = (value: string | null): value is string =>
    value === "system" || value === "light" || value === "dark";

  try {
    const saved = localStorage.getItem(storageKey);
    if (isTheme(saved)) root.setAttribute(attribute, saved);
  } catch {
    // storage can be unavailable (eg. blocked by the browser)
    // leave the document's theme untouched here
  }

  const observer = new MutationObserver(() => {
    const theme = root.getAttribute(attribute);
    try {
      // removing the attribute removes the saved theme
      if (theme === null) {
        localStorage.removeItem(storageKey);
        return;
      }
      // don't save unknown or unchanged themes
      if (!isTheme(theme) || localStorage.getItem(storageKey) === theme) {
        return;
      }
      localStorage.setItem(storageKey, theme);
    } catch {
      // the theme still applies when storage is unavailable
    }
  });
  observer.observe(root, { attributeFilter: [attribute] });

  /**
   * Applies the theme that's currently saved. Another tab can save several themes before this tab handles the first `storage` event, and that event's `newValue` is out of date by then. Saving an outdated theme over the newer one would trigger `storage` events in the other tabs, and the tabs could keep saving each other's themes indefinitely.
   *
   * A removed theme (or cleared storage, where `key` is `null`) removes the attribute, which falls back to the system theme.
   */
  const handleStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== storageKey) return;

    let saved: string | null;
    try {
      // `sessionStorage` changes in other frames on the page fire `storage` events too
      if (event.storageArea !== localStorage) return;
      saved = localStorage.getItem(storageKey);
    } catch {
      return;
    }

    if (saved === null) {
      root.removeAttribute(attribute);
    } else if (isTheme(saved) && saved !== root.getAttribute(attribute)) {
      root.setAttribute(attribute, saved);
    } else {
      return;
    }

    // the theme was already saved by another tab, so don't save it again
    observer.takeRecords();
  };
  window.addEventListener("storage", handleStorage);

  Reflect.set(window, setup, true);
}

/**
 * Returns the contents of an inline script that saves the theme to `localStorage`, and applies the saved theme before the page is first painted. Place it in a `<script>` element in the document's `<head>`, before any stylesheets or other scripts.
 *
 * Use it to add the script to HTML that React doesn't render, like the `index.html` file of an app that's only rendered in the browser (eg. with Vite or webpack). You can also write it to a file, and load it with `<script src="...">` (eg. when a Content Security Policy doesn't allow inline scripts). In React apps rendered on the server, use `ThemePersistenceScript` instead.
 *
 * @param {string} [storageKey] - (optional) The `localStorage` key to save the theme to. @default vesper-theme
 *
 * @example
 * // vite.config.ts
 * export default defineConfig({
 *   plugins: [
 *     react(),
 *     {
 *       name: "vesper-theme-persistence",
 *       transformIndexHtml: () => [
 *         {
 *           tag: "script",
 *           children: getThemePersistenceScript(),
 *           injectTo: "head-prepend",
 *         },
 *       ],
 *     },
 *   ],
 * });
 *
 * @example
 * // save the theme under a different `localStorage` key
 * const script = getThemePersistenceScript("my-app-theme");
 *
 * @example
 * // write the script to a file that your HTML loads (in a folder that exists)
 * fs.writeFileSync(
 *   "public/theme-persistence-script.js",
 *   getThemePersistenceScript(),
 * );
 */
export function getThemePersistenceScript(storageKey = DEFAULT_STORAGE_KEY) {
  return `(${persistTheme.toString()})(${toInlineScriptString(storageKey)})`;
}

/**
 * Saves the theme to `localStorage`, and applies the saved theme. Call it before rendering your app.
 *
 * Use it when you can't add a script to the document's `<head>` (eg. when another app renders the page). The browser can paint the page before your JavaScript loads, so prefer `getThemePersistenceScript` when you can.
 *
 * Persistence is only set up once per page, so calling it again (or after a theme persistence script has run) does nothing. It also does nothing outside the browser.
 *
 * @param {string} [storageKey] - (optional) The `localStorage` key to save the theme to. @default vesper-theme
 *
 * @example
 * // in your app's entry file, before rendering your app
 * setupThemePersistence();
 *
 * @example
 * // save the theme under a different `localStorage` key
 * setupThemePersistence("my-app-theme");
 */
export function setupThemePersistence(storageKey = DEFAULT_STORAGE_KEY) {
  if (typeof document === "undefined") return;
  persistTheme(storageKey);
}
