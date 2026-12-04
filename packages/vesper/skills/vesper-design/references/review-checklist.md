# Review checklist

Use this before you call a Vesper UI done. Every question should get a confident yes. Each "no" is a fix.

## How to look

1. Run `scripts/audit.mjs <app dir>` and fix every error. Fix each warning too, or know why it stays.
2. Run `scripts/screenshot.mjs <url>` for each screen. It shoots 1440×900 and 390×844 in light and dark, and reports problems it can measure. Use `--actions` to open the menus, dialogs, sheets and toasts you built, and shoot those states too.
3. Open every screenshot at full size and look, in this order:
   - **Squint:** blur your eyes. What reads first, second, third? Is that the right order?
   - **Read every word** as the user would. Is anything repeated, vague or selling?
   - **Compare light against dark, and 1440 against 390.** Did anything break, vanish or overflow?
4. Fix, shoot again, and compare against the previous shots. Repeat until nothing on this list fails.

## Foundations

- Inter Tight and IBM Plex Mono are loaded. The screenshot script warns if not.
- The page background, text and native controls follow the theme in both light and dark.
- Colors are semantic tokens. There's no raw hex, Tailwind palette or `bg-white`, except categorical data colors.
- Text uses `Typography` variants. Bold is 500, and no `label-*` text wraps.

## Hierarchy

- Each screen has one obvious first thing, and it's the thing the user came for.
- One `h1`, with heading levels in order. Three or four type sizes at most.
- Secondary information steps down in color (secondary or tertiary text) before it steps down in size.
- Numbers that change or line up use `tabular-nums`. IDs, code and commands are mono, and big readable numbers are sans.

## Color and emphasis

- The teal accent appears only on the primary action, selection, focus and real links. If you squint, is there one teal focal point per region?
- Status colors appear only where something has that status, and the status is also written in text or shown with an icon.
- `danger`/`warning` button fills appear only on the confirm button of a confirmation.
- Data views: the normal state is quiet and exceptions stand out. Each scale has a legend.

## Surfaces and layout

- Grouping comes from spacing first. No card sits inside a card inside a card, and no `Table` is nested in a Modal or card.
- Each `Material` variant matches its elevation. `border-strong` only means selected.
- Gaps inside groups are clearly smaller than gaps between groups. Section spacing is consistent.
- No half-empty columns or panels stretched to a neighbour's height.
- Edges line up: one left edge per column and equal page gutters, with sensible maximum widths.
- At 390px, there's no sideways scroll and the primary action is reachable. Touch targets are at least ~40px.

## Components

- One primary `Button` per region. The rest are `tertiary`/`subtle`/`ghost`.
- Link lists (nav, footer) are sans anchors, not uppercase `TextButton`s. Identifiers are never inside uppercase buttons.
- Icon-only buttons have `aria-label`, and a `Tooltip` when the icon isn't universal.
- Repeated row actions are quiet (icon or ghost), not a loud button on every row.
- Each component matches its job (see the table in SKILL.md): `Switch` for settings, `Toggle` for modes, `Chip` for filters, `Badge`/`Tag` for labels, `StatusIndicator` for lifecycle.

## States

- Empty states say what goes here and offer one action that fills it.
- Loading uses skeletons in the content's shape, and nothing jumps when data arrives.
- Errors say what happened and what to do next, next to where it happened.
- Long names, long numbers and many items still fit: truncation with a tooltip, wrapping in `copy-*` text.
- Destructive actions confirm (irreversible) or offer Undo (reversible). Success toasts time out.

## Motion and feel

You can't see this in a screenshot. Check the code, or use the app.

- Every interactive element visibly answers hover (fine pointers only), press and keyboard focus.
- Transitions use Vesper's duration tokens and an ease-out curve, on transform/opacity/color only. No `transition: all`.
- Frequent actions (typing, shortcuts, opening menus) don't animate.
- Layout doesn't shift when state changes (play/stop, loading → loaded, live numbers).
- With `prefers-reduced-motion`, nothing moves but nothing is lost.
- One or two moments of delight, where they mean something.

## Copy

- Headings state what's there and buttons are verb + object. Tabs are nouns.
- Each fact appears once. There are no invented figures, testimonials or stat strips.
- App chrome doesn't explain or sell itself. Instructions only appear where a control can't explain itself.
- There are no template tells: two-fragment headings, numbered sections, an eyebrow on every heading, "seamless" or "powerful".
- `…`, curly quotes, a non-breaking space between number and unit, and sentence case throughout.
