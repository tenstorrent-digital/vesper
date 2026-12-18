# Vesper Documentation

Documentation source for the Vesper design system. Every file here becomes a page on the documentation website, which lives in [`apps/website`](/apps/website).

## Page Mapping

Documents in `docs/` map directly to pages on the documentation site in `@apps/website`

| `docs/` File               | `@apps/website` URL path |
| -------------------------- | ------------------------ |
| `getting-started.mdx`      | `/getting-started`       |
| `components/accordion.mdx` | `/components/accordion`  |

It should be noted that `docs/README.{md,mdx}` (this file) is excluded from the documentation site

The changelog at `/changelog` isn't in `docs/`: it's rendered from [`packages/vesper/CHANGELOG.md`](/packages/vesper/CHANGELOG.md), which changesets writes when a release is versioned

> [!IMPORTANT]
>
> Page routes inside `apps/website/src/app` (like `/components`) will take precedence over any files in `docs/`

## Frontmatter

> Used for metadata and navigation only

```yaml
---
title: Accordion
description: A collapsible content panel
group: handbook # optional, top-level docs only (see "Sidebar groups" below)
order: 1 # optional, sort order within the doc's group
maxTocDepth: 2 # optional, deepest heading level listed in "On this page"
---
```

## Sidebar groups

Documents are grouped in the sidebar (and in `llms.txt`):

- every folder in `docs/` is a group, titled after the folder's name (`components/` → "Components")
- top-level documents join a group by declaring its name in their frontmatter: `group: handbook`
- top-level documents without a `group` are listed first, under no heading

Groups for top-level documents are declared in [`meta.yml`](./meta.yml). Declaring a group with the same name as a folder sets that folder's `title` and `order` instead:

```yaml
groups:
  - name: handbook # what documents reference in their `group` frontmatter
    title: Handbook # optional, defaults to the name in Title Case
    order: 1 # optional, sort order among groups
  - name: components # a folder in `docs/`
    order: 2
```

Groups and the documents inside them are sorted by `order` first, then alphabetically. A document whose `group` isn't a folder or declared in `meta.yml` fails the build.

## Components

Vesper components can be used **without importing them**. Components are provided to every document by [`mdx-components.tsx`](/apps/website/src/mdx-components.tsx)

```mdx
<Accordion title="Click to expand">This is the accordion content.</Accordion>
```

### Component children

Text written inside a component stays **plain text** - it is never wrapped in a markdown paragraph, so a component renders exactly the children it was given:

```mdx
<Typography variant="copy-lg">
  Plain text, even on its own line. Inline markdown like **bold**, `code`, and
  [links](./components/button.mdx) still works.
</Typography>
```

Blocks that can't be inlined - lists, headings, code blocks, tables, nested components - are left alone. There is no way to opt out from inside a document: a component whose children must keep markdown flow parsing has to be added to the `ignore` list of [`remark-jsx-text-children`](/apps/website/src/lib/mdx/remark-jsx-text-children.mts) in [`next.config.ts`](/apps/website/next.config.ts).

> [!IMPORTANT]
>
> Documents are rendered on the server, so a component that needs **non-serializable props** - event handlers, refs, or state - cannot be used here:
>
> ```mdx
> <!-- won't work since `onSelect` is a function 😞 -->
>
> <Menu items={[{ text: "Edit", onSelect: () => {} }]}>…</Menu>
> ```
>
> Those live in [`apps/website/src/demos`](/apps/website/src/demos) as client components and are exposed to documents by name, eg. `<MenuDemo />`.

## Links

Links resolve to other documents by relative path, so the path resolves on GitHub (it points at the real file) and is rewritten to the document's route when the site is built:

| In `docs/`                                  | On `@apps/website`        |
| ------------------------------------------- | ------------------------- |
| `[Icon Button](./icon-button.mdx)`          | `/components/icon-button` |
| `[Getting Started](../getting-started.mdx)` | `/getting-started`        |

## Images from the docs site

Images that the docs site serves itself, like the color token previews from `/api/token-color`, use absolute URLs to the production site. A root-relative URL (`/api/...`) would load from `github.com` when a document is viewed on GitHub.

When the site is built, these URLs are rewritten to root-relative URLs, so every deployment (including local development) serves its own images:

| In `docs/` | On `@apps/website` |
| --- | --- |
| `<img src="https://vesper.tenstorrent.com/api/token-color/standard/light/stone-0.png" />` | `<img src="/api/token-color/standard/light/stone-0.png" />` |

This only applies to `<img>` elements. Markdown images (`![alt](src)`) keep their URL.

Add `loading="lazy"` to images below the top of a page (like the color token previews), so they load as they're scrolled to. GitHub removes the attribute, so it doesn't change how a document renders there.

## Callouts

A blockquote renders as an [`Admonition`](./components/admonition.mdx). GitHub's alert syntax sets its variant, so a callout renders as a callout in both places:

```md
> [!WARNING]
>
> This can not be undone.
```

| Marker           | Variant   |
| ---------------- | --------- |
| `> [!NOTE]`      | `info`    |
| `> [!TIP]`       | `success` |
| `> [!IMPORTANT]` | `info`    |
| `> [!WARNING]`   | `warning` |
| `> [!CAUTION]`   | `danger`  |

The marker has to be the first line of the blockquote. A blockquote without one renders as a `secondary` admonition.

## Some notes

### Do not use these in documentation

- `import` statements (components are already in scope) - see [MDX components](/apps/website/src/mdx-components.tsx) to add more
- JSX expressions in link destinations (maybe later)
- HTML comments (`<!-- -->`) in both `.md` and `.mdx` files since MDX has trouble with these - use `{/* my comment */}`
- image files (later)
