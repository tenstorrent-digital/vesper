---
"@tenstorrent/vesper": patch
---

Add a `theme-persistence` module, for saving the theme in apps that are only rendered in the browser (eg. with Vite, webpack, or Rsbuild), where React doesn't run the script that `ThemePersistenceScript` renders:

- `getThemePersistenceScript` returns the theme persistence script as a string. Build tools can add it to the `<head>` of an app's HTML, or write it to a file that the HTML loads (eg. when a Content Security Policy doesn't allow inline scripts)
- `setupThemePersistence` sets up theme persistence when you call it, for apps that can't edit their HTML
