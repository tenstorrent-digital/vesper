# Layouts

Decide what kind of screen you're building before you compose it. The kind sets density, type sizes, spacing and how much motion the screen gets.

## Pick the screen type

| Type | Examples | Density and type | Chrome and motion |
| --- | --- | --- | --- |
| Console / dashboard | ops consoles, admin, monitoring | Dense: 13 to 14px UI text (`label-sm`/`label-md`), tables, tiles | Quiet chrome and sidebar navigation; no decorative motion; live data that doesn't jitter |
| Workbench / tool | playgrounds, editors, builders | The content area dominates; controls sit in a side panel | Keyboard-first, shortcuts behind `?`, motion only for feedback |
| Consumer flow | planners, checkouts, onboarding | Roomy: 14 to 16px copy and big touch targets, one task per screen | The answer first; on phones, a sticky bottom action bar |
| Instrument / canvas | sequencers, design tools, maps | The object is the UI; controls share one anatomy | Live state always visible, instant response, one delight moment |
| Marketing page | landing pages, launches | Expressive: display type, product shots | One entrance moment; see [marketing.md](marketing.md) |

## App shell

Use a sidebar for apps with four or more destinations (a console). Use a header with centered tabs for two or three (a tool or consumer app). Either way, the shell is quiet, with `background-secondary` or `-primary` and hairline dividers. Don't use colored backgrounds. A header app puts the same logo row at the left end of a 56px header, and phones use that row as their top bar.

```tsx
<div className="grid min-h-svh grid-cols-1 lg:grid-cols-[15rem_1fr]">
  <aside className="hidden lg:flex flex-col border-r border-vesper-border-tertiary bg-vesper-background-secondary">
    {/* the logo row (components.md#app-logo): 56px tall, the mark 20px from the edge */}
    <div className="flex h-vesper-14 shrink-0 items-center px-vesper-5">
      <AppLogo name="Fleet" />
    </div>
    <nav className="flex flex-col gap-vesper-1 px-vesper-3 pb-vesper-3">
      {/* nav items: px-vesper-2, so each 16px icon lines up under the mark; icon + label-md + right-aligned count in text-tertiary */}
      {/* selected item: bg-vesper-tint-neutral-200, text-primary; others text-secondary */}
    </nav>
    {/* bottom: ThemeSwitcher, signed-in user, "Press ? for shortcuts" */}
  </aside>
  <main className="min-w-0 px-vesper-4 py-vesper-6 lg:px-vesper-8 lg:py-vesper-8">
    <div className="mx-auto max-w-[90rem]">{/* page */}</div>
  </main>
  {/* phones: a bottom tab bar with every destination (icon + one-word label, five at most), safe-area padded */}
</div>
```

Page anatomy inside `main`:

- **Header row:**
  - the title (`heading-lg`, as `h1`);
  - one line of facts under it in `text-secondary` ("32 nodes · 256 cards · Toronto DC2"), never an explanation of the UI. State only what the page doesn't show below, or only its exceptions ("2 pending · 1 inactive 47 days"), and leave the line out when the first section already says it;
  - actions on the right: one primary at most, the rest `tertiary` plus a ⋯ `Menu`.
- **Then the answer:** the thing people came for (such as the problem list, the schedule or the conversation).
- **Then supporting sections,** each with a `heading-sm` title, `--vesper-spacing-8` to `-12` apart.

## Dashboards

1. **A row of three to five metric tiles** (equal widths), each with a label, a big tabular number with its unit, and one line of context. See [components.md](components.md#metric-tiles-and-meters).
2. **One main visualization** whose default view shows _exceptions_. The normal state is quiet (neutral or low-saturation), problems are the only saturated marks, and there's always a legend.
3. **A "needs attention" list,** sorted by severity, then recency. Rows are click targets, and actions are quiet icons.
4. **Sort tables problems-first.** Filters are `Chip`s with counts, and filter state is stored in the URL.
5. **The list starts on the first screen.** Keep a summary above a table or list to one short band. At 1440×900 the first rows show, and on phones the ranked rows come right after the filters.

## Workbenches

- **Panes get their own sizes.** A title inside a list or detail pane is `heading-sm` or smaller. Save `heading-lg` for full-width pages.

- **Cap prose in the content column** at ~70ch, at `leading-normal`.
- **A side panel** (20 to 22rem) for settings, using the same anatomy for every parameter: label on the left and tabular value on the right, with the control below.
- **Composer or primary input** pinned to the bottom of the content column. Below `lg`, the side panel becomes a `Sheet` opened by an `IconButton` in the header.
- **Comparisons** (A/B panes) share one input. On phones, show one pane at a time with secondary `Tabs`.

## Settings pages

- **One container width for every page in the app**, with the same left and right edges, so nothing jumps as people move between sections. Narrow the _fields_ inside it (form groups at most about 40rem wide) instead of narrowing the page.
- **Page structure:**
  - the title, plus one line of facts ("4 active keys · 1 expiring within 14 days");
  - sections with `heading-sm` titles;
  - one primary action per page.
- **Saving:** either a Save button per section, or immediate changes confirmed by a toast with Undo. Don't mix the two on one page.
- **Create flows in a `Sheet`.** Secrets are shown once, with a copy button and a plain warning that they won't be shown again.
- **Destructive actions sit at the bottom of their section,** behind a confirmation. Typed confirmation is for the highest stakes, such as a key used in the last 24 hours.
- **One list style for one kind of content.** Don't put keys in a striped `Table` and members in a bordered list on the next page.

## Consumer flows

- **Lead with the answer** in large type, such as the time, the total or the result. The inputs that change it come after or beside it, and the answer updates live.
- **Desktop:** cap the content column at about 40 to 48rem, or give the wider screen a second column (the list beside the selected item). Short rows stretched across 1440px make people look across the screen from a name to its status.
- **One primary action**, labeled with exactly what happens ("Start bake"). Add context underneath when the timing isn't obvious ("First step: feed the starter at 5:50 AM tomorrow").
- **Phones:** the primary action goes in a sticky bottom bar.
  - `position: sticky; bottom: 0` with `padding-bottom: calc(var(--vesper-spacing-3) + env(safe-area-inset-bottom))`;
  - offset the toast stack above it (`.vesper-toasts-container { bottom: … }`);
  - drop card containers so the content runs full-bleed with page padding.

## Spacing

| Where | Value |
| --- | --- |
| Label to its control; icon to its text | `--vesper-spacing-2` (8px) |
| Between rows or fields in a group | `--vesper-spacing-3` (12px) to `-4` (16px) |
| Panel padding (`Material` has none) | `--vesper-spacing-4` (16px) or `-6` (24px) |
| Between groups in a panel or column | `--vesper-spacing-6` (24px) to `-8` (32px) |
| Between page sections in an app | `--vesper-spacing-8` (32px) to `-12` (48px) |
| Page padding | `-8` desktop, `-4` phone |
| Marketing section padding | `-24` (96px) desktop, `-16` (64px) phone, per side |

Gaps inside a group must be clearly smaller than gaps between groups, or the grouping doesn't read.

Peer cards in one row (two settings cards, a row of metric tiles) share a height, with their content aligned to the top. Different kinds of things side by side (a terminal next to a list of steps, a product visual next to copy) each take their own height. Stretching one to match the other leaves empty space inside it, which looks broken.

## Responsive

Vesper has no breakpoints; use Tailwind's (640 / 768 / 1024 / 1280) or your own, consistently.

- **At 390px:**
  - one column and no sideways scroll. Set `grid-cols-1` on a one-column grid: without it, the column grows to its widest row and pushes buttons off the screen;
  - tables become list rows;
  - secondary actions move into an overflow `Menu` (`IconButton` with `Ellipses`);
  - the core object (the grid, the timer, the answer) is on the first screen.
- **Touch targets of at least 40px.** Vesper's `sm` controls are 32px, and `Toggle size="sm"` segments are only 22px tall, so step controls up to `md` on phones.
- **Display type** scales with `clamp()`. Body and UI text never change size.
