# Vesper examples

Example apps built with Vesper. This app is a [zone](https://nextjs.org/docs/app/guides/multi-zones) of the docs site, which serves it at `/examples`. Each example runs at its own path there (`/examples/sprout`, `/examples/fleet` and so on), and the gallery at `/examples` lists them all.

```sh
# on its own, from this folder
yarn install
yarn dev     # http://localhost:3001/examples
yarn build   # production build in .next

# in the vesper monorepo, from its root
yarn dev:website    # the docs site, with the examples at http://localhost:3000/examples
yarn dev:examples   # just the examples, at http://localhost:3001/examples
```

## Origins

- **Built with the design skill:** agents built these with Vesper and the [`build-with-vesper`](../../packages/vesper/skills/build-with-vesper/SKILL.md) skill, reviewing their own screenshots in rounds.
- **From the design lab:** agents first built these with no design guidance. Rounds of critique reworked them, and the skill's rules came from those rounds.

Their data is mocked in the browser, and some of them keep it in `localStorage`. They're demos, so treat them as examples of design and of how Vesper's components fit together, not as production code.

## How it works

- **Multi-zones:** this is its own Next.js app. The docs site's [`next.config.ts`](../website/next.config.ts) rewrites `/examples`, `/examples/*` and `/examples-static/*` to it. This app serves its own files from `/examples-static` (`assetPrefix` in [`next.config.ts`](./next.config.ts)), so they don't collide with the docs site's.
- **One root layout for each example:** each example has a route group in `src/app/`, like `src/app/(sprout)/`. Its `layout.tsx` is the example's document. It sets the `<head>` (the title, theme colors and theme script) and imports the stylesheet. Separate root layouts keep each example's styles to itself, and moving between examples loads a new page.
- **Rendered in the browser:** each example's `main.tsx` renders it in the browser only, since the examples read `window` and `localStorage` as they load. Its page, `src/app/(<name>)/examples/<name>/[[...path]]/page.tsx`, catches the paths under the example, so the example's own router handles deep links like `/examples/sprout/plants/monty`.
- **Titles and scrolling:** an example renders after the page has loaded, too late for the browser to scroll to the URL's fragment (`/examples/kiln#faq`) or back to where the page was before a reload. [`RestoreScroll`](./src/shared/restore-scroll.tsx) does that instead. [`ExampleDocument`](./src/shared/document.tsx) renders the first `<title>`, and the example changes it as you move around.
- **Paths:** an example that routes by path takes its base from `examplePath()` in [`src/shared/paths.ts`](./src/shared/paths.ts). One that routes by hash doesn't need to change.
- **Styles:** each example's stylesheet scans only its own folder and `src/shared/` for Tailwind classes.
- **Logos:** [`src/shared/app-logo.tsx`](./src/shared/app-logo.tsx) is the logo lockup every example uses, as described in the skill's [components reference](../../packages/vesper/skills/build-with-vesper/references/components.md#app-logo).
- **Previews:** `public/examples/previews/` holds the screenshots in the gallery. Files in `public/` aren't served from the asset prefix, so they live under `/examples`, where the docs site sends requests to this app.
- **Links:** links between the docs site and the examples are plain `<a>` elements, because Next.js's `<Link>` only works inside one zone.

## Add an example

1. Make a folder for it in `src/`, with an `App` component and a stylesheet. Import Tailwind with `source(none)`, and add `@source "./";` and `@source "../shared/";`, as the other examples do.
2. Add a `main.tsx` that renders `App` in the browser only, like [Sprout's](./src/sprout/main.tsx).
3. Add its route group, like [Sprout's](<./src/app/(sprout)/>). Its `layout.tsx` renders `ExampleDocument` from [`src/shared/document.tsx`](./src/shared/document.tsx) with the example's title, and imports the stylesheet. Its page is `examples/<name>/[[...path]]/page.tsx`, and a favicon goes next to that page's folder, as `examples/<name>/icon.svg`.
4. Use `AppLogo` from `src/shared/app-logo.tsx` for its logo, and `examplePath()` for its paths.
5. Add it to `src/home/examples.ts`, and add screenshots to `public/examples/previews/`.

## Deploy

The examples deploy as their own Vercel project, set up like the docs site's, with `apps/examples` as its root directory. On the docs site's project, set `EXAMPLES_URL` to that project's URL, with `https://` and no trailing slash. Without `EXAMPLES_URL`, the docs site still builds, but doesn't serve `/examples`.
