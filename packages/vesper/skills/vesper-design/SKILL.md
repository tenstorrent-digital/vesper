---
name: vesper-design
description: Design guidance for building interfaces with Vesper (@tenstorrent/vesper), Tenstorrent's React design system. Use it when building, styling, restyling or reviewing any UI that uses Vesper components or tokens (dashboards, consoles, developer tools, forms, settings, consumer apps, landing pages), even when the user only asks for features, and when a Vesper UI looks generic, cluttered, flat or "AI-made". Covers the setup Vesper leaves to you (fonts, page styles, theme), hierarchy and type, color and emphasis, surfaces and layout, choosing components, states, motion and copy, plus a screenshot-and-audit review loop.
license: MIT
metadata:
  package: "@tenstorrent/vesper"
  vesper-version: "0.5"
---

# Designing with Vesper

Vesper is calm, technical and precise. Cool stone neutrals with a faint teal cast and one teal accent set the color. Inter Tight carries everything people read, and uppercase IBM Plex Mono marks actions and machine values. Surfaces are hairline borders on a dot grid.

A good Vesper interface feels like a well-made instrument: calm until something matters, then unmistakable. Aim for the craft of Vercel or Linear, where every element has a reason to be there.

This skill covers design. For component APIs, read the Vesper docs (`https://vesper.tenstorrent.com/llms.txt`, or add `.md` to any docs page) or the types in `node_modules/@tenstorrent/vesper/dist`.

## Workflow

1. **Set up the foundation once.** Follow [Setup gotchas](#setup-gotchas) and copy `assets/head.html` and `assets/base.css`.
2. **Write one sentence about the screen:** who uses it and how often, and the one thing they come for.
   - That sentence sets density and tone. An ops console is dense and calm, a consumer flow is roomy and focused, and a marketing page is expressive.
   - Read [references/layouts.md](references/layouts.md) before composing a page.
3. **Lead with the answer.** The thing people come for goes first and largest. Controls serve it.
4. **Build from Vesper's defaults**: components, `Typography` variants and semantic tokens, following the rules below.
5. **Design every state:** empty, loading, error, long content and destructive actions.
6. **Look at what you built**, and repeat until a picky designer would sign off:
   - run `node <skill dir>/scripts/audit.mjs <app dir>` and `node <skill dir>/scripts/screenshot.mjs <url>` (light and dark, desktop and phone), and fix what they report;
   - then read the screenshots against [references/review-checklist.md](references/review-checklist.md).

   Run the scripts from this folder, not from copies inside the app. The screenshot script needs Playwright (`npm i -D playwright && npx playwright install chromium`), or a Chrome binary in `CHROME_PATH`.

## Setup gotchas

Vesper styles components, not pages. Skip this section and you get a white page in dark mode, set in system fonts.

- **Imports are subpaths.** Use `import { Button } from "@tenstorrent/vesper/button"`. There's no root export.
- **Import one stylesheet:**
  - plain CSS: `@tenstorrent/vesper/styles.css`;
  - Tailwind v4: `@import "tailwindcss";` and then `@import "@tenstorrent/vesper/tailwind.css";`, in that order.
- **Page styles are yours.** Add [assets/base.css](assets/base.css). It does five things:
  - sets the background, text color and font;
  - sets `color-scheme` per theme, so native controls follow dark mode;
  - maps bold to 500;
  - adds easing curves;
  - lifts Vesper's popups above sticky headers.
- **Fonts are yours.** Load Inter Tight 300/400/500 and IBM Plex Mono 400/500 ([assets/head.html](assets/head.html)). Without them everything falls back to system fonts and loses Vesper's character.
- **Theme** is the `data-vesper-theme` attribute on `<html>`.
  - Client-rendered apps (Vite, CRA): paste the inline script from `assets/head.html` into `index.html`. `ThemeSwitcher` finds it and saves the choice.
  - `ThemePersistenceScript` only works when server-rendered (in Next.js `<head>`).
  - In Tailwind, use the `vesper-dark:` variant. Tailwind's `dark:` follows the OS setting only.
- **Cascade.** With plain `styles.css`, Vesper sits in `@layer vesper`, so _any_ unlayered CSS of yours overrides it.
  - Don't write unlayered element resets (`button { … }`, `* { margin: 0 }`).
  - Don't name your own classes `vesper-*`.

## Component gotchas

- **`label-*` Typography has a line-height of 100%.** Use it only for text that fits on one line, and `copy-*` for anything that can wrap. `Table` cells and `Tooltip` text inherit label styles:
  - one-line cell text gets `whitespace-nowrap`, or `truncate` plus a `title`;
  - wrapping text goes in `<Typography variant="copy-sm">`.
- **Bold is weight 500.** Use the `*-bold` variants, never `font-semibold` or `font-bold`. `base.css` sets `<strong>` to 500.
- **`Button` and `TextButton` are uppercase monospace.**
  - Write labels of 1 to 3 words.
  - Never put identifiers, file names or code in them: `gate_up_proj` becomes `GATE_UP_PROJ`.
  - For navigation and footer link lists, use sans anchors instead ([references/components.md](references/components.md)).
- **Toasts persist by default.** Render `<Toasts />` once. `addToast` stays up until dismissed unless you pass `timeout`: 4000 to 6000 for success, and none for errors that need action.
- **`Modal` content doesn't scroll, and there's no footer slot.**
  - Put a right-aligned button row at the end of its children.
  - Move long content to a `Sheet`.
  - `Modal` focuses its close button, so focus your first field yourself.
- **`Toggle` clears its value when you click the active option.** Ignore empty values for controls that must have one.
- **Popups have no z-index.** `Menu`, `Select`, `Combobox` and `Tooltip` render in `[data-base-ui-portal]` wrappers at the end of `<body>`.
  - `base.css` isolates your app root and lifts the popups to 40.
  - Never make the portal wrapper itself positioned. That misplaces every popup.
- **Sizes don't line up across components.**
  - `ThemeSwitcher size="lg"` (32px) matches `sm` buttons. Its `sm` is 24px.
  - `Toggle size="sm"` segments are 22px tall, so use `md` on phones.
- **`Accordion` titles are `label-md-bold`** (100% line-height), and they center when they wrap. Write short questions, or pass `title={<span className="text-left leading-vesper-snug">…</span>}`.
- **`ProgressBar` means progress toward done.** For how full or busy something is (a meter), draw a plain bar next to the number.
- **`CodeBlock`:**
  - it bundles a ~450 kB highlighter, so lazy-load it (`React.lazy`) unless code is the point of the page;
  - it renders ANSI bold at weight 700, off Vesper's scale, so leave bold codes out of terminal output.
- **Icons have no default size.** Set 16 or 20, or pass them to a slot (`iconLeft`, `icon`). The icon names `Chip`, `Menu` and `Error` clash with components and globals, so alias them on import.
- **`Tooltip` needs a focusable child.** For a bare icon or text, pass `wrapWithButton` and an `aria-label`.
- **Inputs have no `label` prop.** Pair `<Typography as="label" htmlFor variant="label-sm">` with the input's `id`.
  - Helper text: quiet `copy-xs` in `text-secondary`.
  - Validation messages: `FormInputMessage`, with `aria-describedby` linking either one.
- **`Typography` sets `white-space: pre-wrap`.** Newlines in strings render. A `nowrap` table cell needs `white-space: nowrap` on the `Typography` element itself.
- **`Material` has no padding.** You set the spacing inside it.

## Hierarchy and type

| Role | Variant |
| --- | --- |
| App page title | `heading-lg` (32) or `heading-xl` (40) |
| Section title | `heading-sm` (20) or `heading-md` (24) |
| Group label, eyebrow | `label-xs-mono` + `uppercase` + `text-tertiary`, used sparingly |
| Body, descriptions | `copy-sm` (14) by default, `copy-md` (16) in roomy views |
| UI text: rows, menus, form labels | `label-md` (14), `label-sm` (13) |
| Metadata | `label-xs` or `copy-xs` in `text-tertiary` |
| IDs, hashes, code, commands | `*-mono` variants |
| Big numbers (KPIs, timers, prices) | `heading-*` or `display-*` with `tabular-nums` (sans, not mono) |
| Marketing hero | `display-*` with a `clamp()` font size on small screens |

- **Use three or four sizes per screen.** Build hierarchy with color (primary, secondary, tertiary text) and weight 500 before size. _Why: size alone makes everything loud._
- **One `h1` per view, with heading levels in order.** `as` picks the element and `variant` picks the look.
- **`tabular-nums` on every number that updates or lines up.** _Why: proportional digits jitter._
- **Long-form prose** (docs, chat answers) uses `copy-md` with `line-height: var(--vesper-leading-normal)`, up to about 70ch wide. _Why: the copy variants are tuned for UI copy, not paragraphs._
- **Mono is for identifiers and code, not big readable numbers.** A mono timer puts wide gaps around its colons, while tabular sans digits sit tight.
- **Display type on phones** keeps its variant and gets a `font-size: clamp(…)` capped at the variant's size, while body and UI text keep their sizes.

## Color and emphasis

- **Neutral first.** Use `text-primary`, `-secondary` and `-tertiary` on `background-primary`, and `background-secondary` for wells and sidebars.
- **Spend the teal accent** on the primary action, selection, focus and real links. _Why: when everything is teal, nothing stands out._
- **Status colors** (success, warning, error, info) mean system state. They aren't for ratings, decoration, bullets or position. _Why: red has to mean broken every time._
- **Brand colors** (purple, `mint`, pink, yellow) are for rare brand moments. Chrome stays neutral, and purple gradients are out.
- **Categorical data** (chart series, tracks, op types) may use primitive hue families at a fixed step, like `--vesper-color-mint-500` (or 600 in dark mode). Status tokens aren't categories. _Why: "warning" on a category says something false._
- **Use semantic tokens** such as `--vesper-color-text-secondary` or `bg-vesper-background-secondary`, instead of raw hex or the Tailwind palette (`gray-500`, `bg-white`). _Why: semantic tokens follow both themes and high-contrast mode._
- **Data views paint the normal state in neutral or low-saturation colors, and the exceptions in saturated ones.** Give each color scale a legend.

## Surfaces and layout

- **Group with spacing first,** then a background step, then a hairline border. Shadows belong to things that float. _Why: every box is another edge to read._
- **`Material` variants are an elevation scale:**
  - `outlined`: flat cards and panels;
  - `raised`: slightly lifted, used rarely;
  - `floating`: menus and popovers;
  - `modal`: dialogs;
  - `inset`: wells and code;
  - `interactive`: clickable cards (render them as `button` or `a`).
- **Avoid cards inside cards inside cards.** A `Table` doesn't go inside a Modal or a card. Small lists use rows with hairline dividers.
- **`border-strong` and `outlined-strong` mean selected or emphasized.** Problems use the semantic subtle colors.
- **Space on the scale:**
  - 8 to 12px within a group;
  - 24 to 32px between groups;
  - 64 to 128px between page sections.
  - _Why: grouping reads only when the gaps clearly differ._
- **Peer cards in a row share a height.** Different kinds of things side by side (a terminal beside a list, a visual beside copy) each take their own height. _Why: stretching one to match the other leaves empty space inside it._
- **One container width across an app's pages.** Narrow the fields, not the page, so edges don't jump between sections.
- **Edges:** equal outer edges and one left edge per column. Cap the content width (apps at 1280 to 1440px, prose at about 70ch).
- **At 390px:**
  - the page never scrolls sideways;
  - secondary actions move into an overflow `Menu`;
  - the main action stays within reach, in a sticky bottom bar on mobile flows.

## Choosing components

| Need | Use |
| --- | --- |
| The one main action | `Button` (primary), one per region |
| Secondary actions | `Button` `tertiary`, `subtle` or `ghost` |
| Destructive confirm | `Button` `danger`, inside the confirming `Modal` only |
| Navigation or footer links | `<a>` styled with `Typography label-md` (sans) |
| One standalone "Read more →" link | `TextButton` (often `as="a"`) |
| Icon-only action | `IconButton` + `aria-label` (+ `Tooltip` when unclear) |
| A list of actions | `Menu as={Button}` or `as={IconButton}` |
| Pick one value (up to ~10), or search | `Select`, or `Combobox` |
| 2 to 5 modes or views | `Toggle` (segmented), or `TabsRoot` when panels swap |
| Options that need descriptions | `Choicebox` |
| Setting that applies immediately | `Switch` |
| Form boolean or multi-select | `Checkbox` |
| Filters | `Chip` (toggleable) |
| Category or label, count or status word | `Tag`, or `Badge` (one per row) |
| Lifecycle state | `StatusIndicator`, always with its label |
| Decision that blocks | `Modal` |
| Inspect a detail without leaving | `Sheet` |
| Result of an action | `addToast` (with `timeout`, and `action` for Undo) |
| Persistent in-page notice | `Admonition subtle` |
| Rows of comparable data | `Table` (at page level) |
| Install command, code | `Snippet`, `CodeBlock` (lazy), `Code` inline |

## States and destructive actions

- **Design every state:**
  - empty: what goes here, plus one action that fills it;
  - loading: a `Skeleton` that matches the layout of the content;
  - error: what happened, plus how to fix it;
  - long text: truncate, with the full value in a tooltip or `title`.
- **Destructive actions:**
  - if reversible, act at once and offer Undo in a toast;
  - if irreversible, confirm in a `Modal` whose `danger` button repeats the verb ("Delete project");
  - for the highest stakes, ask the user to type a name to confirm.
  - _Why: `danger` and `warning` fills that appear only at the moment of commitment keep their meaning._
- **Toasts mirror the verb** ("Node drained"), without "successfully".

## Motion and feel

- **Animate to explain** a change or where something came from, or to acknowledge input. Typing, keyboard shortcuts and menus don't animate. _Why: motion on things people do a hundred times a day feels slow._
- **Use Vesper's duration tokens** (`--vesper-transition-duration-fast` for UI, `-default` for sheets and modals) with `--ease-out` from `base.css`. Animate transform and opacity, and list properties instead of `transition: all`. The tokens drop to 0 under reduced motion.
- **Custom pressables respond on press:** `:active { transform: scale(0.97) }`. Put hover effects behind `@media (hover: hover) and (pointer: fine)`.
- **Hold the layout still when state changes.** Give toggling labels a fixed width and numbers `tabular-nums`.
- **Save delight for one or two moments per product** where it means something, such as a hero entrance or a playhead.
- Details and recipes: [references/motion.md](references/motion.md).

## Copy

- **Name things.**
  - Headings say what's there ("Nodes needing attention").
  - Buttons are verb + object ("Drain node").
  - Tabs are nouns.
- **Say each fact once,** where it's proven. Don't invent stat strips, testimonials or figures.
- **App chrome states facts.** Leave out taglines and instructions like "use the panel on the right to…".
- **Avoid template tells:**
  - two-fragment headings ("Fast. Simple.");
  - numbered sections;
  - an eyebrow over every heading;
  - "seamless", "powerful", "unlock";
  - emoji icons.
- **Typography:**
  - use `…` instead of `...`;
  - use numerals for counts;
  - put a non-breaking space between a number and its unit (`13&nbsp;h`).
- More in [references/copy.md](references/copy.md).

## References

- [references/layouts.md](references/layouts.md): **before composing a page or app shell.** Screen types and density, shells, dashboards, workbenches, settings pages and consumer flows, with code.
- [references/components.md](references/components.md): **when you build tables, lists, links, keyboard keys, key/value data, metric tiles, forms, overlays or empty states.**
- [references/motion.md](references/motion.md): **when adding animation and press states, or live updates.**
- [references/copy.md](references/copy.md): **when writing headings, buttons, empty states, errors or marketing copy.**
- [references/marketing.md](references/marketing.md): **when building a landing or marketing page.**
- [references/review-checklist.md](references/review-checklist.md): **before you call a UI done.**
