# Critique

Taste is mostly seeing. A rule only helps if you notice the situation it covers, and the builder of a screen sees what they meant to build. This routine is how the lab apps were reviewed. Every round asked the same questions in the same order.

## When, and who

- **When:** after the first working build and your own check against [before round 1](#before-round-1), and again after every round of fixes.
  - New screens get at least two rounds, and two or three is usual.
  - Ideas belong in rounds 1 and 2. From round 3, a reviewer looks only for problems a user would hit, and puts any new idea on one "Later" line.
  - A round with no "must" points is the last review: fix its "should" points yourself, then stop. Without that rule, fresh reviewers find new "should" points forever.
  - Stop after round 5, even with a must left. Fix its musts, check the fixes yourself, and list what's left when you report back. On a big app, every fresh reviewer finds one more small problem. In the lab, a restaurant app's rounds 6 to 10 found one each, and each round took about half an hour.
- **Who:** a fresh reviewer beats self-review.
  - If you can start a subagent, give it the [reviewer brief](#reviewer-brief) below. It should see screenshots, not code.
  - If you can't, review as if someone else built it. Don't explain or defend. Only look. Then open every form and dialog at phone size, and check that you can see and reach every field and button: a review done alone in the lab missed a phone form whose submit button was cut off.
- **The decisions list** goes to every reviewer. Write down:
  - the choices you made on purpose ("no toast on Today, because the row shows Undo") and the component limits you hit ("Sheet is always full height");
  - what each mark means ("hatch means unavailable") and how each number is defined ("pace is pages per reading night over the last 30 nights");
  - after each round, a line for each point it decided, with the round ("late gauge: amber ticks past the end, round 3").

  A reviewer reopens a decided line only for a "must", and names its round. _Why: fresh reviewers reverse each other's taste calls, even from two rounds back._

## Shoot

Shoot every page, every feature in the request, and the states that matter: a dialog or sheet open, empty, error, a long list, and the moment after each key action (saved, logged, undone, deleted). Make those states reachable by URL (`?state=empty`, `?open=new`), so they can be shot and reviewed without clicking through. Shoot any size the request names too, like a tablet (`--sizes 1440x900,1180x820,390x844`).

```bash
node <skill dir>/scripts/screenshot.mjs http://localhost:5173/ http://localhost:5173/settings --review --out screens/round-1
node <skill dir>/scripts/screenshot.mjs http://localhost:5173/ --actions '[{"click":"text=New project"},{"wait":300}]' --name new-project --review --out screens/round-1
```

`--review` adds three views:

- **The contact sheet** puts every page and size side by side, so you can flip between pages.
- **The squint view** is blurred and gray. It shows what reads first.
- **The color view** turns everything gray except saturated color. It shows where color is spent.

The script also prints what's easy to measure and easy to miss. Findings (✗) are mistakes to fix. They include overlapping text, labels cut off at a drawing's edge and controls cut off by a container that doesn't scroll. Wrapped `label-*` text and sideways scrolling are findings too. Review notes (·) need judgment:

- page edges that move between pages;
- more than four type sizes above 14px;
- more than one accent-filled button in view;
- danger fills outside a confirmation;
- a lopsided empty width;
- empty bands inside panels;
- small tap targets on phones;
- controls that spill out of the group around them;
- a dialog's main button below the fold of its scrolling content.

## Before round 1

Every first review of the lab's skill-built apps found the same problems, most of them breaking rules the skill already states. Check your own screenshots for them before you ask anyone else to look:

1. **Numbers.** Recompute three figures from the screens. Do totals add up, and does each figure match wherever it appears?
2. **Empty space.** Look for voids at 1440, and for empty bands inside panels or a mostly blank `Sheet`.
3. **Phones.** Look for names cut off and hero numbers that wrap. Look for the core content pushed below the first screen by whatever sits above it, whether that's a drawing, a summary or the filters.
4. **Repeats.** Look for a fact said twice, or a line under the title that repeats the page.
5. **Meanings.** No color, pattern or mark does two jobs.
6. **Loudness.** The exceptions are louder than the normal state. A near-black fill is often what's wrong.
7. **The answer** comes first, and it's the largest thing.
8. **Drawings.** Labels sit inside the plot without colliding, and lines stop at its edge. Different values look different.
9. **Empty states** invite. They don't explain the UI or scold.
10. **Forms** preview their result.
11. **Scope.** Everything the person asked for is there, and nothing is a placeholder: no invented data, and no buttons or sections that do nothing.

## Calibrate

Before judging, look at the four images in `assets/examples/`. Each one is the same app before and after two rounds of this critique. Your screens should look like the "after" side in finish and care, not in layout. Products like Linear, Vercel's dashboard and Stripe set the same bar.

## The questions, in order

Ask each one of every screen. The examples are real findings from the lab.

1. **First glance (two seconds).** What is this, and does it look designed for _this_ product or like a template?
   - A template smell looks like pill → headline → stats strip → three feature cards → FAQ.
2. **What is it for?** What does the person open this screen to learn or do, and is that first and largest?
   - Proof's answer (when to start, when bread is ready) sat under the sliders.
3. **Squint (squint view).** What reads first, second and third? Is the loudest thing the most important?
   - Fleet's map: the normal state was the loudest thing on the page.
4. **Color (color view).** Where is color spent, and is there one accent focal point per region? Does each color mean exactly one thing?
   - Green "Stopped". Ratings in red, amber and green. Teal on every title.
5. **Count the shouting.** Filled buttons, badges, uppercase labels and borders, per region. More than one shout per region?
   - Kiln's hero had three action styles. Fleet's header had red and amber fills.
6. **Count the boxes.** How many surface styles, how much nesting? Are panels stretched to a neighbour's height, with empty bands inside?
   - A screen with six surface styles. A terminal with 120px of nothing.
7. **What repeats, and what's said twice?** Look for what sits on every row or section and could recede. Look for facts shown in two places, actions with two controls and things with two names.
   - ACKNOWLEDGE on every alert. A stats strip repeating the sections below it. "This week" on one page and "Coming up" on another.
8. **The design pass.** This is where design ideas come from, so don't skip it. For each "no", propose one specific way to show what's already there better (see [moves.md](moves.md)). An idea that adds a feature goes on the "Suggestions" line instead:
   - Is there a hero, and does it get the size?
   - Is the data drawn: the one thing you'd sketch to explain it?
   - Is the heartbeat visible?
   - Does every item have an identity?
   - Does it borrow what the best of its genre do?
   - Does the main action land with one moment of motion?
9. **Width and phone.** At 1440, is the space used on purpose, or is there a void on one side? Do long rows push a name and its status far apart? At 390, is the core object on the first screen? Is anything cut, cramped or out of thumb reach? Does anything depend on hover or a tooltip, which touch doesn't have?
10. **Flip (contact sheet).** Do the pages share edges, title position, header style and surface style?
11. **Change the state.** Empty, loading, error, long text, success, a destructive action, play and stop. What jumps, flashes or changes identity, and what does the screen look like right after each action?
12. **Check the numbers.** Do totals add up, do forecasts and dates follow from the data, are units right, and does the same figure match wherever it appears? Drawings make wrong numbers look certain.
13. **Themes.** Put light and dark side by side. Does anything vanish, turn muddy or turn into a slab of color?
14. **Details.**
    - Count the type sizes above 14px (four at most).
    - Look for wrapping `label-*` text, mono used for prose, numbers that aren't tabular, missing units.
    - Look for copy that sells or explains itself, and template tells: two-fragment headings, eyebrows everywhere, numbered sections.

## Write it down

Use this format. It forces specifics.

```markdown
Keep: <3–6 things that work and must survive the next round>

1. **<The change, in a few words>** (must | should | polish)
   - What I see: <specific, and where>
   - Change: <concrete, in Vesper terms: component, variant, token>
   - Why: <the principle, in one sentence>
2. …

Suggestions: <features the person might want, for them to decide>
```

- **Round 1** has 8 to 15 points ordered by impact. At least two of them are design ideas from the design pass, not fixes.
- **Suggestions:** a feature the request doesn't include is never a numbered point. Put it on the "Suggestions" line, and the builder passes it to the person instead of building it.
- **Later rounds:** start by checking the previous round's points (landed, half-done, not done). Then list only new problems, with no minimum. From round 3, put any new idea on one "Later" line.
- **Severity:** "must" is something a user would notice or trip over, "should" makes it clearly better, "polish" is detail. An idea is a "should" unless it fixes a must-level problem. So is a disagreement with a rule in the decisions list, unless the rule breaks something a user would hit.
- **No inflation:** don't praise what's merely correct, and name template tells plainly.
- **What happens next:** fix every point, or decide not to and add it to the decisions list with a reason you could defend to the reviewer.
  - A "Change" is one way to meet its "Why". If you meet it another way, write that down.
  - Fix each point at both sizes and in both themes, and check all four shots before the next round. Most late problems in the lab were caused by the previous round's fixes, like a new line of copy with a wrong number, or a label that now collides.
  - Then reshoot into a new folder, compare the contact sheets, and run the next round.

## Reviewer brief

When you can start a subagent, brief it like this (fill in the angle brackets):

```text
You are a demanding product designer reviewing <app>, <one line: what it is and who it's for>.
You didn't build it, and nothing you say will hurt anyone. The bar is the "after" side
of the images in <skill dir>/assets/examples/, and products like Linear and Vercel's dashboard.

What the person asked for: <paste the request>
The builder's notes: <paste the answers from the understanding step>
Round: <1, 2, 3…>
Decisions, and what earlier rounds decided (reopen one only for a must, and name its round):
<paste the decisions list>
The previous round's critique, if any: <paste it, or "none">

1. Read <skill dir>/references/critique.md and <skill dir>/references/moves.md.
2. Look at the contact sheet in <screens dir> first, then the squint and color
   views, then these key screenshots: <list up to 20 files>. Open others when you
   need them. Read the review notes in <screens dir>/notes.txt if they're there.
3. Write the critique in the format from critique.md. In round 1: a keep list, then
   8 to 15 numbered points ordered by impact, at least two of them design ideas for
   what's already there. In a later round: first say which of the previous points
   landed, then list only new problems, with no minimum. From round 3, look only for
   problems a user would hit, and put any new idea on one "Later" line. Features the
   request doesn't include go on the "Suggestions" line, never in the points.

End with one line: "Musts: N".

Don't read or change code. Reply with the critique only.
```

The script saves its findings and review notes to `notes.txt` in the folder of shots, for the reviewer.

## An example

This excerpt shows three points from the first critique of Pulse, a drum machine:

```markdown
Keep: the beat grouping, the track colors, the oscilloscope, the keyboard map, the dark theme.

1. **Make the playhead the heartbeat** (must)
   - What I see: the only moving thing is a tiny red dot above the step numbers.
   - Change: a full-height band (`tint-neutral-200`) across all tracks on the current step, the step number in `text-accent`, and pads that fire as it passes (scale 1 → 1.04 → 1, 120ms).
   - Why: the moving playhead is what makes a pattern legible, and red means error.
2. **A stable transport button** (must)
   - What I see: Play is teal and Stop turns white, so the control looks like it changed.
   - Change: one variant, a fixed width, swap only the icon and label; `scale(0.97)` on press.
   - Why: a state change shouldn't look like a different control.
3. **Tempo is the transport's hero number** (should)
   - What I see: the tempo is a small value beside a slider.
   - Change: BPM in `heading-lg` with `tabular-nums`, like a hardware readout, and Tap beside it.
   - Why: a drum machine's tempo display is iconic, and contrast in scale makes the transport readable.
```
