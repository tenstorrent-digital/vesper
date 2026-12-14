---
name: build-with-vesper
description: Design guidance for building interfaces with Vesper (@tenstorrent/vesper), Tenstorrent's React design system. Use it when building, styling, restyling or reviewing any UI that uses Vesper components or tokens (dashboards, consoles, developer tools, forms, settings, consumer apps, landing pages), even when the user only asks for features, and when a Vesper UI looks generic, cluttered, flat, empty or "AI-made". Covers the setup Vesper leaves to you, how to turn a request into a design, design moves with real before/after examples, a screenshot critique routine run in rounds, and the rules for type, color, surfaces, states, motion and copy.
license: MIT
metadata:
  package: "@tenstorrent/vesper"
  vesper-version: "0.5"
---

# Designing with Vesper

Vesper is calm, technical and precise. Cool stone neutrals with a faint teal cast and one teal accent set the color. Inter Tight carries everything people read, and uppercase IBM Plex Mono marks actions and machine values. Surfaces are hairline borders on a dot grid.

**The bar.** Look at the four images in `assets/examples/` before you start. Each is a real app built with Vesper, before and after two rounds of design critique. Aim for the "after" side, and for the craft of Linear or Vercel's dashboard, where everything on screen has a reason.

**How to get there.** Rules keep a Vesper UI from looking wrong, but they don't make it good. What makes it good is:

- a clear understanding of what the person asked for, and who it's for;
- care in designing and building it;
- honest critique, in more than one round.

Restraint isn't emptiness. Quiet chrome is what lets the hero and the drawing stand out, and a screen with neither looks unfinished, however tidy it is.

For component APIs, read the Vesper docs (`https://vesper.tenstorrent.com/llms.txt`, or add `.md` to any docs page) or the types in `node_modules/@tenstorrent/vesper/dist`.

## Build what was asked

The person's request sets the scope: the features, the data and the content. Your job is to design and build that well with Vesper.

- **Never add placeholder data or placeholder features.** That means no invented records, names or figures, no filler text, and no buttons, links or sections that do nothing.
- **Data comes from the person.** Use their API or their fixtures, or content they give you. Make mock data only when they ask for it, for a prototype or a demo. Then keep it realistic, and keep it in its own module, so it's easy to find and replace.
- **Ask about gaps.** When the request leaves out something that changes what you'd build, like a rule, a state or where the data comes from, ask before you build it. If you can't ask, make the smallest assumption that lets you continue, and list it as a question when you report back.
- **Suggest features instead of adding them.** When a feature would help, list it as a suggestion, and build it only when the person says yes.
- **Design decisions are yours.** That covers the layout and hierarchy, which value gets the size and how states look. It also covers how to draw the data the product already has, and motion. Making the requested features clear is design, and it doesn't add scope.

## Workflow

1. **Set up once** ([Setup gotchas](#setup-gotchas)): copy `assets/head.html` and `assets/base.css`.
2. **Understand the request before any code.** Answer each question from what the person told you, in a line or two:
   - **Who uses it, and where?** At a desk, in a kitchen or on a phone in bed, and how often?
   - **What do they open it to learn or do?** That answer goes first and largest.
   - **What can go wrong for them, and what would it cost?** Look in the features they asked for. A failing webhook, a pause at the limit, a tie inside the noise, two saved talks at once. Decide where they'll see it, with the number that says what it costs.
   - **Which one value or object gets the size?** That's the hero.
   - **What would you sketch to explain their data?** You'll draw it ([references/drawing.md](references/drawing.md)).
   - **What's alive in it?** Time passing, playback or progress is its heartbeat. Make it visible.
   - **What are the things in it?** Decide how each one will be recognizable.
   - **Which well-loved product does this kind of screen well?** Borrow its patterns, but not its features.
   - **What's missing?** List what the request doesn't say and you need to know, and ask before you build. Keep a separate list of features you'd suggest.

   Then pick the moves that make the request clear and good from [references/moves.md](references/moves.md), and read [references/layouts.md](references/layouts.md) for the screen type.

3. **Build what was asked** with Vesper's components, `Typography` variants and semantic tokens, following the rules below.
   - **Use the person's data.** When they ask for mock data, make it realistic: varied names, numbers, states and lengths. Keep it relative to today (dates, billing cycles, streaks), so the states that matter, like a limit being reached, actually show. On load, shift demo data that nobody has changed yet, so it doesn't go stale between sessions. Leave data the person changed alone: in an app that tracks time passing, shifting it would freeze the schedule. When the product depends on a date (an event, a deadline), drive it from one clock that a URL can set (`?now=2026-09-17T11:20`), so each phase can be shot.
   - **Compute every number from one model.** Keep the data and the functions that derive totals, rates, forecasts, ranks and differences in one module, and render every figure, sentence and drawing from it. Never type a derived number into copy. When the app computes a plan or a schedule, write a small script that replays actions against the model and checks that the numbers still agree: screenshots catch only the cases someone happens to shoot. _Why: wrong numbers were the most common problem reviewers found, in first rounds and late ones._
   - **Start a decisions list.** Write down the choices you made on purpose ("no toast on Today, because the row shows Undo") and the component limits you hit ("Sheet is always full height"). Add what each mark means ("hatch means unavailable") and how each number is defined ("pace is pages per reading night over the last 30 nights").
4. **Check your own screens first.** Shoot every page, every feature in the request, and the states that matter, including the moment after an action (saved, logged, undone): `node <skill dir>/scripts/screenshot.mjs <url> [<url> ...] --review --out screens/round-1`. This adds a contact sheet, a squint view and a color view, and prints findings to fix and review notes to judge. Make states reachable by URL (`?state=empty`) so they can be shot. Add any size the request names, like a tablet: `--sizes 1440x900,1180x820,390x844`. Then fix what fails the [before round 1](references/critique.md#before-round-1) list in critique.md: the problems every first review found.
5. **Critique in rounds** ([references/critique.md](references/critique.md)):
   - **Critique** the screenshots with the questions in critique.md. A fresh reviewer is best: a subagent that didn't build it, briefed with the template in critique.md. Otherwise review them as if someone else built it.
   - **Ideas belong in rounds 1 and 2.** From round 3, a reviewer looks only for problems a user would hit: wrong numbers, broken or missing states, collisions, cut text. New ideas go on one "Later" line.
   - **Feature ideas go to the person.** A reviewer's idea that adds a feature joins your suggestions. Don't build it unasked.
   - **Record what each round decided** in the decisions list, and give the whole list to every reviewer. A reviewer reopens a decided line only for a "must". _Why: fresh reviewers reverse each other's taste calls, even from two rounds back._
   - **Fix** every point at both sizes and in both themes, reshoot into a new folder, and compare. A reviewer's "Change" is one way to meet its "Why"; if you meet it another way, write that down.
   - **Two or three rounds is usual, and five is the most.** A round with no "must" points is the last review: fix its "should" points yourself, then stop. After round 5, stop anyway. Fix that round's musts, check the fixes yourself, and list what's left when you report back. _Why: on a big app, every fresh reviewer finds one more small problem. Late rounds cost far more than they find._
6. **Final check:** run `node <skill dir>/scripts/audit.mjs <app dir>` and go through [references/review-checklist.md](references/review-checklist.md).
7. **Report back** with what you built and how to reach each part. Include the assumptions you made, your questions and your suggestions.

Run the scripts by their path in this folder, from your app's folder, and don't copy them into the app. The screenshot script needs the Playwright package in your app (add it as a dev dependency with your package manager). It also needs a browser: run `npx playwright install chromium`, or point `CHROME_PATH` at a Chrome binary you already have.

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
  - With Tailwind, Vesper sits in the `components` layer. Put your own classes there too (`@layer components { … }`, after the Vesper import). Unlayered, they also beat Tailwind's utilities, so `flex-row-reverse` silently stops working on an element with `all: unset`.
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
  - Send one toast for a batch of actions, such as watering four plants.
  - Skip the toast when the row itself shows the result and offers Undo. With an `action`, a toast adds a Dismiss button and a filled `contrast` action button. That makes an Undo toast the loudest thing on the page. For a quiet Undo, leave out `action` and put a `TextButton` in `content`.
  - On phones and tablets, the stack covers docked bottom bars, so offset it ([references/components.md](references/components.md)).
- **`Table` is a filled, striped surface,** and the stripes can't be turned off. Use it for standalone data grids. Inside a panel, a card or a chat answer, use the compact table in [references/components.md](references/components.md).
- **`Modal` is a centered dialog, and `Sheet` is a full-height side panel.**
  - Short forms go in a `Modal`, long or inspect flows in a `Sheet`, and a create-then-reveal flow stays in one of them.
  - `Modal` content doesn't scroll and there's no footer slot: put a right-aligned button row at the end of its children.
  - `Modal` and `Sheet` focus their close button when they open, so focus your first field yourself.
  - Both require a `description`. Write a fact (the item, the date, what changes), never an explanation of the form. If there's nothing to say, make it visually hidden.
  - A `Sheet` is always full height. Plan what fills it, such as the item's history or the next step, or use a `Modal`.
  - Their headers differ, and you can't change them: `Modal` has a 24px title and a small tinted close button, `Sheet` a 20px title and a larger outlined one, and both always show the close button. Put that on the decisions list, so reviewers don't ask for one close style.
  - There's no bottom sheet. On phones, keep the main action in a sticky bottom bar, and let a short `Modal` rise from the bottom ([references/components.md](references/components.md)).
- **`Toggle` clears its value when you click the active option.** Ignore empty values for controls that must have one.
- **Popups have no z-index.** `Menu`, `Select`, `Combobox` and `Tooltip` render in `[data-base-ui-portal]` wrappers at the end of `<body>`.
  - `base.css` isolates your app root and lifts the popups to 40.
  - Never make the portal wrapper itself positioned. That misplaces every popup.
- **Sizes don't line up across components.**
  - `ThemeSwitcher size="lg"` (32px) matches `sm` buttons. Its `sm` is 24px.
  - `Toggle size="sm"` segments are 22px tall, so use `md` on phones.
  - `Chip` is 24px (`sm`) or 28px (`md`), shorter than the 32px `sm` buttons, inputs and selects. Center a mixed row.
- **`Accordion` titles are `label-md-bold`** (100% line-height), and they center when they wrap. Write short questions, or pass `title={<span className="text-left leading-vesper-snug">…</span>}`.
- **`ProgressBar` means progress toward done.** Its fill is the accent color, which you can't change. For how full or busy something is (a meter), draw a plain bar next to the number ([references/drawing.md](references/drawing.md)).
- **`CodeBlock`:**
  - it bundles a ~450 kB highlighter, so lazy-load it (`React.lazy`) unless code is the point of the page;
  - it renders ANSI bold at weight 700, off Vesper's scale, so leave bold codes out of terminal output.
- **Icons have no default size.** Set 16 or 20, or pass them to a slot (`iconLeft`, `icon`). The icon names `Chip`, `Menu` and `Error` clash with components and globals, so alias them on import.
- **`Tooltip` needs a focusable child.** For a bare icon or text, pass `wrapWithButton` and an `aria-label`.
- **Inputs have no `label` prop.** Pair `<Typography as="label" htmlFor variant="label-sm">` with the input's `id`.
  - Helper text: quiet `copy-xs` in `text-secondary`.
  - Validation messages: `FormInputMessage`, with `aria-describedby` linking either one.
  - A `TextInput`'s `className` lands on its wrapper, so style the input itself with `[&_input]:…`.
- **`Typography` sets `white-space: pre-wrap`.** Newlines in strings render, and `whitespace-nowrap` on a parent doesn't apply to the text: set it on the `Typography` element, or `[&_*]:whitespace-nowrap` on the parent.
- **In a `flex` row, spaces between text pieces disappear,** because each piece becomes its own flex item: "8 weeks" and "· 2 late" render as "8 weeks· 2 late". Use `gap`, or keep a sentence in one text element.
- **`truncate` sets `overflow: hidden`.** On `label-*` text (100% line-height) it clips underlines, and it clips a `::before` hit area on the same element. Put `truncate` on an inner span.
- **`StatusIndicator`'s label is mono.** Next to sans text, a plain 6px dot in the status color reads better.
- **`Material` has no padding.** You set the spacing inside it.

## Rules

### Hierarchy and type

| Role | Variant |
| --- | --- |
| The hero (a KPI, timer, tempo, price) | `display-*` or `heading-lg`/`-xl` with `tabular-nums`, in sans |
| App page title | `heading-lg` (32) or `heading-xl` (40) |
| Section title | `heading-sm` (20) or `heading-md` (24) |
| Group label, eyebrow | `label-xs-mono` + `uppercase` + `text-tertiary`, used sparingly |
| Body, descriptions | `copy-sm` (14) by default, `copy-md` (16) in roomy views |
| UI text: rows, menus, form labels | `label-md` (14), `label-sm` (13) |
| Metadata | `label-xs` or `copy-xs` in `text-tertiary` |
| IDs, hashes, code, commands | `*-mono` variants |
| Marketing hero | `display-*` with a `clamp()` font size on small screens |

- **Use three or four sizes above the small UI text (12 to 14px) per screen, with one hero.** Build the rest of the hierarchy with color (primary, secondary, tertiary text) and weight 500 before size. _Why: contrast in scale only works when it's rare._
- **Big numbers side by side share one family.** `display-*` is weight 300 and `heading-*` is 500, so a display hero next to a heading-sized number looks accidental.
- **One `h1` per view, with heading levels in order.** `as` picks the element and `variant` picks the look.
- **`tabular-nums` on numbers that update or line up in columns.** Leave it off dates in a sentence, where it opens odd gaps. _Why: proportional digits jitter._
- **Long-form prose** (docs, chat answers) uses `copy-md` with `line-height: var(--vesper-leading-normal)`, up to about 70ch wide.
- **Display type on phones** keeps its variant and gets a `font-size: clamp(…)` capped at the variant's size, while body and UI text keep their sizes.

### Color and emphasis

- **Neutral first.** Use `text-primary`, `-secondary` and `-tertiary` on `background-primary`, and `background-secondary` for wells and sidebars.
- **Spend the teal accent** on the primary action, selection, focus and real links: one focal point per region. _Why: when everything is teal, nothing stands out._
- **Status colors** (success, warning, error, info) mark a state that needs attention, including the person's own: "behind pace", "over budget". They aren't for categories, ratings, decoration, bullets or position. _Why: red has to mean broken every time._
- **Categories** (series, tracks, rooms, genres) use primitive hue families at one step in both themes, because the primitives already flip for dark mode: about 500 for marks, and 100 to 200 only for tinted backgrounds behind text. In dark mode 200 is nearly black, so a fill that must be seen uses 400 to 500.
  - Of the hue families, `purple`, `pink` and `sky` are safe, and `mint` and `teal` only where they can't be mistaken for success or the accent.
  - Keep categories off the hues the same screen uses for status: usually yellow and orange (warning), and red and green.
  - Past five categories, add labels, or group them.
  - Put identity color on small marks (a dot, an icon, a spine), not on whole rows or tiles. _Why: a long list of tinted tiles turns into confetti._
- **Brand colors** are for rare brand moments, and chrome stays neutral.
- **Use semantic tokens** (`--vesper-color-text-secondary`, `bg-vesper-background-secondary`), not raw hex or the Tailwind palette (`gray-500`, `bg-white`). _Why: they follow both themes and high-contrast mode._
- **Normal states are quiet, exceptions are loud,** in every view that shows states. Give each color scale a legend.
- **Each color, pattern and mark means one thing** across the app: hatching, dashes, rings, fades, fills and bold too. List them in the decisions list, and give any drawing with more than one kind of mark a one-line legend.
- **Near-black fills shout.** A `text-primary` or inverse fill is the loudest thing on a light page and a white slab in dark. Don't use one for data marks, the current period, progress or selected tiles: use a mid neutral, and an outline for "current".

### Surfaces and layout

- **Group with spacing first,** then a background step, then a hairline border. Shadows belong to things that float. _Why: every box is another edge to read._
- **`Material` variants are an elevation scale:**
  - `outlined`: flat cards and panels;
  - `raised`: slightly lifted, used rarely;
  - `floating`: menus and popovers;
  - `modal`: dialogs;
  - `inset`: wells and code;
  - `interactive`: clickable cards (render them as `button` or `a`).
- **Avoid cards inside cards.** A `Table` doesn't go inside a Modal or a card, and collections are lists with hairline dividers, not stacks of cards.
- **`border-strong` and `outlined-strong` mean selected or emphasized** in your own surfaces and drawings, and problems use the semantic subtle colors. Vesper components style their selected state themselves: a selected `Chip` is filled.
- **Space on the scale:**
  - 8 to 12px within a group;
  - 24 to 32px between groups;
  - 64 to 128px between page sections.
  - _Why: grouping reads only when the gaps clearly differ._
- **Peer cards in a row share a height.** Different kinds of things side by side each take their own height.
- **One logo lockup in every app.** It's the product's 24px mark and its name at the top left, in the same place on every page ([references/components.md](references/components.md#app-logo)).
- **One container width across an app's pages.** Narrow the fields, not the page, so edges don't jump between sections.
- **Design each size.**
  - At 1440, use the width on purpose: never a stretched phone column or a void on one side. Cap a list's rows at about 640 to 720px, so each row's name, status and action sit close, and give spare width to a side column.
  - At 390, the page never scrolls sideways, and the core object is on the first screen: drawings, summaries and filters go below it or behind a tab. Secondary actions move into an overflow `Menu`, and the main action stays within reach.
  - At a tablet size the request names (often 1180×820 in landscape, by touch), lay out like a desktop but design input like a phone: no hover, and targets of 44px.
  - On touch there's no hover, so anything that only shows in a tooltip also needs a tap: select the mark and show its value in a readout.
- **Cut the metadata, not the name.** When a row runs out of room, shorten or drop the metadata first, and let a name wrap to two lines on a phone. A hero number and its unit stay on one line. On phones the answer comes before the controls: fold every filter after the first into one "Filters · N" control, and put the theme switcher in the ⋯ menu.
- **Floating bars don't cover content.** Pad the end of the page by a sticky bar's or tray's height plus 24px, and give form fields a `scroll-margin-top` as tall as a sticky header.

### States, motion and copy

- **Design every state:**
  - empty and first run: what goes here, one action that fills it, examples;
  - loading: a `Skeleton` that matches the layout of the content;
  - error: what happened, plus how to fix it;
  - long text: truncate, with the full value in a tooltip.
- **Every form shows what it will do.** A form that creates, logs or changes something previews the result live, next to its fields, in the same UI the page uses, like the row it will add or the date it moves.
- **Destructive actions:** reversible ones act at once and offer Undo in a toast. Irreversible ones confirm in a `Modal` whose `danger` button repeats the verb. `danger` and `warning` fills appear only at that moment of commitment.
- **Motion explains** a change, a live state or where something came from.
  - Typing, shortcuts and menus don't animate.
  - Use the duration tokens with `--ease-out`, and animate transform and opacity.
  - Save one signature moment per product. Details are in [references/motion.md](references/motion.md).
- **Copy names things.**
  - Headings say what's there, and buttons are verb + object.
  - Tabs are nouns.
  - Say each fact once.
  - App chrome never sells or explains itself.
  - Avoid template tells: two-fragment headings, numbered sections, an eyebrow over every heading. More in [references/copy.md](references/copy.md).

## References

- [references/moves.md](references/moves.md): **while working out the design, and during every critique.** The moves that make a Vesper UI crafted, with real before/after examples.
- [references/critique.md](references/critique.md): **after the first build, and every round after.** The questions, the output format and a brief for a reviewer subagent.
- [references/drawing.md](references/drawing.md): **when you draw the domain**: readouts, sparklines, meters, cycles, status grids, timelines.
- [references/layouts.md](references/layouts.md): **before composing a page or app shell.** Screen types, shells, dashboards, workbenches, settings and consumer flows.
- [references/components.md](references/components.md): **when choosing components**, and for tables, lists, links, keyboard keys, metric tiles, forms, overlays and empty states.
- [references/motion.md](references/motion.md): **when adding animation and press states, or live updates.**
- [references/copy.md](references/copy.md): **when writing headings, buttons, empty states, errors or marketing copy.**
- [references/marketing.md](references/marketing.md): **when building a landing or marketing page.**
- [references/review-checklist.md](references/review-checklist.md): **before you call a UI done.**
