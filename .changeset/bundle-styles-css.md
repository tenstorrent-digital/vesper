---
"@tenstorrent/vesper": patch
---

Fixed `@tenstorrent/vesper/styles.css` having no effect in Next.js apps that build with webpack (`next dev --webpack` or `next build --webpack`). `styles.css` is now a single bundled stylesheet that wraps Vesper's styles in an `@layer vesper { … }` block, instead of a list of `@import "…" layer(vesper);` statements, which Next.js's webpack build doesn't support.

The package no longer ships the separate token and component stylesheets that `styles.css` used to import. They were never part of the package's exports, so `@tenstorrent/vesper/styles.css` and `@tenstorrent/vesper/tailwind.css` work the same as before.
