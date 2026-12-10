# Design moves

These are the moves that turned five agent-built apps from competent into crafted. Later examples come from apps that agents built with this skill alone. Each one says when to use it and how to do it in Vesper, then where it happened and why it works. The understanding step in SKILL.md picks the moves. Most screens need three to five. Each move designs something the person asked for, and none of them adds a feature.

Images in `assets/examples/` show four of these apps before and after. Look at them once to calibrate, then judge your own screens against the "after" side.

## Contents

- **Find the point:** [lead with the answer](#lead-with-the-answer) · [give the hero the size](#give-the-hero-the-size) · [make the heartbeat visible](#make-the-heartbeat-visible) · [design the bad news](#design-the-bad-news)
- **Make it specific:** [draw the domain](#draw-the-domain) · [give every item an identity](#give-every-item-an-identity) · [borrow the genre's icon](#borrow-the-genres-icon) · [design for where it's used](#design-for-where-its-used) · [show, don't tell](#show-dont-tell)
- **Spend emphasis like money:** [one accent focal point per region](#one-accent-focal-point-per-region) · [quiet the normal, make exceptions loud](#quiet-the-normal-make-exceptions-loud) · [repeated things recede](#repeated-things-recede) · [put the claim on the number](#put-the-claim-on-the-number)
- **Hold it together:** [one surface language](#one-surface-language) · [stable controls](#stable-controls) · [design each size](#design-each-size)
- **Bring it to life:** [one signature moment](#one-signature-moment) · [first-run and empty states that invite](#first-run-and-empty-states-that-invite)

## Find the point

### Lead with the answer

- **When:** every screen. Ask what the person opens it to learn or do.
- **How:**
  - put that answer first and largest. Typical answers are a computed time, a total, a status or the list of problems.
  - inputs and settings come after or beside it, and update it live.
- **Example:** the plan screen in Proof led with sliders. Its answer ("feed the starter at 5:50 AM, out of the oven at 10:00 AM") sat in a small card underneath. Moving it to the top of the schedule in `heading-lg` made the screen make sense (`assets/examples/proof.webp`).
- **Why:** people scan for the answer. Controls only matter once they know what the controls change.

### Give the hero the size

- **When:** one value or object on the screen matters most. Examples are a tempo, a countdown, a balance, a KPI or a price.
- **How:**
  - set it in `display-*` or `heading-lg`/`heading-xl` with `tabular-nums`, in sans, not mono;
  - put its unit one size down in `text-tertiary`;
  - everything else steps down, and there's one hero per region.
- **Examples:**
  - Pulse's tempo was a small number beside a slider. As a large BPM readout, like a hardware drum machine's, the transport became recognizable.
  - Proof's countdown reads from across a kitchen.
- **Why:** contrast in scale is the cheapest way to make a screen look designed, and it tells people where to look.

### Make the heartbeat visible

- **When:** something in the product is alive: playback, streaming, progress, a running job, time passing.
- **How:**
  - draw the live state as a calm, persistent indicator that's visible from a distance. Examples are a band that moves with the playhead, a caret at the end of streaming text, a progress line or an animated `StatusIndicator`.
  - acknowledge events where they happen (a pad "fires" as the playhead passes: scale 1 → 1.04 → 1 in 120ms).
- **Examples:**
  - The only moving thing in Pulse was a tiny red dot above the grid. A moving column band and pads that react as it passes made it feel alive (`assets/examples/pulse.webp`).
  - During its event, a conference site swapped its Buy button for the time and opened on an "On now" board: what's on in each room, what's next and in how many minutes.
- **Why:** the heartbeat is what makes a live product legible, and it's where people feel the quality.

### Design the bad news

- **When:** something can go wrong for the person (a limit or a deadline), or a result isn't what it seems.
- **How:**
  - decide where they'll see it while you read the request, and say what it costs as a time or a number;
  - draw it where the domain is drawn, like a hatched band where requests would be paused;
  - say when a result isn't what it seems, like "Tied for first" when the lead is inside the noise.
- **Examples:**
  - An account's usage page put "Requests pause ~Dec 14, 2 AM" under the spend, and drew the paused hours on the chart.
  - Its alerts page showed where the next alert would go, including the Slack webhook that was failing.
  - Saved talks that overlap showed as a clash in the conference schedule's "You" lane.
- **Why:** the bad news is what people most need from software. Templates don't design it.

## Make it specific

### Draw the domain

- **When:** almost always. Ask: what would you sketch on a whiteboard to explain this product?
- **How:**
  - build that sketch with SVG and Vesper tokens. Examples include a rack map, a trace timeline, a step grid, a bake timeline, a spend bar marked with its alert thresholds, a watering cycle;
  - recipes are in [drawing.md](drawing.md).
- **Examples:**
  - Fleet's rack map, Kiln's trace viewer and Proof's timeline are what people remember about those apps.
  - Skill-built apps drew a conference schedule as a profiler trace with one lane per room, a reading year as a shelf of book spines, and a plant's water draining between waterings.
  - The skill-only Sprout drew neither plants nor watering, so it read as a to-do list.
- **Why:** a drawing of the domain is the one thing a template can't give you. It makes the product specific.

### Give every item an identity

- **When:** the product is a collection of things people care about: plants, books, people, models, tracks, servers.
- **How:**
  - give each item a recognizable marker that encodes something real, like a categorical color per track or category, a silhouette per type, initials on a tint picked from the name, a logo or a mono ID
  - make markers small. They're for recognition, not decoration.
- **Examples:**
  - Pulse colors each track and Playground shows each model's logo.
  - A reading app gave each book a type-only cover in the style of classic Penguin paperbacks, banded in its genre's color. A conference drew each speaker's initials as a small chip package.
  - The skill-only Sprout gave every plant the same pot icon.
- **Why:** people scan for their own things. Identity turns a list into a collection.

### Borrow the genre's icon

- **When:** the product has well-loved relatives in hardware, physical objects or other apps.
- **How:** ask what the best of them do and borrow the proven pattern:
  - a drum machine's tempo display;
  - a kitchen timer's digits;
  - a chat app's round send button and quiet composer;
  - a terminal's monospace output;
  - an editor's command palette;
  - a calendar's week strip.
- **Example:** the monospace "SEND ↑" text button in Playground became a round icon button like every chat app's, and the composer became familiar and calm.
- **Why:** familiar patterns work immediately, and they bring the feel of the genre with them.

### Design for where it's used

- **When:** always. Write down the physical context with your notes, and ask when the request doesn't say.
- **How:** let the context set sizes, placement and density. Examples:
  - messy hands and a propped-up phone: a big Done in a sticky bottom bar;
  - on call at 3 a.m.: problems first, nothing loud;
  - keyboard-first: shortcuts and a visible focus;
  - read from across the room: big tabular digits.
- **Example:** on phones, the Done button in Proof scrolled away. A sticky bottom bar put it under the thumb.
- **Why:** the same feature needs a different design at a desk, in a kitchen and in bed.

### Show, don't tell

- **When:** you're about to explain the product in words: feature cards, instructions, captions, empty-state text.
- **How:**
  - on marketing pages, show the real thing: fragments of the actual UI with real data;
  - in an empty state, offer example inputs as buttons, like prompts or searches, and never fake records;
  - before an action, preview its result.
- **Example:** the 3×2 grid of icon feature cards in Kiln became three rows, each pairing a question with a real fragment of the trace viewer (`assets/examples/kiln.webp`).
- **Why:** the product is the best argument. Icons and adjectives are generic.

## Spend emphasis like money

### One accent focal point per region

- **When:** always. Count the teal.
- **How:**
  - keep teal for the primary action, the selection, the focus ring and real links;
  - titles and names are `text-primary`;
  - rows are click targets with a hover background, not teal links.
- **Example:** the Fleet app put teal on titles, links, server names and its map, and nothing stood out (`assets/examples/fleet.webp`).
- **Why:** emphasis is relative. When everything is teal, nothing is.

### Quiet the normal, make exceptions loud

- **When:** dashboards, maps and lists of things with states.
- **How:**
  - draw the normal state in neutral or tint tokens, and save saturated color for exceptions;
  - hatch whatever is unavailable;
  - add a legend;
  - open on the view that shows problems.
- **Example:** the map in Fleet drew the normal state in saturated teal, and problems got thin outlines. Reversed, the problems jump out (`assets/examples/fleet.webp`).
- **Why:** an at-a-glance view exists to show exceptions.

### Repeated things recede

- **When:** something appears on every row, card or section.
- **How:**
  - repeated actions become quiet icon buttons with tooltips, or move into a ⋯ menu;
  - repeated tags become one line of tertiary text;
  - repeated eyebrows go.
- **Example:** in Fleet, the ACKNOWLEDGE button on every alert became a quiet check icon.
- **Why:** repetition multiplies weight, so what's on every row should be the lightest thing on it.

### Put the claim on the number

- **When:** you're about to add a badge or a sentence that comments on a value, like "Faster", "Cheaper" or "Over budget".
- **How:**
  - emphasize the value itself (`text-success` or `text-warning` plus a small icon);
  - add a tooltip that quantifies it ("41 tok/s faster than Llama 3.1 70B").
- **Example:** in Playground, a row of three "winner" badges became checkmarks on the winning numbers.
- **Why:** a claim belongs next to its evidence. A badge is one more thing to read.

## Hold it together

### One surface language

- **When:** a screen has more than one kind of box.
- **How:**
  - group with spacing and headings first;
  - use one Material style for grouped controls (`Material outlined`);
  - show collections as lists with hairlines;
  - keep elevation for things that float.
- **Example:** the plan screen in Proof used too many kinds of box at once. It had raised cards, outlined cards, the Table's surface, choice tiles and an amber banner. Switching to two outlined panels and hairline lists calmed it (`assets/examples/proof.webp`).
- **Why:** every box is another edge to read.

### Stable controls

- **When:** a control changes state. Examples are play and stop, save and saving, or follow and following.
- **How:**
  - keep the same variant and a fixed width, and swap only the icon and label;
  - make the numbers tabular;
  - reserve the space messages will need.
- **Example:** the Play button in Pulse was teal and its Stop was white, so the control seemed to become a different one and the layout jumped.
- **Why:** people find controls by position and color. If those change, they hunt.

### Design each size

- **When:** always. Check 1440 and 390, plus any size the request names.
- **How, on desktop:**
  - use the width with two columns, a list beside its detail, or content beside a sticky side column
  - avoid a stretched phone column or a page with a void on one side.
- **How, on a phone:**
  - the thing people came for sits on the first screen, with nothing above it but the answer;
  - secondary controls go in a disclosure or a sheet;
  - tables become list rows;
  - the main action goes in a sticky bottom bar.
- **Examples:**
  - Pulse's transport filled the first phone screen. The grid is the instrument, so the grid went first.
  - The skill-only Sprout left half the desktop empty.
- **Why:** each size is a different situation. Each needs its own design.

## Bring it to life

### One signature moment

- **When:** once per product, where it's warranted.
- **How:**
  - tie it to the heartbeat or the biggest win. Examples:
    - the trace sweeping in once on load;
    - the logo lighting one square per beat;
    - a row settling when a plant is watered;
    - a secret revealed exactly once;
  - keep it at 900ms or less, transform and opacity only, once, and off under reduced motion.
- **Example:** the trace in Kiln sweeps in chip by chip when the page loads. Pulse's logo lights one square per beat.
- **Why:** one deliberate moment makes a product feel cared for. Motion everywhere makes it feel cheap.

### First-run and empty states that invite

- **When:** a collection can be empty, which also means every first run.
- **How:**
  - draw an outline of what will live here;
  - offer one action that fills it;
  - when the product takes inputs, give examples to start from. Never fill it with fake records.
- **Example:** the empty chat in Playground offers four example prompts as clickable cards, with no instructions.
- **Why:** the empty state is often the first impression.
