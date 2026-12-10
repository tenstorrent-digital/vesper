# Motion and interaction

Motion in a Vesper UI explains something. It acknowledges input or shows a change of state. It can also track where something came from or make live state visible. "It looks nice" isn't a reason. Interfaces used all day should feel instant. Delight is for rare moments.

## Timing and easing

Vesper provides durations, which drop to `0s` under `prefers-reduced-motion`. It doesn't provide easing curves, so [assets/base.css](../assets/base.css) adds them.

| Use | Duration | Curve |
| --- | --- | --- |
| Hover color, press, toggles, small popovers | `--vesper-transition-duration-fast` (200ms) | `--ease-out` |
| Sheets, modals, accordions | `--vesper-transition-duration-default` (300ms) | `--ease-out`; `--ease-drawer` for sheets you build |
| One-time entrances, marketing moments | `--vesper-transition-duration-slow` (600ms), plus stagger | `--ease-out` |
| Something already on screen moving to a new place | `fast` to `default` | `--ease-in-out` |
| Continuous motion (progress, spinners, a playhead) | n/a | `linear` |

- `--ease-out` is `cubic-bezier(0.23, 1, 0.32, 1)`. Never use `ease-in` for UI, because it feels sluggish.
- Exits are about 20% faster than entrances, and hover-out is faster than hover-in: `calc(var(--vesper-transition-duration-fast) * 0.6)`.
- Animate `transform` and `opacity`, and `color`/`background-color` for hovers. Never use `transition: all`, and never animate width, height, top or left.

## Recipes

**Press feedback** for custom pressables (pads, cards, keys):

```css
.pressable {
  transition: transform var(--vesper-transition-duration-fast) var(--ease-out);
}
.pressable:active {
  transform: scale(0.97); /* 0.94 for small instrument pads */
}
```

**Hover only where there's a hover**, so touch devices don't get stuck hover states:

```css
@media (hover: hover) and (pointer: fine) {
  .row:hover {
    background: var(--vesper-color-state-neutral-hover);
  }
}
```

**A one-time entrance** (a hero visual, a timeline drawing in):

- animate `opacity` 0 → 1 and `translateY(8px)` → 0 (or `scaleX` from the left for bars), staggered 30 to 60ms;
- limit the whole thing to under ~900ms;
- run it once per page load, never again when switching tabs or scrolling back;
- under reduced motion, render the end state;
- use `animation-fill-mode: backwards`, not `both`: `both` holds the last keyframe and overrides later opacity and transform states, such as a finished item fading.

**Live state** (playheads, streaming, running jobs):

- show the state with a calm, persistent indicator, like a column band under the playhead or a caret after streaming text. For a live dot, pulse a small one in `background-accent-base`: `StatusIndicator`'s `progress` dot is amber, which reads as a warning next to real warnings;
- add a short pulse where an event happens: a pad "fires" with scale 1 → 1.04 → 1 over 120ms;
- never use red for position or progress, because red means error.

**Live numbers:**

- no tweening on every tick, and `tabular-nums` so widths never change;
- when something changes _meaningfully_ (a node goes offline), give the row one 600ms background fade in the semantic color, then rest.

**Icon swaps** (copy → check): cross-fade with a small scale (0.8 → 1) over ~150ms. Hold the check 1.5 to 2s, then swap back.

## What not to animate

- Typing, keyboard shortcuts, command palettes, list selection with arrow keys, menus opened from the keyboard.
- A theme switch (suppress transitions for that frame).
- Sections or cards that fade in on scroll, parallax on text, scale from 0, bounce in a productivity UI.
- Anything that delays a response. The UI answers within 100ms; motion follows, it doesn't gate.

## Reduced motion

Token-based transitions are handled for you. For your own keyframes, wrap them in `@media (prefers-reduced-motion: no-preference)`, or provide the end state. Keep color and opacity changes, because they convey meaning, and drop movement.

## Interaction details

- **Every interactive element has four states:** hover (fine pointers), active (press), `:focus-visible` (`box-shadow: var(--vesper-shadow-focus-ring)`) and disabled. If you remove an outline, replace it.
- **Respond on press for instruments** (`pointerdown`), but also handle `click`, so keyboard and assistive tech work. Ignore the click that follows a handled pointerdown.
- **Global shortcuts never steal keys** from a focused input, or from a control the user reached with the keyboard (Space on a focused button presses that button). Show them behind `?`.
- **Layout never shifts with state:**
  - reserve the width of toggling labels;
  - keep the height of streaming or status rows fixed;
  - put live counts where they don't add or remove lines.
- **Tooltips:** the default delay in Vesper is 500ms. Around 300ms feels better in toolbars. Tooltips explain what isn't visible and don't repeat the label.
- **Follow-the-action scrolling** (a playhead, a streaming reply) pauses for a few seconds after the user scrolls themselves. Offer "Jump to latest" when they've scrolled away.
