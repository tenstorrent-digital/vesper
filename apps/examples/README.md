# Vesper examples

Example apps built with Vesper, each one running at its own path in this app (`/sprout`, `/fleet` and so on). The home page at `/` lists them all.

```sh
yarn dev:examples   # http://localhost:3001
yarn build:examples # static build in apps/examples/dist
```

## Origins

- **Built with the design skill:** agents built these with Vesper and the [`vesper-design`](../../packages/vesper/skills/vesper-design/SKILL.md) skill, reviewing their own screenshots in rounds.
- **From the design lab:** agents first built these with no design guidance. Rounds of critique reworked them, and the skill's rules came from those rounds.

Their data is mocked in the browser, and some of them keep it in `localStorage`. They're demos, so treat them as examples of design and of how Vesper's components fit together, not as production code.

## How it works

- `src/` is the Vite root. Every folder in it with its own `index.html` is an example, and `vite.config.ts` finds them on its own.
- Each example keeps its own entry page, stylesheet and theme. Its stylesheet scans only its own folder and `src/shared/` for Tailwind classes.
- Deep links inside an example (`/sprout/plants/monty`) get that example's `index.html`, so its router can handle them. An app that routes by path adds its prefix in its router, and one that routes by hash doesn't need to change.
- `src/shared/app-logo.tsx` is the logo lockup every example uses, as described in the skill's [components reference](../../packages/vesper/skills/vesper-design/references/components.md#app-logo).
- `public/previews/` holds the screenshots on the home page.

## Add an example

1. Make a folder in `src/` with an `index.html` that loads its own `main.tsx`, using absolute paths (`/<folder>/main.tsx`).
2. Import Tailwind with `source(none)`, and add `@source "./";` and `@source "../shared/";`, as the other examples do.
3. Use `AppLogo` from `src/shared/app-logo.tsx` for its logo.
4. Add it to `src/home/examples.ts`, and add a screenshot to `public/previews/`.
