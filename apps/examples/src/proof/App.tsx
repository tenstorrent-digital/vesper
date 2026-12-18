import { useCallback, useEffect, useState } from "react";

import { Button } from "@tenstorrent/vesper/button";
import { IconButton } from "@tenstorrent/vesper/icon-button";
import { Info } from "@tenstorrent/vesper/icons";
import { Modal } from "@tenstorrent/vesper/modal";
import { StatusIndicator } from "@tenstorrent/vesper/status-indicator";
import { Switch } from "@tenstorrent/vesper/switch";
import {
  TabPanel,
  TabsList,
  TabsRoot,
  TabTrigger,
} from "@tenstorrent/vesper/tabs";
import { ThemeSwitcher, useTheme } from "@tenstorrent/vesper/theme-switcher";
import { addToast } from "@tenstorrent/vesper/toast";
import { Typography } from "@tenstorrent/vesper/typography";

import { AppLogo } from "../shared/app-logo";
import { examplePath } from "../shared/paths";
import { Loaf } from "./components/icons";
import { demoBake, startBake } from "./lib/bake";
import { type Formula, type SavedFormula } from "./lib/formula";
import { isTyping } from "./lib/hooks";
import { planSchedule, type Timing } from "./lib/schedule";
import {
  defaultFormula,
  defaultPrefs,
  defaultTiming,
  KEYS,
  seedJournal,
  useStored,
  type Bake,
  type JournalEntry,
  type Prefs,
} from "./lib/store";
import { clockThenDay } from "./lib/time";
import { BakeScreen } from "./screens/BakeScreen";
import { JournalScreen } from "./screens/JournalScreen";
import { PlanScreen } from "./screens/PlanScreen";

type Route = "plan" | "bake" | "journal";
const ROUTES: Route[] = ["plan", "bake", "journal"];
/** one-shot URL helpers for demos and screenshots; removed from the URL once handled */
const ACTION_PARAMS = ["reset", "demo", "due", "finish", "scheduled"];

function readHash(): { route: Route; params: URLSearchParams } {
  const raw = window.location.hash.replace(/^#\/?/, "");
  const [path, query = ""] = raw.split("?");
  const route = ROUTES.find((r) => r === path) ?? "plan";
  return { route, params: new URLSearchParams(query) };
}

function hashFor(route: Route, params?: URLSearchParams) {
  const q = params?.toString();
  return `#/${route}${q ? `?${q}` : ""}`;
}

function useHashRoute() {
  const [state, setState] = useState(readHash);
  useEffect(() => {
    const onHash = () => setState(readHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const setRoute = useCallback((r: Route) => {
    window.location.hash = hashFor(r);
    window.scrollTo({ top: 0 });
  }, []);
  /** change query params on the current route without adding history entries */
  const setParam = useCallback((key: string, value: string | null) => {
    const { route, params } = readHash();
    if (value == null) params.delete(key);
    else params.set(key, value);
    history.replaceState(null, "", hashFor(route, params));
    setState(readHash());
  }, []);
  return { ...state, setRoute, setParam };
}

const SHORTCUTS: [string, string][] = [
  ["1 2 3", "Plan, Bake, Journal"],
  ["D", "Mark the current step done"],
  ["U", "Undo the last checked step"],
  ["+", "Give the current step 15 more minutes"],
  ["N", "Write a note on the current step"],
  ["?", "Show these shortcuts"],
];

/** The browser UI color follows the page background, including a theme forced with ThemeSwitcher */
function useThemeColorMeta(theme: string) {
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const bg = getComputedStyle(document.body).backgroundColor;
      document
        .querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
        .forEach((m) => {
          m.content = bg;
          if (theme !== "system") m.removeAttribute("media");
        });
    });
    return () => cancelAnimationFrame(id);
  }, [theme]);
}

export function App() {
  const { route, params, setRoute, setParam } = useHashRoute();
  const [formula, setFormula] = useStored<Formula>(
    KEYS.formula,
    defaultFormula,
  );
  const [timing, setTiming] = useStored<Timing>(KEYS.timing, defaultTiming);
  const [saved, setSaved] = useStored<SavedFormula[]>(KEYS.saved, () => []);
  const [bake, setBake] = useStored<Bake | null>(KEYS.bake, () => null);
  const [journal, setJournal] = useStored<JournalEntry[]>(
    KEYS.journal,
    seedJournal,
  );
  const [prefs, setPrefs] = useStored<Prefs>(KEYS.prefs, defaultPrefs);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [theme] = useTheme();
  const shortcutsOn = prefs.shortcuts !== false;

  useEffect(() => {
    try {
      localStorage.setItem("proof-theme", theme);
    } catch {
      // storage blocked: the theme still applies for this visit
    }
  }, [theme]);
  useThemeColorMeta(theme);

  // URL helpers for demos and screenshots: #/bake?demo, ?due, ?finish, ?scheduled, #/plan?reset
  useEffect(() => {
    const apply = () => {
      const { route: r, params: p } = readHash();
      if (!ACTION_PARAMS.some((k) => p.has(k))) return;
      if (p.has("reset")) setResetOpen(true);
      if (p.has("demo") || p.has("due")) {
        const b = demoBake(defaultFormula(), {
          ...defaultTiming(),
          kitchenTempC: 23,
        });
        if (p.has("due")) {
          // current step runs out 5 seconds from now: shows the overdue timer, toast and chime
          const i = b.steps.findIndex((s) => s.completedAt == null);
          const start = b.steps[i - 1].completedAt!;
          b.steps[i] = {
            ...b.steps[i],
            durationMin: (Date.now() + 5000 - start) / 60_000,
          };
        }
        setBake(b);
      }
      if (p.has("scheduled")) {
        // a bake waiting for its first step (the default plan's starter feed)
        const t = defaultTiming();
        setBake(
          startBake(
            defaultFormula(),
            t,
            planSchedule(defaultFormula(), t)[0].start,
          ),
        );
      }
      if (p.has("finish")) {
        // a bake on its last step, to reach the "log this bake" flow quickly
        const b = demoBake(defaultFormula(), defaultTiming());
        const lastIdx = b.steps.length - 1;
        const now = Date.now();
        b.steps = b.steps.map((s, i) =>
          i < lastIdx
            ? {
                ...s,
                completedAt: s.completedAt ?? now - (lastIdx - i) * 60_000,
              }
            : s,
        );
        setBake(b);
      }
      ACTION_PARAMS.forEach((k) => p.delete(k));
      history.replaceState(null, "", hashFor(r, p));
    };
    apply();
    window.addEventListener("hashchange", apply);
    return () => window.removeEventListener("hashchange", apply);
  }, [setBake]);

  useEffect(() => {
    if (!shortcutsOn) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.querySelector("dialog[open]")) return;
      const idx = ["1", "2", "3"].indexOf(e.key);
      if (idx >= 0) {
        e.preventDefault();
        setRoute(ROUTES[idx]);
      } else if (e.key === "?") {
        e.preventDefault();
        setShortcutsOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setRoute, shortcutsOn]);

  const start = (at: number) => {
    const scheduled = at > Date.now() + 60_000;
    setBake(startBake(formula, timing, scheduled ? at : Date.now()));
    setRoute("bake");
    if (scheduled)
      addToast({
        content: `Bake scheduled. Feed the starter at ${clockThenDay(at)}; keep Proof open for the chime.`,
        variant: "success",
        timeout: 6000,
      });
  };

  const resetAll = () => {
    Object.values(KEYS).forEach((k) => localStorage.removeItem(k));
    setFormula(defaultFormula());
    setTiming(defaultTiming());
    setSaved([]);
    setBake(null);
    setJournal(seedJournal());
    setPrefs(defaultPrefs());
    setResetOpen(false);
    addToast({
      content: "Proof is back to its starting state.",
      timeout: 4000,
    });
  };

  const bakeAgain = (f: Formula) => {
    const previous = formula;
    setFormula(f);
    setRoute("plan");
    addToast({
      content: `Loaded ${f.name} into the planner.`,
      timeout: 6000,
      action: {
        content: "Undo",
        altText: "Pick your previous formula again on the Plan screen",
        handler: () => setFormula(previous),
      },
    });
  };

  const deleteEntry = (entry: JournalEntry) => {
    const before = journal;
    setJournal(journal.filter((x) => x.id !== entry.id));
    addToast({
      content: `Deleted ${entry.name} from your journal.`,
      timeout: 6000,
      action: {
        content: "Undo",
        altText: "There is no other way to restore it",
        handler: () => setJournal(before),
      },
    });
  };

  return (
    <TabsRoot
      value={route}
      onValueChange={(v) => {
        const next = ROUTES.find((r) => r === v);
        if (next) setRoute(next);
      }}
      className="min-h-dvh"
    >
      <a
        href="#main"
        onClick={(e) => {
          // keep the hash router's URL; just move focus
          e.preventDefault();
          document.getElementById("main")?.focus();
        }}
        className="sr-only z-50 rounded-vesper-2 bg-vesper-background-primary px-vesper-4 py-vesper-2 focus:not-sr-only focus:fixed focus:top-vesper-2 focus:left-vesper-2 focus:shadow-vesper-focus-ring"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-20 border-b border-vesper-border-tertiary bg-vesper-background-primary/90 pt-[env(safe-area-inset-top)] backdrop-blur-vesper">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-vesper-6 px-vesper-4 sm:flex-nowrap sm:px-vesper-6">
          {/* the logo row: 56px tall, with the mark at the content's left edge */}
          <div className="flex h-vesper-14 shrink-0 items-center">
            <AppLogo
              name="Proof"
              mark={<Loaf width={24} height={24} />}
              href={`${examplePath("proof")}#/`}
            />
          </div>
          <div className="order-last -mx-vesper-4 w-[calc(100%+2*var(--vesper-spacing-4))] overflow-x-auto px-vesper-2 sm:order-none sm:mx-0 sm:w-auto sm:px-0">
            <TabsList aria-label="Sections">
              <TabTrigger value="plan">Plan</TabTrigger>
              <TabTrigger value="bake">
                <span className="flex items-center gap-vesper-2">
                  Bake
                  {bake && (
                    <>
                      <StatusIndicator
                        as="span"
                        state="progress"
                        animated
                        label=""
                        aria-hidden
                        className="[&>*:last-child:empty]:hidden"
                      />
                      <span className="sr-only">(in progress)</span>
                    </>
                  )}
                </span>
              </TabTrigger>
              <TabTrigger value="journal">Journal</TabTrigger>
            </TabsList>
          </div>
          <div className="flex items-center gap-vesper-2">
            <IconButton
              variant="ghost"
              size="sm"
              icon={<Info />}
              aria-label="Keyboard shortcuts"
              className="hidden sm:inline-flex"
              onClick={() => setShortcutsOpen(true)}
            />
            <ThemeSwitcher size="sm" />
          </div>
        </div>
      </header>

      <main
        id="main"
        tabIndex={-1}
        className="mx-auto max-w-6xl px-vesper-4 pt-vesper-6 pb-vesper-16 outline-none sm:px-vesper-6 sm:pt-vesper-8"
      >
        <TabPanel value="plan">
          <PlanScreen
            formula={formula}
            setFormula={setFormula}
            timing={timing}
            setTiming={setTiming}
            saved={saved}
            setSaved={setSaved}
            onStart={start}
            hasActiveBake={!!bake}
          />
        </TabPanel>
        <TabPanel value="bake" keepMounted>
          <BakeScreen
            bake={bake}
            setBake={setBake}
            prefs={prefs}
            setPrefs={setPrefs}
            active={route === "bake"}
            onDemo={() => setBake(demoBake(formula, timing))}
            onLog={(entry) => {
              setJournal([entry, ...journal]);
              setBake(null);
              setRoute("journal");
              addToast({
                content: "Saved to your journal. Enjoy the bread!",
                variant: "success",
                timeout: 5000,
              });
            }}
          />
        </TabPanel>
        <TabPanel value="journal">
          <JournalScreen
            journal={journal}
            unit={timing.unit}
            filter={params.get("rating") ?? "all"}
            setFilter={(f) => setParam("rating", f === "all" ? null : f)}
            onBakeAgain={bakeAgain}
            onDelete={deleteEntry}
          />
        </TabPanel>
      </main>

      <Modal
        open={shortcutsOpen}
        onOpenChange={setShortcutsOpen}
        closeOnClickOutside
        title="Keyboard shortcuts"
        description="For when you’re planning on a laptop."
      >
        <div className="flex flex-col gap-vesper-5">
          <dl
            className={`grid grid-cols-[auto_1fr] items-center gap-x-vesper-4 gap-y-vesper-3 ${shortcutsOn ? "" : "opacity-50"}`}
          >
            {SHORTCUTS.map(([k, v]) => (
              <div key={k} className="contents">
                <dt>
                  <Typography
                    as="kbd"
                    variant="label-sm-mono"
                    className="rounded-vesper-1 border border-vesper-border-secondary bg-vesper-background-tertiary px-vesper-2 py-vesper-half"
                  >
                    {k}
                  </Typography>
                </dt>
                <Typography as="dd" variant="copy-sm">
                  {v}
                </Typography>
              </div>
            ))}
          </dl>
          <div className="border-t border-vesper-border-tertiary pt-vesper-4">
            <Switch
              label="Single-key shortcuts"
              checked={shortcutsOn}
              onChange={(e) =>
                setPrefs({ ...prefs, shortcuts: e.target.checked })
              }
            />
          </div>
        </div>
      </Modal>

      <Modal
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="Reset Proof?"
        description="This deletes your journal, your saved formulas and any bake in progress, and can’t be undone."
      >
        <div className="flex flex-wrap justify-end gap-vesper-3">
          <Button variant="tertiary" onClick={() => setResetOpen(false)}>
            Keep my data
          </Button>
          <Button variant="danger" onClick={resetAll}>
            Reset everything
          </Button>
        </div>
      </Modal>
    </TabsRoot>
  );
}
