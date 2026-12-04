# Components: craft notes and patterns

How to use Vesper's components well, and how to build the few things it doesn't provide. Examples use Tailwind with Vesper's token utilities (`text-vesper-text-secondary`, `p-vesper-4`). In plain CSS, use the same tokens as `var(--vesper-…)`.

## Contents

- [Buttons and links](#buttons-and-links)
- [Text patterns: eyebrow, keys, numbers](#text-patterns)
- [Lists, tables and key/value data](#lists-tables-and-keyvalue-data)
- [Metric tiles and meters](#metric-tiles-and-meters)
- [Status](#status)
- [Forms](#forms)
- [Overlays and feedback](#overlays-and-feedback)
- [Empty, loading and error states](#empty-loading-and-error-states)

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
- Right-align numeric columns, and use `tabular-nums`.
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
    <Typography
      as="span"
      variant="label-md"
      className="ml-vesper-1 text-vesper-text-tertiary"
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
- **Destructive confirmation** with typed text for the highest stakes:
  - the label says "Type `yyz-r3-n07` to confirm";
  - the input is empty;
  - the button is `danger` and repeats the verb ("Reboot node").

## Overlays and feedback

- **`Modal`** is for short, blocking decisions.
  - There's no footer slot: put a right-aligned row of buttons at the end of its children, Cancel (`tertiary`) first and then the action.
  - It focuses its close button, so focus your field yourself after it opens.
  - Its content doesn't scroll, so long content goes in a `Sheet`.
- **`Sheet`:** inspect or edit something without losing the page behind it. Its content area scrolls. Put a form's buttons right after its fields. Pin them to the bottom (`flex min-h-full flex-col` on the form, `mt-auto` on the button row) only when the form is long enough to scroll; otherwise the pinned row leaves a dead gap.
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
