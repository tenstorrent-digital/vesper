#!/usr/bin/env node
// Screenshots a page in light and dark, at desktop and phone sizes, and checks
// the rendered result for the most common Vesper design mistakes.
//
// usage: `node screenshot.mjs <url> [options]`. Run it without a URL to print
// the options.
//
// actions run in order after load, e.g. to open a menu or a dialog:
//   '[{"click":"text=Deploy"},{"press":"Escape"},{"wait":300},{"hover":"#row-3"}]'
//   supported: click, hover, focus, fill ([selector, text]), press, wait, scroll
//
// Needs Playwright: `npm i -D playwright && npx playwright install chromium`.
// Set CHROME_PATH to use an existing Chrome/Chromium binary instead.
// vesper-design skill script: run it from the skill folder, don't copy it into apps
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";

const args = process.argv.slice(2);
const url = args.find((arg) => !arg.startsWith("--"));
const option = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  if (index === -1) return fallback;
  const value = args[index + 1];
  return value === undefined || value.startsWith("--") ? true : value;
};

if (!url) {
  console.error(`usage: node screenshot.mjs <url> [options]

  --out <dir>        where to save the shots (default: screenshots)
  --name <prefix>    file name prefix (default: page)
  --sizes <list>     viewport sizes (default: 1440x900,390x844)
  --themes <list>    Vesper themes (default: light,dark)
  --full             capture the full page instead of the viewport
  --wait <ms>        extra wait after load (default: 800)
  --actions <json>   steps to run before each shot, e.g.
                     '[{"click":"text=Deploy"},{"wait":300}]'`);
  process.exit(1);
}

let chromium;
try {
  ({ chromium } = await import("playwright"));
} catch {
  console.error(
    "Playwright isn't installed. Run: npm i -D playwright && npx playwright install chromium",
  );
  process.exit(1);
}

const out = resolve(option("out", "screenshots"));
const prefix = option("name", "page");
const sizes = String(option("sizes", "1440x900,390x844")).split(",");
const themes = String(option("themes", "light,dark")).split(",");
const wait = Number(option("wait", 800));
const full = option("full", false) === true;
const actions = JSON.parse(option("actions", "[]"));
mkdirSync(out, { recursive: true });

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

// runs in the page: checks that need the rendered result
function inspect() {
  const findings = [];
  // possible problems that depend on context (dense data views pack small targets on purpose)
  const notes = [];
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
      `${wrapped.length} text(s) with 100% line-height (label-* styles, Table cells) wrap onto several lines, so their lines touch: use a copy-* variant or keep them on one line, e.g. "${wrapped[0].textContent.trim().slice(0, 40)}"`,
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
      `${heavy.length} element(s) render at weight 600+ (Vesper's bold is 500), e.g. "${heavy[0].textContent.trim().slice(0, 40)}"${source ? ` inside .${source}` : ""}`,
    );
  }

  if (innerWidth < 600) {
    // a tap target's real size: ask the browser what's hit 11.5px out from the center,
    // which counts ::before/::after hit areas and padding the box doesn't show
    // inspect() runs in the page as a string, so its helpers can't live outside it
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
    // oxlint-disable-next-line unicorn/consistent-function-scoping
    const hidden = (el) => {
      const style = getComputedStyle(el);
      const box = el.getBoundingClientRect();
      return (
        box.width <= 1 ||
        box.height <= 1 ||
        style.visibility === "hidden" ||
        (style.clip !== "auto" && style.clip !== "") ||
        (style.clipPath !== "none" && style.clipPath !== "") ||
        el.closest('[aria-hidden="true"], .sr-only') !== null
      );
    };
    const small = [
      ...document.querySelectorAll(
        "a[href], button, input, select, textarea, [role=button], [role=tab], [role=switch]",
      ),
    ].filter((el) => {
      if (hidden(el)) return false;
      // links inside running text are exempt (WCAG 2.5.8)
      if (
        el.tagName === "A" &&
        [...el.parentElement.childNodes].some(
          (node) =>
            node !== el && node.nodeType === 3 && node.textContent.trim(),
        )
      )
        return false;
      const box = el.getBoundingClientRect();
      return (box.width < 24 || box.height < 24) && !reaches(el);
    });
    scrollTo(0, 0);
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
            `${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 24)}"`,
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
  return { findings, notes, fonts: [...new Set(loaded)] };
}

// actions and shots run one at a time on purpose: each step depends on the page
// state the previous one left, and one browser context at a time keeps memory
// low and the output in order
// oxlint-disable no-await-in-loop
async function run(page, list) {
  for (const action of list) {
    const [kind, value] = Object.entries(action)[0];
    if (kind === "wait") await page.waitForTimeout(Number(value));
    else if (kind === "press") await page.keyboard.press(value);
    else if (kind === "scroll")
      await page.evaluate((y) => scrollTo(0, y), Number(value));
    else if (kind === "fill") await page.fill(value[0], value[1]);
    else await page[kind](value, { timeout: 5000 });
  }
}

let problems = 0;
for (const size of sizes) {
  const [width, height] = size.split("x").map(Number);
  for (const theme of themes) {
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
    page.on("pageerror", (error) => errors.push(String(error).split("\n")[0]));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text().slice(0, 200));
    });
    await page.goto(url, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(wait);
    try {
      await run(page, actions);
    } catch (error) {
      errors.push(`action failed: ${String(error).split("\n")[0]}`);
    }
    const file = join(out, `${prefix}-${width}x${height}-${theme}.png`);
    await page.screenshot({ path: file, fullPage: full });
    const { findings, notes } = await page.evaluate(inspect);
    console.log(`\n${file}`);
    for (const finding of [
      ...findings,
      ...errors.map((e) => `console: ${e}`),
    ]) {
      problems++;
      console.log(`  ✗ ${finding}`);
    }
    for (const note of notes) console.log(`  · review: ${note}`);
    await context.close();
  }
}
// oxlint-enable no-await-in-loop
await browser.close();
console.log(
  problems
    ? `\n${problems} finding(s). Fix them, then look at the screenshots yourself.`
    : "\nNo automatic findings. Now look at the screenshots yourself.",
);
