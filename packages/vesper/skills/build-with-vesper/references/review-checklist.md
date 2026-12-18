# Review checklist

The last gate before you call a Vesper UI done. The critique rounds ([critique.md](critique.md)) are where the design gets good. This list makes sure nothing slipped. Every question should get a confident yes. Each "no" is a fix.

## How to check

1. Run `scripts/audit.mjs <app dir>` and fix every error. Fix each warning too, or know why it stays.
2. Run `scripts/screenshot.mjs <url> [<url> …] --review` for every page, plus the dialogs, sheets, menus and empty or error states (`--actions`). Fix every ✗ finding, and judge every review note.
3. Go through the lists below against the screenshots.

## The request

- Everything the person asked for is built. Nothing is a placeholder: there's no invented data, and every feature and button does something.
- Gaps were asked about, or listed as questions along with the assumption you made. Feature ideas are listed as suggestions, and none of them is built unasked.
- The thing people come for is first and largest on each screen, and there's one hero.
- The data is drawn: the one picture you'd sketch to explain it.
- Live things are visible, and every item people care about is recognizable.
- Motion has a reason, and there's at most one signature moment.
- The logo is the standard lockup, in the same place on every page ([components.md](components.md#app-logo)).
- Put next to the "after" side of `assets/examples/`, it looks as finished.

## Foundations

- Inter Tight and IBM Plex Mono are loaded. The screenshot script warns if not.
- The page background, text and native controls follow the theme in both light and dark.
- Colors are semantic tokens. There's no raw hex, Tailwind palette or `bg-white`, except categorical data colors.
- Text uses `Typography` variants. Bold is 500, and no `label-*` text wraps.

## Hierarchy

- Each screen has one obvious first thing, and it's the thing the user came for.
- One `h1`, with heading levels in order. Three or four type sizes above 14px at most.
- Secondary information steps down in color (secondary or tertiary text) before it steps down in size.
- Numbers that change or line up use `tabular-nums`. IDs, code and commands are mono, and big readable numbers are sans.

## Color and emphasis

- The teal accent appears only on the primary action, selection, focus and real links. If you squint, is there one teal focal point per region?
- Status colors appear only where something has that status, and the status is also written in text or shown with an icon.
- Each color, pattern and mark (hatching, dashes, rings, fades) means one thing across the app.
- `danger`/`warning` button fills appear only on the confirm button of a confirmation.
- Data views: the normal state is quiet and exceptions stand out. Each scale has a legend.

## Surfaces and layout

- Grouping comes from spacing first. No card sits inside a card inside a card, and no `Table` is nested in a Modal or card.
- Each `Material` variant matches its elevation. `border-strong` only means selected.
- Gaps inside groups are clearly smaller than gaps between groups. Section spacing is consistent.
- No half-empty columns or panels stretched to a neighbour's height.
- Edges line up: one left edge per column and equal page gutters, with sensible maximum widths.
- At 390px, there's no sideways scroll and the primary action is reachable. Touch targets are at least ~40px.
- Names are whole at every size, with metadata cut first. Sticky bars and trays never cover the last lines of the page.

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
- The bad news is designed: what can go wrong for the person shows where they'll see it, with what it costs them.
- Every form previews its result live.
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
- Every figure comes from one model, so totals add up and the same number matches everywhere. Each kind of number is phrased one way.
- App chrome doesn't explain or sell itself. Instructions only appear where a control can't explain itself.
- There are no template tells: two-fragment headings, numbered sections, an eyebrow on every heading, "seamless" or "powerful".
- `…`, curly quotes, a non-breaking space between number and unit, and sentence case throughout.
