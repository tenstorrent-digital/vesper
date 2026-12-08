---
"@tenstorrent/vesper": patch
---

Updated `ThemePersistenceScript` so that it works when it's rendered in the browser. React doesn't run scripts that it renders in the browser, so `ThemePersistenceScript` now renders nothing there, and sets up theme persistence before the browser paints instead. Previously, it only set up persistence once a `ThemeSwitcher` (or another component that calls `useTheme`) rendered, and React logged an error about the script.

`ThemePersistenceScript` also sets up persistence when the server rendered script doesn't run (eg. when it's blocked by a Content Security Policy). The rendered `<script>` element no longer has a `data-vesper-theme-storage-key` attribute.
