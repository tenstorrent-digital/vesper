# website

## Development

> [!IMPORTANT]
>
> Do not run these commands from this folder. Run everything from the **monorepo root** instead.

```bash
yarn dev        # docs + storybook + the examples + the @tenstorrent/vesper watcher
```

| Service | URL |
| --- | --- |
| Docs site | [localhost:3000](http://localhost:3000) |
| Storybook | [localhost:5173](http://localhost:5173) |
| Storybook (proxied in dev) | [localhost:3000/storybook](http://localhost:3000/storybook) |
| Examples | [localhost:3000/examples](http://localhost:3000/examples) |
| Examples dev server | [localhost:3001/examples/sprout](http://localhost:3001/examples/sprout) |

### Notes

The docs app imports `@tenstorrent/vesper` from its **built output** (`packages/vesper/dist`), not its source. `yarn dev` therefore builds the package first, then keeps it in sync with the `@tenstorrent/vesper#watch` task, so edits under `packages/vesper/src` show up here automatically.

Storybook runs with `--exact-port`, so a process already sitting on port 5173 fails the task instead of silently relocating and breaking the `/storybook` rewrite in [`src/proxy.ts`](./src/proxy.ts).

### Examples

The examples in [`apps/examples`](../examples) are a separate Next.js app that this site serves at `/examples/<name>`. This site's own [`/examples`](./src/app/examples/page.tsx) page lists them, from [`src/lib/examples.ts`](./src/lib/examples.ts), with the screenshots in [`public/images/examples`](./public/images/examples).

This site's build depends on `examples#build:static`, which exports the examples as static files and copies them into `public/examples` and `public/examples-static` (both gitignored), the way `build:storybook` fills `public/storybook`. The rewrites in [`next.config.ts`](./next.config.ts) then send every path under an example to its page. In dev, they send `/examples/*` to the examples' dev server on [localhost:3001](http://localhost:3001) instead, which `yarn dev:website` starts. See [the examples' README](../examples/README.md#how-it-works) for more.

### Turbopack caching

Turbopack's persistent dev cache is disabled for this app in [`next.config.ts`](./next.config.ts) because `@tenstorrent/vesper` is compiled by a separate watcher and its output changes are outside the Next dev server's lifecycle.

To start fresh, you can clean the cache (along with other caches and generated/dist folders across the monorepo) by running:

```sh
# from the monorepo root

# remove turbo caches, generated, and dist (incuding .next) folders across the repo
yarn clean

# remove node_modules and yarn.lock across the repo
yarn clean-install
```

### Changelog

The changelog at `/changelog` is rendered from [`packages/vesper/CHANGELOG.md`](../../packages/vesper/CHANGELOG.md) as if it were a document in `docs/`, so it's listed in the sidebar, `/llms.txt`, and the sitemap, and its Markdown is served at `/changelog.md`.

Changesets writes that file, so it's never edited by hand. Instead, [`src/lib/mdx/remark-changelog.mts`](./src/lib/mdx/remark-changelog.mts) adapts it for the site when it's rendered: it links each change to its commit on GitHub and sizes the avatars in it.

See also [`src/lib/changelog.mts`](./src/lib/changelog.mts) and `EXTERNAL_DOCS` in [`src/lib/filesystem/docs/index.ts`](./src/lib/filesystem/docs/index.ts).

### Component demos

A `tsx` code block in `docs/**` tagged `demo` is rendered as a live example directly above the code block itself, so an example and the code shown for it can never drift apart:

````mdx
```tsx demo
import { Toggle } from "@tenstorrent/vesper/toggle";

export default function UncontrolledToggle() {
  return (
    <Toggle
      aria-label="Display options"
      defaultValue="grid"
      options={[
        { value: "grid", text: "Grid" },
        { value: "list", text: "List" },
      ]}
    />
  );
}
```
````

A demo is a self-contained module: it imports what it uses and default exports the component to render, which is also what makes it a complete, copyable example on GitHub (where it is only ever a code block).

Each demo is extracted into a real module under `generated/demos/` by the `generate:demos` task, which every task that reads them (`build`, `dev`, `lint`, `check-types`) depends on.

While `yarn dev` is running, editing or adding a demo rewrites its module as the document is recompiled.

See also [`scripts/generate-demos.mts`](./scripts/generate-demos.mts) and [`src/lib/mdx/remark-tsx-demos.mts`](./src/lib/mdx/remark-tsx-demos.mts).

### Search

The search dialog in the nav (opened with <kbd>⌘K</kbd>, <kbd>Ctrl+K</kbd>, or <kbd>/</kbd>) searches the full text of the docs, in the browser. It's built from three parts:

1. **Records.** Every doc is split into one record per section (each `##` and `###` heading, or fewer with `maxTocDepth`), holding the section's title, its page, and its prose as plain text, without code blocks. They're built on the server by [`src/lib/search/records.ts`](./src/lib/search/records.ts), and served at `/api/search/index.json`.
2. **Engine.** [`src/lib/search/engine.ts`](./src/lib/search/engine.ts) indexes records with [MiniSearch](https://lucaong.github.io/minisearch/), and decides how they're ranked. It runs in both the browser and on the server, so the search dialog and `/api/search` return the same results.
3. **Dialog.** [`src/components/search/`](./src/components/search/) is built with Base UI's `Dialog` and `Autocomplete`. The titles of every page and section are sent along with every page, so search works as soon as the dialog opens. The full text is fetched when the browser is idle (or when the user is about to search), and searched as soon as it arrives.

Agents can search the same records with `/api/search?q=` (see [`src/app/api/search/route.ts`](./src/app/api/search/route.ts) and [`docs/agents.md`](../../docs/agents.md)).

Records are plain data, so anything that can be turned into one can be searched alongside the docs: add a `SearchSource` in [`src/lib/search/types.ts`](./src/lib/search/types.ts), and include the new records in the index.
