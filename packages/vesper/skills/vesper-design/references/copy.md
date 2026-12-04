# Copy

Words are part of the design. In Vesper's register they're plain, specific and calm: say what the thing is and what happens next. Use the second person and the active voice.

## UI text

- **Case:** sentence case for headings, buttons, tabs, labels and menu items. That's Vesper's own project style, and `Button` renders uppercase anyway.
- **Headings** state what's there: "Nodes needing attention", not "Overview" or "Insights".
- **Buttons** are verb + object: "Drain node", "Start bake", "Copy command".
  - A confirmation button repeats the verb of its title.
  - Add "…" when the button opens a further step ("Reboot…").
  - A primary button is a promise, so its label must match exactly what happens now.
- **Tabs** are nouns ("Logs", "Events"). Put counts in parentheses or a badge. **Menu items** are verb phrases.
- **Labels** are short nouns. **Helper text** is one sentence. **Placeholders** are example values, never instructions.
- **Empty states** say what will be here, plus one action. **No results** quotes the query.
- **Errors** say what happened, then how to fix it: "Couldn't reach yyz-r3-n07. Reboot it through the BMC, then retry." Never "Oops" or "Something went wrong" alone.
- **Toasts:** "{Noun} {past participle}", e.g. "Node drained". Never "successfully". Offer Undo when it's possible.

## Numbers and typography

- Use numerals for counts ("3 degraded"). Spell out units in running text ("2 days late"). Abbreviations ("2 d") belong only in dense tables and charts.
- Put a non-breaking space between number and unit (`13&nbsp;h`, `2.45&nbsp;kW`) and use `×` for multiples ("2 × 900 g").
- Format with `Intl.NumberFormat` and `Intl.DateTimeFormat`. Show relative time up to about 7 days, then absolute.
- Show "`—`" for a missing value.
- Use `…` (not `...`) and curly quotes. Wrap identifiers, commands and brand names in `translate="no"`.

## App chrome never explains or sells itself

- No taglines under an app's name, and no "Everything is synthesized as you play".
- No instructions for visible UI ("Adjust sampling in the panel on the right").
- No subtitles that describe behavior the UI already shows ("Sorted with problems first by default"). Subtitles state facts: counts, place, version.

## Facts

- Each fact appears once, in the place that proves it. Delete stat strips that repeat it.
- Never invent figures, customers, testimonials, ratings or benchmarks. Only use what you were given. Mock data in a demo is fine, but presenting it as real isn't.

## Tells of model-written copy

One alone proves little. Clusters are the signal.

- **Words:** `seamless`, `powerful`, `robust`, `effortless`, `unlock`, `elevate`, `supercharge`, `empower`, `leverage`, `cutting-edge`, `next-generation`, `world-class`, `game-changing`, `delve`, `journey`, `ecosystem`.
- **Shapes:**
  - two-fragment headings (`Three commands. No code changes.`);
  - "not just X, it's Y";
  - `Whether you're A or B`;
  - a question answered at once ("The result? …");
  - "-ing" riders tacked onto facts (`, ensuring a smooth start`).
- **Page habits:**
  - an eyebrow over every heading;
  - numbered sections ("01 Formula");
  - three identical feature cards;
  - a row of round numbers;
  - "Trusted by teams worldwide".
- **The brand's metaphor run into the ground,** like a product called Kiln that "fires" every section.
- **Decoration:** emoji used as icons, and exclamation marks in UI text.

Prefer a plain sentence with a fact in it. If you have no fact, write a plainer sentence rather than an invented one.
