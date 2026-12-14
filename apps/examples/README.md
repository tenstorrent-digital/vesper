# Vesper examples

Example apps built with Vesper. This Next.js app exports them as static files, and the docs site serves each one at its own path (`/examples/sprout`, `/examples/fleet` and so on). The docs site's own `/examples` page lists them all.

```sh
# on its own, from this folder
yarn install
yarn dev     # http://localhost:3001/examples/sprout
yarn build   # static export in out/

# in the vesper monorepo, from its root
yarn dev:website      # the docs site, with the examples at http://localhost:3000/examples
yarn dev:examples     # just the examples, at http://localhost:3001/examples/<name>
yarn build:examples   # export the examples and copy them into apps/website/public
```

Their data is mocked in the browser, and some of them keep it in `localStorage`. They're demos, so treat them as examples of design and of how Vesper's components fit together, not as production code.

## How it works

- **Static export:** `next build` exports each example as one HTML page, in `out/`. Then `build:static` ([`scripts/copy-static.mjs`](./scripts/copy-static.mjs)) copies the pages to `apps/website/public/examples/`, and Next.js's own files to `apps/website/public/examples-static/_next/`. Both folders are gitignored. The docs site's build runs `build:static` first, the way it builds Storybook. The docs deployment then serves the examples itself.
- **Serving them:** the docs site's [`next.config.ts`](../website/next.config.ts) rewrites a path like `/examples/sprout/plants/fig` to the example's page, `/examples/sprout.html`. The example's own router takes it from there. The pages load their scripts from `/examples-static` (`assetPrefix` in [`next.config.ts`](./next.config.ts)), so they don't collide with the docs site's.
- **In development:** the docs site sends `/examples/*` and `/examples-static/*` to this app's dev server on port 3001 instead, so edits show up right away. The dev server redirects `/` and `/examples` to the docs site's `/examples` page.
- **One root layout for each example:** each example has a route group in `src/app/`, like `src/app/(sprout)/`. Its `layout.tsx` is the example's document. It sets the `<head>` (the title, theme colors and theme script) and imports the stylesheet. Separate root layouts keep each example's styles to itself, and moving between examples loads a new page.
- **Rendered in the browser:** each example's `main.tsx` renders it in the browser only, since the examples read `window` and `localStorage` as they load. Its page, `src/app/(<name>)/examples/<name>/[[...path]]/page.tsx`, catches the paths under the example, so the example's own router handles deep links like `/examples/sprout/plants/monty`.
- **Titles and scrolling:** an example renders after the page has loaded, too late for the browser to scroll to the URL's fragment (`/examples/kiln#faq`) or back to where the page was before a reload. [`RestoreScroll`](./src/shared/restore-scroll.tsx) does that instead. [`ExampleDocument`](./src/shared/document.tsx) renders the first `<title>`, and the example changes it as you move around.
- **Paths:** an example that routes by path takes its base from `examplePath()` in [`src/shared/paths.ts`](./src/shared/paths.ts). One that routes by hash doesn't need to change.
- **Styles:** each example's stylesheet scans only its own folder and `src/shared/` for Tailwind classes.
- **Logos:** [`src/shared/app-logo.tsx`](./src/shared/app-logo.tsx) is the logo lockup every example uses, as described in the skill's [components reference](../../packages/vesper/skills/build-with-vesper/references/components.md#app-logo).
- **Links:** links between the docs site and the examples are plain `<a>` elements, because they're separate Next.js apps, and `<Link>` only works inside one.

## Add an example

1. Make a folder for it in `src/`, with an `App` component and a stylesheet. Import Tailwind with `source(none)`, and add `@source "./";` and `@source "../shared/";`, as the other examples do.
2. Add a `main.tsx` that renders `App` in the browser only, like [Sprout's](./src/sprout/main.tsx).
3. Add its route group, like [Sprout's](<./src/app/(sprout)/>). Its `layout.tsx` renders `ExampleDocument` from [`src/shared/document.tsx`](./src/shared/document.tsx) with the example's title, and imports the stylesheet. Its page is `examples/<name>/[[...path]]/page.tsx`, and a favicon goes next to that page's folder, as `examples/<name>/icon.svg`.
4. Use `AppLogo` from `src/shared/app-logo.tsx` for its logo, and `examplePath()` for its paths.
5. Add it to [`apps/website/src/lib/examples.ts`](../website/src/lib/examples.ts), which the docs site's `/examples` page lists. Its screenshots go in [`apps/website/public/images/examples/`](../website/public/images/examples), as 960×600 WebP files named `<name>-light.webp` and `<name>-dark.webp`.

## Deploy

The examples deploy with the docs site, so there's nothing to set up: the docs site's build exports them and serves them from its `public/` folder.
