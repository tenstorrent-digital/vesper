import {
  cleanup,
  fireEvent,
  render,
  waitFor,
  within,
} from "@testing-library/react";
import { useLayoutEffect, type ReactNode } from "react";
import { renderToStaticMarkup, renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import {
  getThemePersistenceScript,
  setupThemePersistence,
} from "@/components/theme-switcher/theme-persistence";
import {
  ThemePersistenceScript,
  ThemeSwitcher,
  VESPER_THEMES,
  type VesperTheme,
} from "@/components/theme-switcher/theme-switcher";
import "@/styles/test.css";

/** The `localStorage` key that the theme is saved under by default */
const STORAGE_KEY = "vesper-theme";

/** Accessibility labels for each of the theme switcher's buttons */
const BUTTON_LABELS: Record<VesperTheme, string> = {
  system: "Switch color theme to system preference",
  light: "Switch color theme to light mode",
  dark: "Switch color theme to dark mode",
};

/** Asserts that a theme switcher is displaying `theme` as its active theme */
async function expectActiveTheme(switcher: Element | null, theme: VesperTheme) {
  await waitFor(() =>
    expect(switcher).toHaveClass(`vesper-theme-switcher-${theme}`),
  );
}

/** Pages loaded by `loadPage`, which are removed after each test */
const pages = new Set<HTMLIFrameElement>();

/**
 * Loads a page with server rendered `head` and `body` content into a same-origin iframe, and resolves once it has loaded.
 *
 * Unlike scripts rendered by React in the browser, scripts in the page run while it loads, like they would in a server rendered page. The page shares `localStorage` with the test page, so changes made by the test page fire `storage` events in the page, like changes made in another browser tab would.
 */
async function loadPage(head?: ReactNode, body?: ReactNode) {
  const iframe = document.createElement("iframe");
  iframe.srcdoc = [
    "<!doctype html><html><head>",
    // errors thrown by scripts in the page aren't reported to the test runner, so collect them to check after the test
    '<script>window.errors = []; window.addEventListener("error", (event) => window.errors.push(event.error ?? event.message));</script>',
    renderToStaticMarkup(head),
    "</head><body>",
    renderToStaticMarkup(body),
    "</body></html>",
  ].join("");
  pages.add(iframe);

  const loaded = new Promise((resolve) =>
    iframe.addEventListener("load", resolve, { once: true }),
  );
  document.body.append(iframe);
  await loaded;

  if (!iframe.contentWindow) throw new Error("The page didn't load");
  return iframe.contentWindow;
}

/** Reads the theme set on a page's document */
function getPageTheme(page: Window) {
  return page.document.documentElement.getAttribute("data-vesper-theme");
}

/**
 * Sets the theme on a page's document (or removes it, when `theme` is `null`).
 *
 * Resolves after the change is handled by the mutation observers that were already observing the document (eg. the one that saves the theme), since mutation observers are notified in the order they were created
 */
function setPageTheme(page: Window, theme: string | null) {
  const root = page.document.documentElement;

  return new Promise<void>((resolve) => {
    const observer = new MutationObserver(() => {
      observer.disconnect();
      resolve();
    });
    observer.observe(root, { attributeFilter: ["data-vesper-theme"] });

    if (theme === null) root.removeAttribute("data-vesper-theme");
    else root.setAttribute("data-vesper-theme", theme);
  });
}

/**
 * Resolves after the next `count` `storage` events in a page are handled by the listeners that were already added (eg. the one that applies themes saved in other tabs), since event listeners are called in the order they were added
 */
function nextStorageEvent(page: Window, count = 1) {
  return new Promise<void>((resolve) => {
    let remaining = count;
    const listener = () => {
      if (--remaining > 0) return;
      page.removeEventListener("storage", listener);
      resolve();
    };
    page.addEventListener("storage", listener);
  });
}

/** Spies on the `localStorage` changes a page makes (changes made by the test page aren't included) */
function spyOnPageStorage(page: Window) {
  const { prototype } = (page as Window & typeof globalThis).Storage;
  return {
    setItem: vi.spyOn(prototype, "setItem"),
    removeItem: vi.spyOn(prototype, "removeItem"),
  };
}

/** Records each theme set on a page's document from now on (`null` when the theme is removed) */
function recordPageThemes(page: Window) {
  const themes: (string | null)[] = [];
  const observer = new MutationObserver((records) =>
    records.forEach(() => themes.push(getPageTheme(page))),
  );
  observer.observe(page.document.documentElement, {
    attributeFilter: ["data-vesper-theme"],
  });
  return themes;
}

/** Counts the storage keys returned by `resetPersistence`, so each one is unique */
let resetCount = 0;

/**
 * Lets persistence be set up again in the test page (it's only set up once per page), and returns a new storage key, which earlier setups don't use.
 *
 * Setups from earlier tests stay active, but they only save the theme under their own storage key
 */
function resetPersistence() {
  Reflect.deleteProperty(window, Symbol.for("vesper-theme-persistence-script"));
  return `vesper-theme-test-${++resetCount}`;
}

afterEach(() => {
  const pageErrors = [...pages].flatMap(
    (iframe) => Reflect.get(iframe.contentWindow ?? {}, "errors") ?? [],
  );
  pages.forEach((iframe) => iframe.remove());
  pages.clear();

  cleanup();
  document.documentElement.removeAttribute("data-vesper-theme");
  localStorage.clear();
  sessionStorage.clear();

  expect(pageErrors).toEqual([]);
});

describe("ThemePersistenceScript [server]", () => {
  test("additional prop passthrough", () => {
    const container = document.createElement("div");
    container.innerHTML = renderToString(
      <ThemePersistenceScript nonce="abc123" id="theme-script" />,
    );

    const script = container.querySelector("script");
    expect(script).toHaveAttribute("nonce", "abc123");
    expect(script).toHaveAttribute("id", "theme-script");
  });
});

describe("ThemePersistenceScript [unit]", () => {
  test.each(VESPER_THEMES)(
    "applies the saved %s theme before the page content loads",
    async (theme) => {
      localStorage.setItem(STORAGE_KEY, theme);

      const page = await loadPage(
        <ThemePersistenceScript />,
        // runs as soon as the page content starts loading
        <script
          dangerouslySetInnerHTML={{
            __html: `document.body.dataset.loadingTheme = document.documentElement.getAttribute("data-vesper-theme");`,
          }}
        />,
      );

      expect(page.document.body).toHaveAttribute("data-loading-theme", theme);
      expect(getPageTheme(page)).toBe(theme);
    },
  );

  test("doesn't set the theme when no theme is saved", async () => {
    const page = await loadPage(<ThemePersistenceScript />);
    expect(getPageTheme(page)).toBeNull();
  });

  test("ignores unknown saved themes", async () => {
    localStorage.setItem(STORAGE_KEY, "sepia");

    const page = await loadPage(<ThemePersistenceScript />);
    expect(getPageTheme(page)).toBeNull();
  });

  test.each(VESPER_THEMES)("saves the %s theme", async (theme) => {
    const page = await loadPage(<ThemePersistenceScript />);

    await setPageTheme(page, theme);
    expect(localStorage.getItem(STORAGE_KEY)).toBe(theme);
  });

  test("doesn't save unknown themes", async () => {
    localStorage.setItem(STORAGE_KEY, "dark");
    const page = await loadPage(<ThemePersistenceScript />);

    await setPageTheme(page, "sepia");
    expect(localStorage.getItem(STORAGE_KEY)).toBe("dark");
  });

  test("removing the theme removes the saved theme", async () => {
    localStorage.setItem(STORAGE_KEY, "dark");
    const page = await loadPage(<ThemePersistenceScript />);
    expect(getPageTheme(page)).toBe("dark");

    await setPageTheme(page, null);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  test.each(["my-app-theme", `it's a "theme" \\ key`])(
    "custom storage key: %s",
    async (storageKey) => {
      localStorage.setItem(storageKey, "dark");

      const page = await loadPage(
        <ThemePersistenceScript storageKey={storageKey} />,
      );
      expect(getPageTheme(page)).toBe("dark");

      await setPageTheme(page, "light");
      expect(localStorage.getItem(storageKey)).toBe("light");
      expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    },
  );

  test.each([
    "</script><script>window.injected = true;</script>",
    "</SCRIPT ><script>window.injected = true;</script>",
    // the start of an HTML comment followed by `<script>` stops the next `</script>` from ending the script
    "<!--<script>",
  ])("storage keys can't end the script early: %s", async (storageKey) => {
    localStorage.setItem(storageKey, "dark");

    const page = await loadPage(
      <ThemePersistenceScript storageKey={storageKey} />,
    );
    expect(getPageTheme(page)).toBe("dark");
    expect(Reflect.get(page, "injected")).toBeUndefined();

    await setPageTheme(page, "light");
    expect(localStorage.getItem(storageKey)).toBe("light");

    // the `afterEach` hook checks that the page didn't throw any errors
  });

  test("only the first script on the page sets up persistence", async () => {
    localStorage.setItem("second-key", "dark");

    const page = await loadPage(
      <>
        <ThemePersistenceScript storageKey="first-key" />
        <ThemePersistenceScript storageKey="second-key" />
      </>,
    );
    expect(getPageTheme(page)).toBeNull();

    await setPageTheme(page, "light");
    expect(localStorage.getItem("first-key")).toBe("light");
    expect(localStorage.getItem("second-key")).toBe("dark");
  });

  test("keeps working when storage is unavailable", async () => {
    localStorage.setItem(STORAGE_KEY, "dark");

    const page = await loadPage(
      <>
        {/* make the page's storage throw when it's used, like it does when the browser blocks storage */}
        <script
          dangerouslySetInnerHTML={{
            __html: `Object.defineProperty(window, "localStorage", { get() { throw new DOMException("Access is denied", "SecurityError"); } });`,
          }}
        />
        <ThemePersistenceScript />
      </>,
    );
    expect(getPageTheme(page)).toBeNull();

    await setPageTheme(page, "light");
    expect(getPageTheme(page)).toBe("light");

    const storageEvent = nextStorageEvent(page);
    localStorage.setItem(STORAGE_KEY, "system");
    await storageEvent;
    expect(getPageTheme(page)).toBe("light");

    // the `afterEach` hook checks that the page didn't throw any errors
  });

  /**
   * The test page shares `localStorage` with the pages it loads, so changing it from the test page fires `storage` events in those pages, like changes made in another browser tab would
   */
  describe("changes made in other tabs", () => {
    test.each(VESPER_THEMES)("applies the %s theme", async (theme) => {
      const page = await loadPage(<ThemePersistenceScript />);

      const storageEvent = nextStorageEvent(page);
      localStorage.setItem(STORAGE_KEY, theme);
      await storageEvent;

      expect(getPageTheme(page)).toBe(theme);
    });

    test("removing the saved theme resets the theme", async () => {
      localStorage.setItem(STORAGE_KEY, "dark");
      const page = await loadPage(<ThemePersistenceScript />);

      const storageEvent = nextStorageEvent(page);
      localStorage.removeItem(STORAGE_KEY);
      await storageEvent;

      expect(getPageTheme(page)).toBeNull();
      expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    });

    test("clearing storage resets the theme", async () => {
      localStorage.setItem(STORAGE_KEY, "dark");
      const page = await loadPage(<ThemePersistenceScript />);

      const storageEvent = nextStorageEvent(page);
      localStorage.clear();
      await storageEvent;

      expect(getPageTheme(page)).toBeNull();
      expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    });

    test("ignores other storage keys", async () => {
      localStorage.setItem(STORAGE_KEY, "dark");
      const page = await loadPage(<ThemePersistenceScript />);

      const storageEvent = nextStorageEvent(page);
      localStorage.setItem("another-key", "light");
      await storageEvent;

      expect(getPageTheme(page)).toBe("dark");
    });

    test("ignores unknown themes", async () => {
      localStorage.setItem(STORAGE_KEY, "dark");
      const page = await loadPage(<ThemePersistenceScript />);

      const storageEvent = nextStorageEvent(page);
      localStorage.setItem(STORAGE_KEY, "sepia");
      await storageEvent;

      expect(getPageTheme(page)).toBe("dark");
    });

    test("ignores sessionStorage changes", async () => {
      localStorage.setItem(STORAGE_KEY, "dark");
      const page = await loadPage(<ThemePersistenceScript />);

      const storageEvent = nextStorageEvent(page);
      sessionStorage.setItem(STORAGE_KEY, "light");
      await storageEvent;

      expect(getPageTheme(page)).toBe("dark");
    });

    /**
     * Changes made in quick succession are all saved before the page handles the first `storage` event. By then, the first events are out of date
     */
    describe("queued changes", () => {
      test("applies the newest theme without saving it again", async () => {
        const page = await loadPage(<ThemePersistenceScript />);
        const pageStorage = spyOnPageStorage(page);
        const pageThemes = recordPageThemes(page);

        const storageEvents = nextStorageEvent(page, 2);
        localStorage.setItem(STORAGE_KEY, "light");
        localStorage.setItem(STORAGE_KEY, "dark");
        await storageEvents;

        expect(pageThemes).toEqual(["dark"]);
        expect(localStorage.getItem(STORAGE_KEY)).toBe("dark");
        expect(pageStorage.setItem).not.toHaveBeenCalled();
      });

      test("a queued removal doesn't remove a newer theme", async () => {
        localStorage.setItem(STORAGE_KEY, "dark");
        const page = await loadPage(<ThemePersistenceScript />);
        const pageStorage = spyOnPageStorage(page);
        const pageThemes = recordPageThemes(page);

        const storageEvents = nextStorageEvent(page, 2);
        localStorage.removeItem(STORAGE_KEY);
        localStorage.setItem(STORAGE_KEY, "light");
        await storageEvents;

        expect(pageThemes).toEqual(["light"]);
        expect(localStorage.getItem(STORAGE_KEY)).toBe("light");
        expect(pageStorage.setItem).not.toHaveBeenCalled();
        expect(pageStorage.removeItem).not.toHaveBeenCalled();
      });

      test("tabs don't save each other's themes again", async () => {
        const page = await loadPage(<ThemePersistenceScript />);
        const otherPage = await loadPage(<ThemePersistenceScript />);
        const pageStorage = spyOnPageStorage(page);
        const otherPageStorage = spyOnPageStorage(otherPage);

        // both changes are saved before the other page handles the first one
        const storageEvents = nextStorageEvent(otherPage, 2);
        await setPageTheme(page, "light");
        await setPageTheme(page, "dark");
        await storageEvents;

        // saving the other page's themes again would fire `storage` events back in this page, which could keep echoing between them
        expect(pageStorage.setItem.mock.calls).toEqual([
          [STORAGE_KEY, "light"],
          [STORAGE_KEY, "dark"],
        ]);
        expect(otherPageStorage.setItem).not.toHaveBeenCalled();
        expect(getPageTheme(otherPage)).toBe("dark");
        expect(localStorage.getItem(STORAGE_KEY)).toBe("dark");
      });
    });
  });

  /**
   * React doesn't run scripts that it renders in the browser, so `ThemePersistenceScript` sets up persistence itself instead
   */
  describe("rendered in the browser", () => {
    let storageKey: string;
    let consoleError: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
      storageKey = resetPersistence();
      consoleError = vi.spyOn(console, "error");
    });

    afterEach(() => {
      // eg. React's error about rendering a script that won't run, or hydration errors
      expect(consoleError).not.toHaveBeenCalled();
      consoleError.mockRestore();
    });

    /** Renders a theme switcher, with a `ThemePersistenceScript` that saves the theme under `storageKey` */
    function renderWithScript() {
      const result = render(
        <>
          <ThemePersistenceScript storageKey={storageKey} />
          <ThemeSwitcher data-testid="switcher" />
        </>,
      );
      return { ...result, switcher: result.getByTestId("switcher") };
    }

    test("doesn't render a script", () => {
      const { container } = render(
        <ThemePersistenceScript storageKey={storageKey} />,
      );
      expect(container.querySelector("script")).toBeNull();
    });

    test("applies the saved theme without a ThemeSwitcher", () => {
      localStorage.setItem(storageKey, "dark");

      render(<ThemePersistenceScript storageKey={storageKey} />);
      expect(document.documentElement).toHaveAttribute(
        "data-vesper-theme",
        "dark",
      );
    });

    test("applies the saved theme before the browser paints", () => {
      localStorage.setItem(storageKey, "dark");

      /** Records the document's theme when its layout effects run, which is after `ThemePersistenceScript`'s, and before the browser paints */
      const themes: (string | null)[] = [];
      function RecordThemeBeforePaint() {
        useLayoutEffect(() => {
          themes.push(
            document.documentElement.getAttribute("data-vesper-theme"),
          );
        }, []);
        return null;
      }

      render(
        <>
          <ThemePersistenceScript storageKey={storageKey} />
          <RecordThemeBeforePaint />
        </>,
      );
      expect(themes).toEqual(["dark"]);
    });

    test("ThemeSwitcher applies the saved theme", async () => {
      localStorage.setItem(storageKey, "dark");

      const { switcher } = renderWithScript();
      await expectActiveTheme(switcher, "dark");
    });

    test("ThemeSwitcher saves the theme", async () => {
      const { switcher } = renderWithScript();

      fireEvent.click(
        within(switcher).getByRole("button", { name: BUTTON_LABELS.light }),
      );
      await waitFor(() =>
        expect(localStorage.getItem(storageKey)).toBe("light"),
      );
    });

    test("ThemeSwitcher applies themes saved in other tabs", async () => {
      const { switcher } = renderWithScript();
      const otherTab = await loadPage();

      otherTab.localStorage.setItem(storageKey, "dark");
      await expectActiveTheme(switcher, "dark");

      otherTab.localStorage.removeItem(storageKey);
      await expectActiveTheme(switcher, "system");
    });

    test("ThemeSwitcher doesn't save the theme without a ThemePersistenceScript", async () => {
      const result = render(<ThemeSwitcher />);

      fireEvent.click(result.getByRole("button", { name: BUTTON_LABELS.dark }));
      await expectActiveTheme(result.container.firstElementChild, "dark");

      expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    });

    describe("hydrating server rendered HTML", () => {
      /** Hydrates a server rendered `ThemePersistenceScript`. Like server rendered scripts that are blocked by a Content Security Policy, the server rendered script doesn't run, since it's added with `innerHTML` */
      function hydrateScript() {
        const container = document.createElement("div");
        container.innerHTML = renderToString(
          <ThemePersistenceScript storageKey={storageKey} />,
        );
        document.body.append(container);

        return render(<ThemePersistenceScript storageKey={storageKey} />, {
          container,
          hydrate: true,
        });
      }

      test("keeps the script after hydration finishes", () => {
        const { container } = hydrateScript();

        expect(container.querySelector("script")?.textContent).toBe(
          getThemePersistenceScript(storageKey),
        );
        // the `afterEach` hook checks that there were no hydration errors
      });

      test("sets up persistence when the script didn't run", async () => {
        localStorage.setItem(storageKey, "dark");

        hydrateScript();
        expect(document.documentElement).toHaveAttribute(
          "data-vesper-theme",
          "dark",
        );

        document.documentElement.setAttribute("data-vesper-theme", "light");
        await waitFor(() =>
          expect(localStorage.getItem(storageKey)).toBe("light"),
        );
      });
    });
  });
});

describe("getThemePersistenceScript [unit]", () => {
  test("returns the script that ThemePersistenceScript renders", () => {
    const container = document.createElement("div");
    container.innerHTML = renderToString(
      <ThemePersistenceScript storageKey="my-app-theme" />,
    );

    expect(container.querySelector("script")?.textContent).toBe(
      getThemePersistenceScript("my-app-theme"),
    );
  });

  test("saves the theme under the default storage key", async () => {
    localStorage.setItem(STORAGE_KEY, "dark");

    const page = await loadPage(
      <script
        dangerouslySetInnerHTML={{ __html: getThemePersistenceScript() }}
      />,
    );
    expect(getPageTheme(page)).toBe("dark");

    await setPageTheme(page, "light");
    expect(localStorage.getItem(STORAGE_KEY)).toBe("light");
  });

  test("saves the theme under a custom storage key", async () => {
    localStorage.setItem("my-app-theme", "dark");

    const page = await loadPage(
      <script
        dangerouslySetInnerHTML={{
          __html: getThemePersistenceScript("my-app-theme"),
        }}
      />,
    );
    expect(getPageTheme(page)).toBe("dark");

    await setPageTheme(page, "light");
    expect(localStorage.getItem("my-app-theme")).toBe("light");
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  /**
   * Apps can write the script to a file, and load it with `<script src="...">` (eg. when a Content Security Policy doesn't allow inline scripts)
   */
  describe("loaded from a file", () => {
    /** URLs created by `loadPageWithScriptFile`, which are revoked after each test */
    const scriptUrls = new Set<string>();

    afterEach(() => {
      scriptUrls.forEach((url) => URL.revokeObjectURL(url));
      scriptUrls.clear();
    });

    /** Loads a page that loads `script` from a URL */
    function loadPageWithScriptFile(script: string) {
      const url = URL.createObjectURL(
        new Blob([script], { type: "text/javascript" }),
      );
      scriptUrls.add(url);

      return loadPage(
        <script src={url} />,
        // runs as soon as the page content starts loading
        <script
          dangerouslySetInnerHTML={{
            __html: `document.body.dataset.loadingTheme = document.documentElement.getAttribute("data-vesper-theme");`,
          }}
        />,
      );
    }

    test.each(VESPER_THEMES)(
      "applies the saved %s theme before the page content loads",
      async (theme) => {
        localStorage.setItem(STORAGE_KEY, theme);

        const page = await loadPageWithScriptFile(getThemePersistenceScript());
        expect(page.document.body).toHaveAttribute("data-loading-theme", theme);
        expect(getPageTheme(page)).toBe(theme);
      },
    );

    test("saves the theme under a custom storage key", async () => {
      localStorage.setItem("my-app-theme", "dark");

      const page = await loadPageWithScriptFile(
        getThemePersistenceScript("my-app-theme"),
      );
      expect(getPageTheme(page)).toBe("dark");

      await setPageTheme(page, "light");
      expect(localStorage.getItem("my-app-theme")).toBe("light");
      expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    });
  });
});

/**
 * `setupThemePersistence` runs in the test page, rather than a page loaded by `loadPage`
 */
describe("setupThemePersistence [unit]", () => {
  let storageKey: string;

  beforeEach(() => {
    storageKey = resetPersistence();
  });

  test("applies the saved theme", () => {
    localStorage.setItem(storageKey, "dark");

    setupThemePersistence(storageKey);
    expect(document.documentElement).toHaveAttribute(
      "data-vesper-theme",
      "dark",
    );
  });

  test("saves the theme", async () => {
    setupThemePersistence(storageKey);

    document.documentElement.setAttribute("data-vesper-theme", "light");
    await waitFor(() => expect(localStorage.getItem(storageKey)).toBe("light"));
  });

  test("applies themes saved in other tabs", async () => {
    setupThemePersistence(storageKey);
    const otherTab = await loadPage();

    otherTab.localStorage.setItem(storageKey, "dark");
    await waitFor(() =>
      expect(document.documentElement).toHaveAttribute(
        "data-vesper-theme",
        "dark",
      ),
    );
  });

  test("only sets up persistence once", () => {
    const otherStorageKey = `${storageKey}-other`;
    localStorage.setItem(otherStorageKey, "dark");

    setupThemePersistence(storageKey);
    setupThemePersistence(otherStorageKey);
    expect(document.documentElement).not.toHaveAttribute("data-vesper-theme");
  });
});
