# Components: craft notes and patterns

How to use Vesper's components well, and how to build the few things it doesn't provide. Examples use Tailwind with Vesper's token utilities (`text-vesper-text-secondary`, `p-vesper-4`). In plain CSS, use the same tokens as `var(--vesper-…)`.

## Contents

- [Choosing components](#choosing-components)
- [App logo](#app-logo)
- [Buttons and links](#buttons-and-links)
- [Text patterns: eyebrow, keys, numbers](#text-patterns)
- [Lists, tables and key/value data](#lists-tables-and-keyvalue-data)
- [Metric tiles and meters](#metric-tiles-and-meters)
- [Status](#status)
- [Forms](#forms)
- [Overlays and feedback](#overlays-and-feedback)
- [Empty, loading and error states](#empty-loading-and-error-states)

## Choosing components

Pick the component by the job, not by its look.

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

## App logo

Every app built with Vesper uses the same logo lockup, in the same place. That makes the apps look like one family. It's the lockup on Vesper's own documentation site: the product's mark, then its name.

- **The mark** is 24px, in `--vesper-color-teal-500`. It's the only teal on the page that isn't an action or a selection.
  - Tenstorrent products use their mark from `@tenstorrent/vesper/icons`, such as `Tenstorrent`, `TTMetalium`, `TTNN` or `TTForge`.
  - Other apps draw their own mark on the same 24×24 grid, in Vesper's icon style (see [Buttons and links](#buttons-and-links)). Draw it with filled shapes, like Vesper's icons: a thin outline looks faint in this teal on a light page.
- **The name** is the product's name in `heading-sm` and `text-primary`, 8px after the mark. Keep taglines, versions and environments out of the lockup, and put a workspace or team switcher below it.
- **The name is optional.** Leave it out when the row is crowded, like a phone header with several actions or a collapsed sidebar. The link then takes the name as its `aria-label`.
- **It links to the app's home,** and it looks the same on every page.
- **Placement:** put it at the top left of a row 56px tall.
  - In an app shell, the mark is 20px from the window's left edge. The row is the sidebar's first row or the left end of the header, and phones use the same row.
  - When a site centers its content in a container, like a marketing page, the mark starts at the content's left edge instead.

```tsx
import type { ComponentProps, ReactNode } from "react";

import { Tenstorrent } from "@tenstorrent/vesper/icons";
import { Typography } from "@tenstorrent/vesper/typography";

const TENSTORRENT_MARK = <Tenstorrent width={24} height={24} />;

/** The app's logo lockup: its 24px mark and, optionally, its name. Links home. */
export function AppLogo({
  name,
  mark = TENSTORRENT_MARK,
  showName = true,
  href = "/",
  ...rest // an onClick for your router, for example
}: {
  name: string;
  mark?: ReactNode;
  showName?: boolean;
  href?: string;
} & Omit<ComponentProps<"a">, "children" | "href">) {
  return (
    <Typography
      {...rest}
      as="a"
      href={href}
      variant="heading-sm"
      aria-label={showName ? undefined : name}
      className="gap-vesper-2 text-vesper-text-primary flex w-fit items-center"
    >
      <span aria-hidden className="text-vesper-teal-500 flex shrink-0">
        {mark}
      </span>
      {showName && name}
    </Typography>
  );
}
```

```tsx
{
  /* the logo row: 56px tall, the mark 20px from the left edge */
}
<div className="h-vesper-14 px-vesper-5 flex shrink-0 items-center">
  <AppLogo name="Fleet" />
</div>;
```

## Buttons and links

- **Hierarchy per region:**
  - one `Button` (default `primary`, teal) for the main action;
  - `tertiary` (outlined) or `subtle` (tinted) for secondary actions;
  - `ghost` for toolbars;
  - `contrast` (inverse fill) only when the area is deliberately monochrome.
- **Labels:** buttons render in uppercase mono, so keep labels to one to three words and make them verb + object ("Drain node").
- **Identifiers:** never put names, file paths or code in a `Button` or `TextButton`. They'd be uppercased.
- **Changing state** (Play → Stop): keep the variant and the width. Swap only the icon and label.
- **Full width** only on phones (`className="w-full sm:w-auto"`).

Navigation and footer lists are sans anchors, not `TextButton`:

```tsx
<Typography
  as="a"
  href={href}
  variant="label-md"
  className="inline-flex min-h-vesper-8 items-center text-vesper-text-secondary transition-colors duration-vesper-fast hover:text-vesper-text-primary focus-visible:shadow-vesper-focus-ring rounded-vesper-half"
>
  {children}
</Typography>
```

Use `TextButton` (often `as="a"`) for one standalone action link, such as "Read the quickstart" with an `ArrowRight`. Inline links in prose: `Typography as="a"` in `text-vesper-text-link-default` with an underline.

Icon-only actions are `IconButton` with `aria-label`. When the icon isn't universal, wrap it in `<Tooltip content="…">`. Repeated per-row actions are `variant="ghost" size="sm"` icons, not text buttons on every row.

- The icon shows the action (a plus, a pencil), not the thing it changes. On an audiobook row, a headphone icon looks like Play, not Log.
- Touch has no hover, so on phones label any icon that isn't universal.
- Give each action one control per view: not a SAVE QUOTE button and a + for the same thing.
- A row that links somewhere and has its own buttons: never put the buttons inside the `<a>`. Make the name the link, stretch its hit area over the row (`::after` with `position: absolute; inset: 0`), and lift the buttons above it (`position: relative; z-index: 1`). Across the app, an action keeps one component, variant and name, and a row or form has one selected style: a filled selected `Chip` next to a tinted selected `Toggle` reads as two systems.

Vesper's icons are filled shapes on a 24×24 grid, with 1 to 1.5-unit lines, square ends and corners cut at 45° instead of rounded. When it has no icon for something (a bookmark), draw one in that style with `fill="currentColor"`. Icons from another set look foreign next to Vesper's.

Menus of actions: `<Menu as={IconButton} variant="ghost" icon={<Ellipses />} aria-label="More actions" items={[…]} />`. Give every item an icon, or none, because mixed sets misalign. Put destructive items last with `style: "danger"`, and end their label with "…" when a confirmation follows.

## Text patterns

**Eyebrow** (group label): use sparingly, for real groups and not over every heading.

```tsx
<Typography
  as="h3"
  variant="label-xs-mono"
  className="uppercase text-vesper-text-tertiary"
>
  Levain build
</Typography>
```

**Keyboard keys.** Vesper has no `Kbd`.

```tsx
<Typography
  as="kbd"
  variant="label-xs-mono"
  className="inline-flex h-vesper-6 min-w-vesper-6 items-center justify-center rounded-vesper-1 border border-vesper-border-secondary bg-vesper-background-secondary px-vesper-1"
>
  ⌘K
</Typography>
```

Show ⌘ or Ctrl to match the platform. Put shortcut lists behind `?` rather than in persistent hint rows, and hide hints on touch devices (`@media (pointer: coarse)`).

**Numbers:**

- add `tabular-nums` everywhere numbers update or align;
- put a unit in `text-vesper-text-tertiary` beside a big number, sized one step down;
- format with `Intl.NumberFormat`/`Intl.DateTimeFormat`;
- use a non-breaking space between number and unit;
- show "`—`" for missing values, never "N/A" or "null".

## Lists, tables and key/value data

**Pick the format by what people do with it,** and keep one style for one kind of content across the app:

- they compare rows → `Table`;
- they scan items and act on one → a list;
- they read the properties of one thing → a key/value list.

**`Table`** is a standalone data grid with its own styling (16px cell padding, zebra rows, 16px radius). Use it at page level, never inside a Modal, a card or a chat answer.

- Cells inherit `label-sm` (100% line-height). Keep cell text to one line (`whitespace-nowrap` on the `Typography`, or `truncate` with the full value in `title`). Wrap long text in `<Typography variant="copy-sm">` instead.
- Right-align numeric columns, and use `tabular-nums`. Leave at least 24px between a right-aligned number and a left-aligned text column after it, or "128k" runs into "DeepSeek".
- In a comparison table, mark the best value in each column (weight 500, or a ✓), so the grid can be scanned instead of read. With noisy data, mark only a lead outside the noise, and don't also use weight 500 for the sorted column.
- For dense ops tables, tighten rows with `[&_td]:py-vesper-2`.
- Make whole rows clickable with a hover background (`hover:bg-vesper-state-neutral-hover`), and keep a real `<a>` on the identity cell.
- Make the header sticky when the table scrolls.
- Below ~640px, don't scroll a wide table sideways. Render rows as list items instead (identity + status, then the one number that matters).

**Compact table** for embedded data (in prose, dialogs, sidebars):

```tsx
<table className="w-full border-collapse">
  <tbody>
    {rows.map((row) => (
      <tr
        key={row.name}
        className="border-b border-vesper-border-tertiary last:border-0"
      >
        <th
          scope="row"
          className="py-vesper-2 pr-vesper-4 text-left font-normal"
        >
          <Typography
            as="span"
            variant="copy-sm"
            className="text-vesper-text-secondary"
          >
            {row.name}
          </Typography>
        </th>
        <td className="py-vesper-2 text-right tabular-nums">
          <Typography as="span" variant="copy-sm">
            {row.value}
          </Typography>
        </td>
      </tr>
    ))}
  </tbody>
</table>
```

**Lists of entries** (journal entries, alerts, jobs on mobile):

- rows separated by hairlines (`border-vesper-border-tertiary`), not a stack of cards;
- a fixed left column for the date or status if useful;
- title in `label-md`, metadata in one line of `text-tertiary`;
- the content (notes, message) in `copy-sm`;
- per-item actions in a ⋯ `Menu`.

**Key/value** (details panels, specs):

```tsx
<dl className="grid grid-cols-[max-content_1fr] gap-x-vesper-6 gap-y-vesper-2">
  <Typography as="dt" variant="label-sm" className="text-vesper-text-tertiary">
    Firmware
  </Typography>
  <Typography as="dd" variant="label-sm-mono">
    18.4.1
  </Typography>
</dl>
```

The same `max-content 1fr` grid pairs shortcut keys with their actions.

## Metric tiles and meters

A metric tile has a label (`label-sm`, tertiary), a big number (`heading-lg` + `tabular-nums`) with a small unit, and one line of context. That line can use status color _only_ on the words that are the status ("2 offline").

```tsx
<Material variant="outlined" className="p-vesper-4 flex flex-col gap-vesper-1">
  <Typography variant="label-sm" className="text-vesper-text-tertiary">
    Power draw
  </Typography>
  <p className="tabular-nums">
    <Typography as="span" variant="heading-lg">
      71.2
    </Typography>
    {"\u00a0"}
    <Typography
      as="span"
      variant="label-md"
      className="text-vesper-text-tertiary"
    >
      kW
    </Typography>
  </p>
  <Typography variant="copy-xs" className="text-vesper-text-secondary">
    74% of 96&nbsp;kW budget
  </Typography>
</Material>
```

A trend line adds context. Draw it as an SVG at the bottom of the tile, with no axes and the tile's own semantic color.

`ProgressBar` means work toward done: uploads, steps, a bake. For usage, share or capacity (meters), draw a simple bar next to the number, `aria-hidden`, colored by meaning only past a threshold. Use the same thresholds everywhere (e.g. amber ≥ 85%, red ≥ 95%).

## Status

- **`StatusIndicator`** covers lifecycle states (`queued`, `progress`, `ready`, `error`, `cancelled`), always with its text label.
  - For health states it doesn't have (healthy, degraded, offline), map them carefully and say it in words.
  - Don't reuse one color for two meanings on the same screen.
- **`Badge`:** use one per row, with one or two words. Never make it clickable, and use `subtle` on dense surfaces.
- **`Tag`:** categories and metadata.
- **`Chip`:** toggleable filters. Put the count inside the chip ("Degraded 3").
  - A selected chip turns inverse (near-black in light mode), Vesper's loudest fill. Use short chip rows, and let none selected mean all.
- **`Checkbox`** needs `text`. For a checkbox in a table row, pass a visually hidden one: `text={<span className="sr-only">Compare {name}</span>}`.
- **`TabTrigger`** wraps its children in a label span. For a count, add a `<span>` in `text-tertiary` with `tabular-nums` inside it. A `Badge` doesn't fit there.
- **Ratings, scores and categories aren't status.** Show them neutrally: use a small scale or a word, or a categorical color.

## Forms

- **Labels:** inputs have no `label` prop, so pair them yourself. Helper text is quiet `copy-xs` in `text-secondary`. Save `FormInputMessage` for validation (error, warning, success). Its default look is a blue pill with an icon, which is too loud for ordinary help. Its `sm` size is 10px with 100% line-height.

  ```tsx
  <Typography as="label" htmlFor="region" variant="label-sm">Region</Typography>
  <Select id="region" options={regions} value={region} onValueChange={setRegion} aria-describedby="region-help" />
  <Typography id="region-help" variant="copy-xs" className="text-vesper-text-secondary">Pick the region closest to your users.</Typography>
  {error && <FormInputMessage variant="error" size="lg">{error}</FormInputMessage>}
  ```

  Link helper and error text with `aria-describedby`.

- **Placeholders** are example values ("e.g. ### or \n"), never instructions, and never the value you'll ask someone to type.
- **Slider rows:** put the label on the left and the value on the right (in `tabular-nums` with its unit), with the slider below. Use the same anatomy for every parameter. `Slider` has no visible label, so build this row.
- **`Switch`** for a setting that applies immediately. **`Checkbox`** for a choice submitted with a form. **`Choicebox`** when each option needs a description. **`Toggle`** for 2 to 5 mutually exclusive modes.
  - Guard `Toggle` against clearing: `onValueChange={(v) => v && setMode(v)}`.
  - To make a `Toggle` fill its row and share the width between its options, give it `className="w-full [&>button]:flex-1"`. On phones, check that the longest option still fits.
  - On touch, a `Checkbox` is a small target. In a list of choices, make each row a label at least 44px tall, so a tap anywhere on the row toggles it.
- **Destructive confirmation** with typed text for the highest stakes:
  - the label says "Type `yyz-r3-n07` to confirm";
  - the input is empty;
  - the button is `danger` and repeats the verb ("Reboot node").

## Overlays and feedback

- **`Modal`** is for short, blocking decisions.
  - There's no footer slot: put a right-aligned row of buttons at the end of its children, Cancel (`tertiary`) first and then the action.
  - It focuses its close button, so focus your field yourself after it opens.
  - Its content doesn't scroll, so long content goes in a `Sheet`.
- **A bottom sheet on phones.** Vesper has none, but a short `Modal` can rise from the bottom on phones, under the thumb. Its `className` lands on its `<dialog>`, and the panel is the dialog's only child:

  ```css
  @media (max-width: 639px) {
    .sheet-on-phone {
      inset: auto 0 0;
      margin: 0;
      width: 100%;
      max-width: 100%;
    }
    .sheet-on-phone > div {
      width: 100% !important; /* beats the width prop's inline style */
      max-width: 100%;
      border-bottom: 0;
      border-radius: var(--vesper-radius-4) var(--vesper-radius-4) 0 0;
      padding-bottom: env(safe-area-inset-bottom);
    }
  }
  ```

  Use it for quick entry, such as logging tonight's pages. Long forms still go in a `Sheet`.

- **`Sheet`:** inspect or edit something without losing the page behind it. Its content area scrolls. Put a form's buttons right after its fields. When the form is long enough to scroll, keep the buttons in view. Make the form fill the sheet (`flex h-full flex-col`) and give the fields their own scroll area (`min-h-0 flex-1 overflow-y-auto`), with the button row after it. A `sticky` button row doesn't work, because it sticks inside the sheet's padding and fields show below it.
- **Toasts** report results. Render `<Toasts />` once.
  - `addToast` persists by default, so always pass `timeout` (4000 to 6000) except for errors that need action.
  - Mirror the verb ("Node drained") and offer Undo for reversible actions:
    ```ts
    addToast({
      content: "Entry deleted",
      timeout: 6000,
      action: { content: "Undo", handler: restore, altText: "Undo delete" },
    });
    ```
  - For async work, show `variant: "loading"` first, then `t.update({ variant: "success", content: "Deployed", timeout: 5000 })`.
  - The toast stack is at the bottom right, so offset it above any sticky bottom bar on phones.
- **`Admonition`:** use `subtle` for in-page notices, one per context. Its CTA is always an uppercase `contrast` button. Leave the CTA out when an inline `TextButton` reads better, or when the notice is purely informational.
- **`Tooltip`:** explains why or what constraint, not what. Its text is `label-xs` (100% line-height), so keep it to one line.

## Empty, loading and error states

- **Empty:** a short heading that says what will be here and one sentence of value or context. Add one action that fills it ("Add node"). Use real examples where they teach (a playground's example prompts), never instructions about the UI.
- **No results:** quote the query and offer to clear the filters.
- **Loading:** `Skeleton` in the layout of the final content, so nothing jumps when data loads. Show a spinner only for single actions over ~300ms, and keep it up long enough not to flash.
- **Errors:**
  - say what happened and the next step ("Couldn't reach the node. Check the BMC, then retry.");
  - place them where the problem is (on a field or a section), or in a toast for an action;
  - never "Oops" or "Something went wrong" alone.
