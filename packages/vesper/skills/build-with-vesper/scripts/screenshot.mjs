#!/usr/bin/env node
// Screenshots pages in light and dark, at desktop and phone sizes, and checks
// the rendered result for common Vesper design mistakes. Its review option also
// makes views that help you see the design the way a reviewer does: a squint
// view, a color view and a contact sheet of every page.
//
// usage: `node screenshot.mjs <url> [<url> ...] [options]`. Run it without a
// URL to print the options.
//
// Needs the Playwright package, found from the folder you run it in (your app)
// or from this script's folder. CHROME_PATH picks a Chrome/Chromium binary in
// place of Playwright's own browser download. The package is still needed.
// build-with-vesper skill script: run it from your app's folder by its path in
// the skill folder. Don't copy it into apps.
import {
  appendFileSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const BOOLEAN = new Set(["full", "squint", "color", "sheet", "review"]);
const urls = [];
const flags = {};
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  const arg = argv[i];
  if (!arg.startsWith("--")) {
    urls.push(arg);
    continue;
  }
  const name = arg.slice(2);
  const next = argv[i + 1];
  if (BOOLEAN.has(name) || next === undefined || next.startsWith("--")) {
    flags[name] = true;
  } else {
    flags[name] = next;
    i++;
  }
}

if (!urls.length) {
  console.error(`usage: node screenshot.mjs <url> [<url> ...] [options]

  --out <dir>        where to save the shots (default: screenshots)
  --name <prefix>    file name prefix (default: page). With one URL, the files
                     are named by the prefix alone; with several, the prefix
                     and each URL's path
  --sizes <list>     viewport sizes (default: 1440x900,390x844)
  --themes <list>    Vesper themes (default: light,dark)
  --full             capture the full page instead of the viewport
  --wait <ms>        extra wait after load (default: 800)
  --actions <json>   steps to run before each shot, e.g.
                     '[{"click":"text=\\"Deploy\\""},{"wait":300}]'
                     (click, hover, focus, fill [selector, text], press, wait, scroll)
                     The steps run on every URL of the run, so shoot each
                     after-action state in its own run, with its own --name.
                     Selectors are Playwright's: text="Water" matches exactly
                     (text=Water also matches "Watering"). With a dialog open,
                     a match inside it wins; otherwise the first visible one.

  --review           all of the views below
  --squint           also save a blurred grayscale view: what reads first?
  --color            also save a view with only saturated color left: where is color spent?
  --sheet            also save one contact sheet of every shot, to compare pages

Pass several URLs to compare pages: the script reports page edges and titles
that move between them.`);
  process.exit(1);
}

// Playwright is looked up from the folder you run the script in (usually your
// app), then from this script's folder. The skill can live anywhere.
const playwrightPath = [join(process.cwd(), "noop.js"), import.meta.url]
  .map((base) => {
    try {
      return createRequire(base).resolve("playwright");
    } catch {
      return null;
    }
  })
  .find(Boolean);
// (require.resolve finds Playwright's CommonJS entry, whose exports sit on default)
const playwright = playwrightPath
  ? await import(pathToFileURL(playwrightPath).href)
  : {};
const chromium = playwright.chromium ?? playwright.default?.chromium;
if (!chromium) {
  console.error(
    "Playwright isn't installed. Add it to your app as a dev dependency with your package manager, then run: npx playwright install chromium",
  );
  process.exit(1);
}

const option = (name, fallback) => flags[name] ?? fallback;
const out = resolve(option("out", "screenshots"));
const prefix = option("name", "page");
const sizes = String(option("sizes", "1440x900,390x844")).split(",");
const themes = String(option("themes", "light,dark")).split(",");
const wait = Number(option("wait", 800));
const full = flags.full === true;
const actions = JSON.parse(option("actions", "[]"));
const squint = flags.squint === true || flags.review === true;
const colorView = flags.color === true || flags.review === true;
const sheet = flags.sheet === true || flags.review === true;
mkdirSync(out, { recursive: true });

// everything the script prints also goes to notes.txt in the output folder,
// for a reviewer (each run adds its own section)
const transcript = [`--- ${urls.join(" ")}`];
const print = console.log;
console.log = (...parts) => {
  transcript.push(parts.join(" "));
  print(...parts);
};

// this standalone script reads CHROME_PATH at runtime, so turbo never hashes it
// oxlint-disable-next-line turbo/no-undeclared-env-vars
const chromePath = process.env.CHROME_PATH;
const browser = await chromium
  .launch(chromePath ? { executablePath: chromePath } : {})
  .catch(() => chromium.launch({ channel: "chrome" }))
  .catch((error) => {
    console.error(
      `Couldn't start Chromium (${error.message.split("\n")[0]}). Run: npx playwright install chromium`,
    );
    process.exit(1);
  });

/** A short file-name-safe name for a URL: `/#/plan` → `plan`, `/` → `home`. */
function slugOf(url) {
  const { pathname, search, hash } = new URL(url);
  const slug = `${pathname}${search}${hash}`
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
  return slug.slice(0, 48).replace(/-+$/, "") || "home";
}

// file names for this run's URLs: two URLs that shorten to the same name
// (long query strings) get a number, so no shot overwrites another
const names = new Map();
for (const url of urls) {
  const base = slugOf(url);
  let candidate = base;
  for (let n = 2; [...names.values()].includes(candidate); n++)
    candidate = `${base}-${n}`;
  names.set(url, candidate);
}

// runs in the page: checks that need the rendered result
// (inspect() runs in the page as a string, so its helpers can't live outside it)
function inspect() {
  const findings = [];
  // possible problems that depend on context, for a person to judge
  const notes = [];
  const round = Math.round;

  // oxlint-disable-next-line unicorn/consistent-function-scoping
  const shown = (el) => {
    const box = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    return (
      box.width > 0 &&
      box.height > 0 &&
      style.visibility !== "hidden" &&
      Number(style.opacity) > 0.05
    );
  };
  // oxlint-disable-next-line unicorn/consistent-function-scoping
  const inView = (box) =>
    box.bottom > 0 &&
    box.top < innerHeight &&
    box.right > 0 &&
    box.left < innerWidth;
  // shortens text at a word boundary, so "1 day early" never reads "1 da"
  // oxlint-disable-next-line unicorn/consistent-function-scoping
  const clip = (text, max) => {
    const flat = text.replace(/\s+/g, " ").trim();
    if (flat.length <= max) return flat;
    const cut = flat.slice(0, max);
    const space = cut.lastIndexOf(" ");
    return `${(space > max / 2 ? cut.slice(0, space) : cut).trimEnd()}…`;
  };
  const labelOf = (el) =>
    clip(el.getAttribute("aria-label") || el.textContent || el.tagName, 32);
  // something a person reads or uses: text, media, a control
  // oxlint-disable-next-line unicorn/consistent-function-scoping
  const isContent = (el) => {
    if (el.closest("svg") && el.tagName.toLowerCase() !== "svg") return false;
    // visually hidden helpers (sr-only, skip links) aren't content
    const box = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    if (
      box.width < 2 ||
      box.height < 2 ||
      (style.clip !== "auto" && style.clip !== "") ||
      (style.clipPath !== "none" && style.clipPath !== "") ||
      el.closest(".sr-only")
    )
      return false;
    if (
      /^(IMG|SVG|CANVAS|VIDEO|INPUT|SELECT|TEXTAREA|BUTTON)$/i.test(el.tagName)
    )
      return true;
    if (el.getAttribute("role") === "img") return true;
    return [...el.childNodes].some(
      (node) => node.nodeType === 3 && node.textContent.trim(),
    );
  };

  // ── setup ────────────────────────────────────────────────────────────────
  const loaded = [...document.fonts]
    .filter((face) => face.status === "loaded")
    .map((face) => face.family.replaceAll('"', ""));
  // declared is enough: web fonts load lazily, when text first needs them
  const declared = [...document.fonts].map((face) =>
    face.family.replaceAll('"', ""),
  );
  if (!declared.includes("Inter Tight"))
    findings.push(
      "Inter Tight isn't loaded: Vesper only ships the font stack, so load the font (see assets/head.html)",
    );

  const root = getComputedStyle(document.documentElement);
  const body = getComputedStyle(document.body);
  const theme = document.documentElement.getAttribute("data-vesper-theme");
  const page =
    body.backgroundColor === "rgba(0, 0, 0, 0)"
      ? root.backgroundColor
      : body.backgroundColor;
  const channels = page.match(/[\d.]+/g)?.map(Number) ?? [255, 255, 255, 0];
  const transparent = channels.length === 4 && channels[3] === 0;
  const light = (channels[0] + channels[1] + channels[2]) / 3 > 128;
  const wantDark =
    theme === "dark" ||
    (theme !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
  if (transparent || light === wantDark)
    findings.push(
      `the page background (${page}) doesn't follow the ${wantDark ? "dark" : "light"} theme: set body { background: var(--vesper-color-background-primary) } (see assets/base.css)`,
    );
  if (!root.colorScheme.includes(wantDark ? "dark" : "light"))
    findings.push(
      `color-scheme is "${root.colorScheme}", so native controls and scrollbars won't match the theme`,
    );

  const overflow = document.documentElement.scrollWidth - innerWidth;
  if (overflow > 1) {
    const culprits = [...document.body.querySelectorAll("*")]
      .filter((el) => {
        const box = el.getBoundingClientRect();
        return box.width > 0 && box.right > innerWidth + 1;
      })
      .slice(0, 3)
      .map(
        (el) =>
          el.tagName.toLowerCase() +
          (el.className && typeof el.className === "string"
            ? `.${el.className.trim().split(/\s+/).slice(0, 2).join(".")}`
            : ""),
      );
    findings.push(
      `the page scrolls sideways by ${overflow}px; widest elements: ${culprits.join(", ")}`,
    );
  }

  // ── type ─────────────────────────────────────────────────────────────────
  // text set with 100% line-height (Vesper's label-* styles, and Table cells and
  // Tooltips, which inherit them) must stay on one line, or its lines touch
  const wrapped = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const el = node.parentElement;
    if (!el || !node.textContent.trim()) continue;
    // visually hidden text (sr-only) wraps by design
    if (
      el.closest('.sr-only, [aria-hidden="true"]') ||
      el.getBoundingClientRect().width < 2
    )
      continue;
    const style = getComputedStyle(el);
    const fontSize = parseFloat(style.fontSize);
    // display and heading sizes are allowed to wrap tightly
    if (fontSize > 18 || !(parseFloat(style.lineHeight) <= fontSize * 1.05))
      continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const tops = [...range.getClientRects()]
      .filter((rect) => rect.width > 1)
      .map((rect) => rect.top)
      .toSorted((a, b) => a - b);
    const lines = tops.filter(
      (top, i) => i === 0 || top - tops[i - 1] > fontSize * 0.5,
    );
    if (lines.length > 1) wrapped.push(el);
  }
  if (wrapped.length)
    findings.push(
      `${wrapped.length} text(s) with 100% line-height (label-* styles, Table cells) wrap onto several lines, so their lines touch: use a copy-* variant or keep them on one line, e.g. "${clip(wrapped[0].textContent, 40)}"`,
    );

  const heavy = [...document.querySelectorAll("body *")].filter(
    (el) =>
      el.childNodes.length &&
      [...el.childNodes].some(
        (node) => node.nodeType === 3 && node.textContent.trim(),
      ) &&
      Number(getComputedStyle(el).fontWeight) >= 600 &&
      // only text you can see (not inside a closed dialog or sheet)
      (el.checkVisibility
        ? el.checkVisibility({ visibilityProperty: true })
        : el.getClientRects().length > 0),
  );
  if (heavy.length) {
    // report the Vesper component it happens in, if any (e.g. CodeBlock's ANSI bold)
    const source = heavy[0]
      .closest('[class*="vesper-"]')
      ?.className.match(/vesper-[a-z-]+/)?.[0];
    findings.push(
      `${heavy.length} element(s) render at weight 600+ (Vesper's bold is 500), e.g. "${clip(heavy[0].textContent, 40)}"${source ? ` inside .${source}` : ""}`,
    );
  }

  // with a modal open, only what's inside it is in front of the person
  const modal = [
    ...document.querySelectorAll(
      "dialog[open], [role=dialog][aria-modal=true], [role=alertdialog]",
    ),
  ].findLast(shown);

  // type sizes above the small UI text, in view (drawing labels aside)
  const sizes = new Set();
  const sizeWalker = document.createTreeWalker(
    modal ?? document.body,
    NodeFilter.SHOW_TEXT,
  );
  while (sizeWalker.nextNode()) {
    const node = sizeWalker.currentNode;
    const el = node.parentElement;
    if (!el || !node.textContent.trim() || el.closest("svg, .sr-only"))
      continue;
    if (
      el.checkVisibility &&
      !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    )
      continue;
    const box = el.getBoundingClientRect();
    if (box.width < 2 || !inView(box)) continue;
    const size = round(parseFloat(getComputedStyle(el).fontSize));
    if (size > 14) sizes.add(size);
  }
  if (sizes.size > 4)
    notes.push(
      `${sizes.size} type sizes above 14px in view (${[...sizes].toSorted((a, b) => b - a).join(", ")}px): three or four, with one hero, read as a hierarchy`,
    );

  // ── emphasis: where the accent and status fills are spent ────────────────
  const probe = document.createElement("div");
  probe.style.cssText = "position:absolute;visibility:hidden";
  document.body.append(probe);
  const fillOf = (token) => {
    probe.style.backgroundColor = `var(${token})`;
    return getComputedStyle(probe).backgroundColor;
  };
  const accent = fillOf("--vesper-color-background-accent-base");
  const danger = fillOf("--vesper-color-background-error-base");
  const warning = fillOf("--vesper-color-background-warning-base");
  probe.remove();

  const inViewport = [...(modal ?? document.body).querySelectorAll("*")].filter(
    (el) =>
      shown(el) &&
      inView(el.getBoundingClientRect()) &&
      !el.closest('[inert], [aria-hidden="true"]'),
  );
  // oxlint-disable-next-line unicorn/consistent-function-scoping
  const isAction = (el) =>
    el.matches("button, a[href], [role=button], [role=link]");
  const accentButtons = inViewport.filter(
    (el) => isAction(el) && getComputedStyle(el).backgroundColor === accent,
  );
  if (accentButtons.length > 1)
    notes.push(
      `${accentButtons.length} accent-filled buttons in view (${accentButtons.map(labelOf).join(", ")}): keep one primary per region`,
    );
  const alarmButtons = inViewport.filter((el) => {
    const fill = getComputedStyle(el).backgroundColor;
    return (
      isAction(el) &&
      (fill === danger || fill === warning) &&
      el.textContent.trim() !== "" &&
      !el.closest("dialog[open], [role=dialog], [role=alertdialog]")
    );
  });
  if (alarmButtons.length)
    notes.push(
      `danger- or warning-filled buttons outside a confirmation (${alarmButtons.map(labelOf).join(", ")}): keep these fills for the moment of commitment, inside the confirming dialog`,
    );

  // ── collisions: text on top of text, and labels cut off by a drawing ─────
  // only compare text in the same layer: a sticky bar or toast covers the
  // page by design
  // oxlint-disable-next-line unicorn/consistent-function-scoping
  const ancestorsOf = function* (el) {
    for (
      let node = el;
      node && node !== document.body;
      node = node.parentElement
    )
      yield node;
  };
  // oxlint-disable-next-line unicorn/consistent-function-scoping
  const layerOf = (el) => {
    for (
      let node = el;
      node && node !== document.body;
      node = node.parentElement
    ) {
      if (node.matches("[data-base-ui-portal] > *")) return node;
      const style = getComputedStyle(node);
      if (style.position === "fixed" || style.position === "sticky")
        return node;
      if (style.position === "absolute" && Number(style.zIndex) > 0)
        return node;
    }
    return null;
  };
  // oxlint-disable-next-line unicorn/consistent-function-scoping
  const opacityOf = (el) => {
    let value = 1;
    for (let node = el; node; node = node.parentElement)
      value *= Number(getComputedStyle(node).opacity);
    return value;
  };
  // the part of a text box that its element and its ancestors let show
  // (truncated text, scrolling lists, SVGs)
  // oxlint-disable-next-line unicorn/consistent-function-scoping
  const visiblePart = (el, box) => {
    let { left, top, right, bottom } = box;
    for (
      let node = el;
      node && node !== document.documentElement;
      node = node.parentElement
    ) {
      const style = getComputedStyle(node);
      const frame = node.getBoundingClientRect();
      if (style.overflowX !== "visible") {
        left = Math.max(left, frame.left);
        right = Math.min(right, frame.right);
      }
      if (style.overflowY !== "visible") {
        top = Math.max(top, frame.top);
        bottom = Math.min(bottom, frame.bottom);
      }
    }
    return { left, top, right, bottom };
  };
  const texts = [];
  const textWalker = document.createTreeWalker(
    modal ?? document.body,
    NodeFilter.SHOW_TEXT,
  );
  while (textWalker.nextNode()) {
    const node = textWalker.currentNode;
    const el = node.parentElement;
    if (!el || !node.textContent.trim()) continue;
    if (el.closest(".sr-only, script, style, noscript, template, [inert]"))
      continue;
    if (
      el.checkVisibility &&
      !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    )
      continue;
    // visually hidden text (sr-only, including responsive variants)
    if (
      [...ancestorsOf(el)].some((node) => {
        const style = getComputedStyle(node);
        return (
          (style.clip !== "auto" && style.clip !== "") ||
          (style.clipPath !== "none" && style.clipPath !== "")
        );
      })
    )
      continue;
    if (opacityOf(el) < 0.3) continue;
    const inSvg = el.closest("svg") !== null;
    const range = document.createRange();
    range.selectNodeContents(node);
    const lines = inSvg
      ? [el.getBoundingClientRect()]
      : [...range.getClientRects()];
    const layer = layerOf(el);
    for (const line of lines) {
      if (line.width < 2 || line.height < 2) continue;
      // trim each line box to the core of its glyphs, so text that only
      // touches its neighbour doesn't count
      const inset = line.height * 0.2;
      const box = visiblePart(el, {
        left: line.left + 1,
        right: line.right - 1,
        top: line.top + inset,
        bottom: line.bottom - inset,
      });
      if (box.right - box.left < 2 || box.bottom - box.top < 2) continue;
      texts.push({ el, node, box, layer });
    }
  }
  texts.sort((a, b) => a.box.top - b.box.top);
  const collisions = new Map();
  for (const [i, a] of texts.entries()) {
    for (const b of texts.slice(i + 1)) {
      if (b.box.top >= a.box.bottom) break;
      if (a.node === b.node || a.layer !== b.layer) continue;
      if (b.box.left < a.box.right && a.box.left < b.box.right) {
        const pair = [a.node, b.node];
        collisions.set(
          pair.map((node) => node.textContent).join("\u0000"),
          pair,
        );
      }
    }
  }
  const quote = (node) => `"${clip(node.textContent, 28)}"`;
  if (collisions.size) {
    const examples = [...collisions.values()]
      .slice(0, 3)
      .map(([a, b]) => `${quote(a)} on ${quote(b)}`);
    findings.push(
      `${collisions.size} place(s) where text overlaps other text (${examples.join(", ")}): move labels apart, put one on the other side of the line, or drop one`,
    );
  }
  const cut = [...(modal ?? document.body).querySelectorAll("svg text")].filter(
    (el) => {
      if (
        el.checkVisibility &&
        !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })
      )
        return false;
      const box = el.getBoundingClientRect();
      const svg = el.ownerSVGElement;
      if (!svg || box.width < 2 || getComputedStyle(svg).overflow === "visible")
        return false;
      const frame = svg.getBoundingClientRect();
      const slack = box.height * 0.3;
      return (
        box.left < frame.left - 1 ||
        box.right > frame.right + 1 ||
        box.top < frame.top - slack ||
        box.bottom > frame.bottom + slack
      );
    },
  );
  if (cut.length)
    findings.push(
      `${cut.length} SVG label(s) run past the edge of their drawing and get cut off (${cut
        .slice(0, 3)
        .map((el) => quote(el))
        .join(
          ", ",
        )}): anchor end labels inward (text-anchor="end" at the right edge), or leave room in the viewBox`,
    );

  // ── reach: controls cut off by a container that doesn't scroll ───────────
  // (Vesper's Modal content doesn't scroll. A tall form in one loses its last
  // fields and buttons, and a segmented control loses the option that doesn't fit)
  const controls = [
    ...(modal ?? document.body).querySelectorAll(
      "a[href], button, input, select, textarea, [role=button], [role=radio], [role=tab], [role=switch], [role=checkbox]",
    ),
  ].filter(
    (el) => shown(el) && !el.closest('.sr-only, [aria-hidden="true"], [inert]'),
  );
  // side borders or a fill draw a frame; a divider above or below doesn't
  // oxlint-disable-next-line unicorn/consistent-function-scoping
  const framed = (node) => {
    const style = getComputedStyle(node);
    const sides = ["Right", "Left"].every(
      (side) =>
        parseFloat(style[`border${side}Width`]) > 0 &&
        style[`border${side}Style`] !== "none",
    );
    return sides || style.backgroundColor !== "rgba(0, 0, 0, 0)";
  };
  // measure a field by its frame. Vesper's inputs draw the box around a bare
  // <input>, which can be taller than the box and clipped by it
  const frameOf = (el) => {
    if (!el.matches("input, select, textarea")) return el;
    let node = el.parentElement;
    for (let depth = 0; node && depth < 2; depth++, node = node.parentElement)
      if (framed(node)) return node;
    return el;
  };
  const cutOff = controls.filter((el) => {
    const target = frameOf(el);
    const box = target.getBoundingClientRect();
    if (box.width < 2 || box.height < 2) return false;
    let { left, top, right, bottom } = box;
    for (
      let node = target.parentElement;
      node && node !== document.body;
      node = node.parentElement
    ) {
      const style = getComputedStyle(node);
      // a scrolling container can bring the control into view
      if (/auto|scroll/.test(style.overflowX + style.overflowY)) return false;
      const frame = node.getBoundingClientRect();
      if (style.overflowX !== "visible") {
        left = Math.max(left, frame.left);
        right = Math.min(right, frame.right);
      }
      if (style.overflowY !== "visible") {
        top = Math.max(top, frame.top);
        bottom = Math.min(bottom, frame.bottom);
      }
    }
    // in a dialog or a fixed bar, the edge of the screen cuts too
    if ((modal && modal.contains(target)) || layerOf(target)) {
      left = Math.max(left, 0);
      top = Math.max(top, 0);
      right = Math.min(right, innerWidth);
      bottom = Math.min(bottom, innerHeight);
    }
    const width = right - left;
    const height = bottom - top;
    // fully hidden is usually on purpose (a collapsed panel); partly hidden
    // isn't, unless it's a sliver (inputs sit a few pixels inside their frame)
    if (width <= 0 || height <= 0) return false;
    const hidden = Math.max(box.width - width, box.height - height);
    return hidden > Math.max(6, Math.min(box.width, box.height) * 0.2);
  });
  if (cutOff.length)
    findings.push(
      `${cutOff.length} control(s) are partly cut off by a container that doesn't scroll (${cutOff
        .slice(0, 3)
        .map((el) => `"${labelOf(el)}"`)
        .join(
          ", ",
        )}): give them room, let the container scroll, or move a long form from a Modal to a Sheet`,
    );
  // a control that spills out of the group that draws its frame, like a
  // segmented control that's wider than its border
  const spills = controls.filter((el) => {
    const box = el.getBoundingClientRect();
    if (!inView(box) || /absolute|fixed/.test(getComputedStyle(el).position))
      return false;
    let node = el.parentElement;
    for (let depth = 0; node && depth < 3; depth++, node = node.parentElement) {
      const style = getComputedStyle(node);
      if (/auto|scroll/.test(style.overflowX)) return false;
      if (framed(node)) break;
    }
    if (!node || node === document.body || node.matches("main, [role=main]"))
      return false;
    const frame = node.getBoundingClientRect();
    // a negative margin bleeds a row's hover area out on purpose
    const style = getComputedStyle(el);
    const bleedLeft = Math.max(0, -parseFloat(style.marginLeft));
    const bleedRight = Math.max(0, -parseFloat(style.marginRight));
    return (
      box.right > frame.right + bleedRight + 4 ||
      box.left < frame.left - bleedLeft - 4
    );
  });
  if (spills.length)
    notes.push(
      `${spills.length} control(s) spill out of the group around them (${spills
        .slice(0, 3)
        .map((el) => `"${labelOf(el)}"`)
        .join(
          ", ",
        )}): make the group fit its options, shorten them, or let them wrap`,
    );
  // in a dialog or sheet whose content scrolls, the main button should stay in
  // view, or people don't see how to finish
  if (modal) {
    const mainButtons = controls.filter(
      (el) =>
        modal.contains(el) &&
        (el.type === "submit" ||
          getComputedStyle(el).backgroundColor === accent),
    );
    const belowFold = mainButtons.filter((el) => {
      const box = el.getBoundingClientRect();
      for (
        let node = el.parentElement;
        node && node !== modal.parentElement;
        node = node.parentElement
      ) {
        if (!/auto|scroll/.test(getComputedStyle(node).overflowY)) continue;
        const frame = node.getBoundingClientRect();
        return box.bottom > Math.min(frame.bottom, innerHeight) + 2;
      }
      return false;
    });
    if (belowFold.length)
      notes.push(
        `the open dialog's main button is below the fold of its scrolling content (${belowFold
          .slice(0, 2)
          .map((el) => `"${labelOf(el)}"`)
          .join(
            ", ",
          )}): pin the button row to the bottom while the form scrolls`,
      );
  }
  // a control whose own label doesn't fit, cut off without an ellipsis
  const clipped = controls.filter((el) => {
    if (!inView(el.getBoundingClientRect()) || !el.textContent.trim())
      return false;
    return [el, ...el.querySelectorAll("*")].some((node) => {
      // only elements that show their own text (screen-reader-only text is
      // clipped on purpose)
      if (
        node.closest(".sr-only") ||
        ![...node.childNodes].some(
          (child) => child.nodeType === 3 && child.textContent.trim(),
        )
      )
        return false;
      const style = getComputedStyle(node);
      return (
        style.overflowX !== "visible" &&
        style.textOverflow !== "ellipsis" &&
        (style.clip === "auto" || style.clip === "") &&
        (style.clipPath === "none" || style.clipPath === "") &&
        node.clientWidth > 1 &&
        node.scrollWidth > node.clientWidth + 1
      );
    });
  });
  if (clipped.length)
    notes.push(
      `${clipped.length} control label(s) don't fit their control and are cut off (${clipped
        .slice(0, 3)
        .map((el) => `"${labelOf(el)}"`)
        .join(", ")}): shorten the label, or let the control grow`,
    );

  // ── balance: unused width and empty bands inside panels ──────────────────
  const main = document.querySelector("main, [role=main]") ?? document.body;
  const mainBox = main.getBoundingClientRect();
  const contentBoxes = inViewport
    .filter((el) => {
      if (!main.contains(el) || !isContent(el)) return false;
      // headers and bars span the width by design, so judge the body; a
      // narrower sticky column (a side panel) is content
      for (let node = el; node && node !== main; node = node.parentElement) {
        const position = getComputedStyle(node).position;
        if (
          (position === "fixed" || position === "sticky") &&
          node.getBoundingClientRect().width >= innerWidth * 0.6
        )
          return false;
      }
      return true;
    })
    .map((el) => el.getBoundingClientRect());
  if (innerWidth >= 1024 && contentBoxes.length) {
    const left = Math.min(...contentBoxes.map((box) => box.left));
    const right = Math.max(...contentBoxes.map((box) => box.right));
    const emptyLeft = left - mainBox.left;
    const emptyRight = mainBox.right - right;
    if (emptyRight - emptyLeft > 200 && emptyRight > mainBox.width * 0.25)
      notes.push(
        `the first screen's content ends at x=${round(right)}, leaving ${round(emptyRight)}px empty on the right (${round(emptyLeft)}px on the left): use the width on purpose, or center the content`,
      );
  }

  const backgroundBehind = (el) => {
    for (let node = el.parentElement; node; node = node.parentElement) {
      const fill = getComputedStyle(node).backgroundColor;
      if (fill !== "rgba(0, 0, 0, 0)") return fill;
    }
    return page;
  };
  const panels = inViewport.filter((el) => {
    const box = el.getBoundingClientRect();
    if (box.width < 240 || box.height < 200) return false;
    // page-level containers and full-height regions (sidebars, app shells) are
    // allowed to end early or keep space in the middle
    if (
      box.width > innerWidth * 0.7 ||
      box.height > innerHeight * 1.5 ||
      box.height >= innerHeight * 0.9
    )
      return false;
    const style = getComputedStyle(el);
    if (style.position === "fixed" || style.position === "sticky") return false;
    const sides = ["Top", "Right", "Bottom", "Left"].filter(
      (side) =>
        parseFloat(style[`border${side}Width`]) > 0 &&
        style[`border${side}Style`] !== "none",
    ).length;
    const fill = style.backgroundColor;
    return (
      sides >= 3 ||
      style.boxShadow !== "none" ||
      (fill !== "rgba(0, 0, 0, 0)" && fill !== backgroundBehind(el))
    );
  });
  const bands = [];
  for (const panel of panels) {
    const box = panel.getBoundingClientRect();
    const style = getComputedStyle(panel);
    const top = box.top + parseFloat(style.paddingTop);
    const bottom = box.bottom - parseFloat(style.paddingBottom);
    const spans = [...panel.querySelectorAll("*")]
      .filter((el) => shown(el) && isContent(el))
      .map((el) => el.getBoundingClientRect())
      .filter((rect) => rect.bottom > top && rect.top < bottom)
      .map((rect) => [Math.max(rect.top, top), Math.min(rect.bottom, bottom)])
      .toSorted((a, b) => a[0] - b[0]);
    if (!spans.length) continue;
    let gap = spans[0][0] - top;
    let reach = spans[0][1];
    for (const [start, end] of spans.slice(1)) {
      gap = Math.max(gap, start - reach);
      reach = Math.max(reach, end);
    }
    gap = Math.max(gap, bottom - reach);
    if (gap > Math.max(120, box.height * 0.35))
      bands.push({ panel, gap, height: box.height });
  }
  // report the innermost panels, largest gaps first
  const innermost = bands.filter(
    ({ panel }) =>
      !bands.some(
        (other) => other.panel !== panel && panel.contains(other.panel),
      ),
  );
  for (const { panel, gap, height } of innermost
    .toSorted((a, b) => b.gap - a.gap)
    .slice(0, 3))
    notes.push(
      `the panel "${labelOf(panel)}" has an empty band of ${round(gap)}px (${round((gap / height) * 100)}% of its height): size it to its content, or fill it on purpose`,
    );

  // ── tap targets on phones ────────────────────────────────────────────────
  if (innerWidth < 600) {
    // a tap target's real size: ask the browser what's hit 11.5px out from the center,
    // which counts ::before/::after hit areas and padding the box doesn't show
    // oxlint-disable-next-line unicorn/consistent-function-scoping
    const reaches = (el) => {
      el.scrollIntoView({ block: "center", inline: "center" });
      const box = el.getBoundingClientRect();
      const x = box.left + box.width / 2;
      const y = box.top + box.height / 2;
      return [
        [x - 11.5, y],
        [x + 11.5, y],
        [x, y - 11.5],
        [x, y + 11.5],
      ].every(([px, py]) => {
        const hit = document.elementFromPoint(px, py);
        return hit !== null && (hit === el || el.contains(hit));
      });
    };
    // a field inside a wrapper that takes its clicks (Vesper's inputs and
    // Combobox) is as big as the wrapper
    // oxlint-disable-next-line unicorn/consistent-function-scoping
    const targetOf = (el) => {
      let target = el;
      if (!el.matches("input, select, textarea")) return target;
      for (
        let node = el.parentElement;
        node && node !== document.body;
        node = node.parentElement
      ) {
        const controls = node.querySelectorAll(
          "a[href], button, input, select, textarea",
        );
        if (controls.length > 1 && !node.matches("label")) break;
        target = node;
        if (node.matches("label, [class*='vesper-']")) break;
      }
      return target;
    };
    // something else (a toast, a sticky bar) covers it right now
    const covered = (el) => {
      const box = el.getBoundingClientRect();
      const hit = document.elementFromPoint(
        box.left + box.width / 2,
        box.top + box.height / 2,
      );
      return hit !== null &&
        hit !== el &&
        !el.contains(hit) &&
        !hit.contains(el)
        ? layerOf(hit) !== layerOf(el)
        : false;
    };
    // oxlint-disable-next-line unicorn/consistent-function-scoping
    const hidden = (el) => {
      const style = getComputedStyle(el);
      const box = el.getBoundingClientRect();
      return (
        box.width <= 1 ||
        box.height <= 1 ||
        style.visibility === "hidden" ||
        (el.checkVisibility &&
          !el.checkVisibility({
            opacityProperty: true,
            visibilityProperty: true,
          })) ||
        (style.clip !== "auto" && style.clip !== "") ||
        (style.clipPath !== "none" && style.clipPath !== "") ||
        el.closest('[aria-hidden="true"], .sr-only') !== null
      );
    };
    const scrolled = new Map();
    const remember = (el) => {
      for (let node = el.parentElement; node; node = node.parentElement)
        if (!scrolled.has(node))
          scrolled.set(node, [node.scrollLeft, node.scrollTop]);
    };
    const [startX, startY] = [scrollX, scrollY];
    // with a modal open, only what's inside it can be tapped
    const small = [
      ...(modal ?? document).querySelectorAll(
        "a[href], button, input, select, textarea, [role=button], [role=tab], [role=switch]",
      ),
    ].filter((el) => {
      if (hidden(el) || el.closest("[inert]")) return false;
      // links inside running text are exempt (WCAG 2.5.8)
      if (
        el.tagName === "A" &&
        [...el.parentElement.childNodes].some(
          (node) =>
            node !== el && node.nodeType === 3 && node.textContent.trim(),
        )
      )
        return false;
      const target = targetOf(el);
      const box = target.getBoundingClientRect();
      if (box.width >= 24 && box.height >= 24) return false;
      remember(target);
      target.scrollIntoView({ block: "center", inline: "center" });
      return !covered(target) && !reaches(target);
    });
    for (const [node, [left, top]] of scrolled) {
      node.scrollLeft = left;
      node.scrollTop = top;
    }
    scrollTo(startX, startY);
    if (small.length) {
      const kinds = {};
      for (const el of small) {
        const kind =
          (typeof el.className === "string" &&
            el.className.match(/(?:^|\s)(vesper-[a-z]+(?:-[a-z]+)*)/)?.[1]) ||
          el.tagName.toLowerCase();
        kinds[kind] = (kinds[kind] || 0) + 1;
      }
      const names = small
        .slice(0, 3)
        .map(
          (el) =>
            `${el.tagName.toLowerCase()} "${clip(el.getAttribute("aria-label") || el.textContent || "", 28)}"`,
        );
      notes.push(
        `${small.length} tap target(s) look smaller than 24×24px (aim for 44px on touch; extend small ones with a ::before hit area): ${Object.entries(
          kinds,
        )
          .map(([kind, n]) => `${n}× ${kind}`)
          .join(", ")}; e.g. ${names.join(", ")}`,
      );
    }
  }

  // ── where the page's edges and title sit, to compare pages ───────────────
  const title = [...document.querySelectorAll("h1")].find(
    (el) => shown(el) && isContent(el),
  );
  let container = null;
  for (
    let el = title?.parentElement;
    el && el !== document.body;
    el = el.parentElement
  ) {
    if (getComputedStyle(el).maxWidth !== "none") {
      container = el;
      break;
    }
  }
  container ??= main;
  const containerBox = container.getBoundingClientRect();
  const containerStyle = getComputedStyle(container);
  const titleBox = title?.getBoundingClientRect();
  // the title's row starts at whatever sits beside it on the same line, like a
  // mark or an avatar, so a page with one doesn't read as a moved edge
  let titleLeft = titleBox?.left;
  for (let node = title, depth = 0; node && depth < 2; depth++) {
    for (const sibling of node.parentElement?.children ?? []) {
      if (sibling === node) continue;
      const box = sibling.getBoundingClientRect();
      if (
        box.width > 0 &&
        box.top < titleBox.bottom &&
        box.bottom > titleBox.top &&
        box.left < titleLeft
      )
        titleLeft = box.left;
    }
    node = node.parentElement;
  }
  const metrics = {
    titleLeft: titleBox ? round(titleLeft) : null,
    titleTop: titleBox ? round(titleBox.top + scrollY) : null,
    contentLeft: round(
      containerBox.left + parseFloat(containerStyle.paddingLeft),
    ),
    contentRight: round(
      containerBox.right - parseFloat(containerStyle.paddingRight),
    ),
  };

  return { findings, notes, metrics, fonts: [...new Set(loaded)] };
}

// runs in a blank page: grays everything but saturated color, and measures how
// much of the screen each hue covers
async function toColorView(dataUrl) {
  const image = new Image();
  image.src = dataUrl;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext("2d");
  context.drawImage(image, 0, 0);
  const frame = context.getImageData(0, 0, canvas.width, canvas.height);
  const pixels = frame.data;
  const hues = {};
  let colored = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    const [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const chroma = max - min;
    // Vesper's stone neutrals have a chroma under ~35; accents and status colors are far above
    if (chroma >= 48) {
      colored++;
      let hue =
        max === r
          ? ((g - b) / chroma) % 6
          : max === g
            ? (b - r) / chroma + 2
            : (r - g) / chroma + 4;
      hue = (hue * 60 + 360) % 360;
      const name =
        hue < 15 || hue >= 345
          ? "red"
          : hue < 40
            ? "orange"
            : hue < 70
              ? "yellow"
              : hue < 160
                ? "green"
                : hue < 200
                  ? "teal/mint"
                  : hue < 240
                    ? "blue"
                    : hue < 290
                      ? "purple"
                      : "pink";
      hues[name] = (hues[name] ?? 0) + 1;
    } else {
      const gray = (0.2126 * r + 0.7152 * g + 0.0722 * b) * 0.6 + 128 * 0.4;
      pixels[i] = pixels[i + 1] = pixels[i + 2] = gray;
    }
  }
  context.putImageData(frame, 0, 0);
  const total = pixels.length / 4;
  return {
    dataUrl: canvas.toDataURL("image/png"),
    coverage: colored / total,
    hues: Object.fromEntries(
      Object.entries(hues).map(([name, count]) => [name, count / total]),
    ),
  };
}

// actions and shots run one at a time on purpose. Each step depends on the
// page state the previous one left. One browser context at a time also keeps
// memory low and the output in order.
// oxlint-disable no-await-in-loop

// the element an action means. With a dialog open, a match inside it comes
// first. Otherwise it's the first visible match, since a layout may render a
// control twice.
async function target(page, selector) {
  const inDialog = page.locator("dialog[open]").locator(selector);
  if (await inDialog.count()) return inDialog.first();
  return page.locator(selector).filter({ visible: true }).first();
}

async function run(page, list) {
  for (const action of list) {
    const [kind, value] = Object.entries(action)[0];
    if (kind === "wait") await page.waitForTimeout(Number(value));
    else if (kind === "press") await page.keyboard.press(value);
    else if (kind === "scroll")
      await page.evaluate((y) => scrollTo(0, y), Number(value));
    else if (kind === "fill")
      await (await target(page, value[0])).fill(value[1], { timeout: 5000 });
    else await (await target(page, value))[kind]({ timeout: 5000 });
  }
}

const writeDataUrl = (file, dataUrl) =>
  writeFileSync(file, Buffer.from(dataUrl.split(",")[1], "base64"));
const percent = (share) =>
  share >= 0.1 ? `${Math.round(share * 100)}%` : `${(share * 100).toFixed(1)}%`;

const processor = colorView ? await browser.newPage() : null;
const shots = [];
const metrics = [];
// review notes are mostly about geometry, the same in every theme: print each once per page and size
const printed = new Set();
let problems = 0;
let reviewNotes = 0;

for (const url of urls) {
  const name = urls.length > 1 ? `${prefix}-${names.get(url)}` : prefix;
  for (const size of sizes) {
    const [width, height] = size.split("x").map(Number);
    for (const [themeIndex, theme] of themes.entries()) {
      const context = await browser.newContext({
        viewport: { width, height },
        colorScheme: theme === "dark" ? "dark" : "light",
        isMobile: width < 600,
        hasTouch: width < 600,
      });
      await context.addInitScript((value) => {
        try {
          localStorage.setItem("vesper-theme", value);
        } catch {}
        const apply = () =>
          document.documentElement?.setAttribute("data-vesper-theme", value);
        apply();
        document.addEventListener("readystatechange", apply, { once: true });
      }, theme);
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (error) =>
        errors.push(String(error).split("\n")[0]),
      );
      page.on("console", (message) => {
        if (message.type() === "error")
          errors.push(message.text().slice(0, 200));
      });
      const load = async () => {
        await page.goto(url, { waitUntil: "networkidle" });
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(wait);
      };
      await load();
      // Vite answers 504 while it rebundles dependencies after a new import,
      // and a reload gets the new bundle
      if (errors.some((error) => /Outdated Optimize Dep/i.test(error))) {
        errors.length = 0;
        await load();
      }
      let failedAction = null;
      try {
        await run(page, actions);
      } catch (error) {
        failedAction = String(error).split("\n")[0];
      }

      const base = join(out, `${name}-${width}x${height}-${theme}`);
      const file = `${base}.png`;
      const image = await page.screenshot({ path: file, fullPage: full });
      shots.push({ url, name, width, height, theme, file });
      const result = await page.evaluate(inspect);
      if (themeIndex === 0) metrics.push({ url, width, ...result.metrics });

      const extra = [];
      // the review views use the first theme: hierarchy and color budget are the
      // same questions in both
      if (squint && themeIndex === 0) {
        const style = await page.addStyleTag({
          content: `html { filter: blur(${Math.max(3, Math.round(width / 240))}px) grayscale(1) !important; }`,
        });
        await page.screenshot({ path: `${base}-squint.png`, fullPage: full });
        await style.evaluate((node) => node.remove());
        extra.push(`squint: ${base}-squint.png`);
      }
      if (processor && themeIndex === 0) {
        const view = await processor.evaluate(
          toColorView,
          `data:image/png;base64,${image.toString("base64")}`,
        );
        writeDataUrl(`${base}-color.png`, view.dataUrl);
        const hues = Object.entries(view.hues)
          .filter(([, share]) => share >= 0.001)
          .toSorted((a, b) => b[1] - a[1])
          .map(([hue, share]) => `${hue} ${percent(share)}`)
          .join(", ");
        extra.push(
          `color: ${base}-color.png (saturated color covers ${percent(view.coverage)} of the screen${hues ? `: ${hues}` : ""})`,
        );
      }

      console.log(`\n${file}`);
      for (const finding of [
        ...(failedAction
          ? [
              `an action failed, so this shot shows the page before it: ${failedAction}`,
            ]
          : []),
        ...result.findings,
        ...errors.map((error) => `console: ${error}`),
      ]) {
        problems++;
        console.log(`  ✗ ${finding}`);
      }
      for (const note of result.notes) {
        const key = `${url} ${size} ${note}`;
        if (printed.has(key)) continue;
        printed.add(key);
        reviewNotes++;
        console.log(`  · review: ${note}`);
      }
      for (const line of extra) console.log(`  ○ ${line}`);
      await context.close();
    }
  }
}

// ── compare pages ───────────────────────────────────────────────────────────
if (urls.length > 1) {
  for (const size of sizes) {
    const width = Number(size.split("x")[0]);
    // pages without a visible title (a loading skeleton, a dialog) don't count
    const rows = metrics.filter(
      (row) => row.width === width && row.titleLeft !== null,
    );
    const spread = (key) => {
      const values = rows.map((row) => row[key]).filter((v) => v !== null);
      return values.length > 1 ? Math.max(...values) - Math.min(...values) : 0;
    };
    const list = (key) =>
      rows.map((row) => `${names.get(row.url)} ${row[key] ?? "–"}`).join(", ");
    const moved = [];
    if (spread("contentLeft") > 4 || spread("contentRight") > 24)
      moved.push(
        `the content column's edges move between pages (left: ${list("contentLeft")}; right: ${list("contentRight")}): use one container width across the app`,
      );
    // (a title lower on some pages is usually a back link or breadcrumbs: fine)
    if (spread("titleLeft") > 4)
      moved.push(
        `the page title's left edge moves between pages (${list("titleLeft")})`,
      );
    if (moved.length) {
      console.log(`\nacross pages at ${size}:`);
      for (const note of moved) {
        reviewNotes++;
        console.log(`  · review: ${note}`);
      }
    }
  }
}

// ── contact sheet ───────────────────────────────────────────────────────────
if (sheet) {
  const rows = urls
    .map((url) => {
      const figures = shots
        .filter((shot) => shot.url === url)
        .map((shot) => {
          const phone = shot.width < 600;
          const data = readFileSync(shot.file).toString("base64");
          return `<figure style="margin:0;width:${phone ? 150 : 520}px"><img style="width:100%;display:block;border:1px solid #d0d7d6;border-radius:6px" src="data:image/png;base64,${data}"><figcaption style="margin-top:4px;color:#5b6b69">${shot.width}×${shot.height} · ${shot.theme}</figcaption></figure>`;
        })
        .join("");
      return `<section style="margin-bottom:28px"><h2 style="font:500 14px system-ui;margin:0 0 8px">${new URL(url).pathname}${new URL(url).search}${new URL(url).hash}</h2><div style="display:flex;gap:12px;align-items:flex-start">${figures}</div></section>`;
    })
    .join("");
  const page = await browser.newPage({
    viewport: { width: 1500, height: 900 },
  });
  await page.setContent(
    `<body style="margin:0;padding:24px;background:#fff;font:12px system-ui">${rows}</body>`,
  );
  const sheetFile = join(out, `${prefix}-sheet.png`);
  await page.screenshot({ path: sheetFile, fullPage: true });
  await page.close();
  console.log(`\ncontact sheet: ${sheetFile}`);
}
// oxlint-enable no-await-in-loop

await browser.close();
const summary = [
  problems ? `${problems} finding(s) to fix` : "no automatic findings",
  reviewNotes ? `${reviewNotes} review note(s) to judge` : null,
]
  .filter(Boolean)
  .join(", ");
console.log(
  `\n${summary}. Now look at the screenshots${squint || colorView || sheet ? " and the review views" : ""} yourself.`,
);
appendFileSync(join(out, "notes.txt"), `${transcript.join("\n")}\n\n`);
