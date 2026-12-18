# Marketing pages

A Vesper landing page sells with the product itself. Real UI goes in the hero, every feature is shown rather than claimed, there's one action to take, and the rhythm is spacious but never empty. The bar is vercel.com and linear.app: restraint, real product, sharp type.

## Structure of the page

1. **Header:**
   - logo left;
   - sans nav links (`label-md`, `text-secondary` → `text-primary` on hover);
   - a GitHub `IconButton` if relevant;
   - at most one small `tertiary` button. No theme switcher here. It goes in the footer. Below `lg`, a `Menu` as `IconButton` holds the links.
2. **Hero:**
   - an `h1` that says what it is and the outcome, in plain words;
   - one paragraph of specifics (`copy-lg`/`copy-xl`, `text-secondary`, ≤ 60ch);
   - **one** primary action (for a developer tool, the install command as a `Snippet`; otherwise one `Button`);
   - at most one secondary text link ("Read the quickstart →"). Then the **real product**, built in HTML with Vesper components, ideally interactive, directly under or beside the copy. Never an abstract illustration, gradient or 3D blob.
3. **Sections** that each answer one question the reader has (how does it work, what can I see, does it fit my stack):
   - the heading is a plain sentence that states the thing;
   - features are shown as **real fragments of the product** in two or three alternating rows (text on one side, UI on the other);
   - smaller points go in a compact list without icons.
4. **FAQ:**
   - on desktop, two columns: the heading and one line of help links in a sticky left column (4/12), the questions on the right (8/12);
   - one column on phones;
   - each question is an `Accordion`.
5. **Closing:** repeat the primary action with the same treatment as the hero. One sentence, then the action.
6. **Footer:**
   - columns of sans links;
   - a legal or version line in `text-tertiary`;
   - the `ThemeSwitcher`.

## Rhythm and surfaces

- **Section padding:** `--vesper-spacing-24` per side on desktop and `-16` on phones, about 192px and 128px between sections.
- **Equal left edges** for every section. Body copy is never centered (a short closing line may be).
- **Separate sections with space.** At most one or two get a background change (`background-secondary`, or the dot pattern `bg-vesper-dot-pattern-secondary`). Don't put full-bleed hairlines between every section.
- **Product fragments** sit on `Material` (`outlined` or `raised`) at their natural height. Don't force them to equal heights. The leftover space looks broken.
- **No captions under visuals.** Annotate inside the visual ("chip 2 arrives") if something needs pointing at.

## Type

- **Hero:** `display-lg` at its light 300 weight, with a fluid size so phones keep the same voice:

  ```css
  .hero-title {
    font-size: clamp(
      2.5rem,
      1.5rem + 4.5vw,
      4.5rem
    ); /* display-lg's 4.5rem at the top */
  }
  .section-title {
    font-size: clamp(2rem, 1.6rem + 1.6vw, 2.5rem); /* heading-xl */
  }
  ```

  Don't switch to a `heading-*` variant on phones: it changes the weight from 300 to 500, and with it the voice. Don't use JavaScript breakpoints for type.

- **Inner pages** of a site (schedule, pricing, speakers) title in `display-sm` with the same kind of `clamp()`. A page title is then larger than the `heading-xl` section titles, at the hero's 300 weight.
- **Ledes** use `copy-lg` or `copy-xl` in `text-secondary`. Body text is `copy-md`.
- Mono only for commands, code, paths and data labels.

## Motion

- **One entrance moment,** on the product visual (bars drawing in, a terminal typing), once, under 900ms, at rest under reduced motion.
- Hover, press and focus on every interactive element.
- **Don't fade anything in on scroll.** Don't use parallax or glows.

## Don'ts

- Several primary buttons in different styles in one view.
- A strip of big numbers over one-word labels, or facts repeated from elsewhere on the page.
- Testimonials, customer logos or ratings you weren't given.
- Announcement pills that wrap on phones. Shorten the text, and `white-space: nowrap` the badge.
- An eyebrow label over every heading, or numbered sections.
- Purple-to-blue gradients, glows, glassmorphism, emoji icons.
