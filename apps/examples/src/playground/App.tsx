import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@tenstorrent/vesper/button";
import { Chip } from "@tenstorrent/vesper/chip";
import { IconButton } from "@tenstorrent/vesper/icon-button";
import {
  Add,
  Document,
  Ellipses,
  ModeDark,
  ModeLight,
  ModeSystem,
  SliderHorizontal,
} from "@tenstorrent/vesper/icons";
import { Menu } from "@tenstorrent/vesper/menu";
import { Sheet } from "@tenstorrent/vesper/sheet";
import {
  TabPanel,
  TabsList,
  TabsRoot,
  TabTrigger,
} from "@tenstorrent/vesper/tabs";
import {
  ThemeSwitcher,
  useTheme,
  VESPER_THEMES,
  type VesperTheme,
} from "@tenstorrent/vesper/theme-switcher";
import { addToast, Toasts } from "@tenstorrent/vesper/toast";
import { Toggle } from "@tenstorrent/vesper/toggle";
import { Tooltip } from "@tenstorrent/vesper/tooltip";
import { Typography } from "@tenstorrent/vesper/typography";

import type { PeerComparison } from "./components/Message";

import { AppLogo } from "../shared/app-logo";
import { examplePath } from "../shared/paths";
import { CodeModal } from "./components/CodeModal";
import { Composer, MOD_KEY } from "./components/Composer";
import { EmptyState } from "./components/EmptyState";
import { ModelCard } from "./components/ModelCard";
import { ModelSelect } from "./components/ModelSelect";
import { ParamsPanel } from "./components/ParamsPanel";
import { ShortcutsModal } from "./components/ShortcutsModal";
import { Thread } from "./components/Thread";
import {
  DEFAULT_COMPARE_MODEL_ID,
  DEFAULT_MODEL_ID,
  getModel,
  MODELS,
} from "./data/models";
import { SUGGESTED_PROMPTS } from "./data/responses";
import { type Lane, type LaneContext, useLane } from "./hooks/useLane";
import { NARROW, useMediaQuery } from "./hooks/useMediaQuery";
import { CODE_LANGUAGES, type CodeLanguage } from "./lib/codegen";
import { buildPreset, isPreset, type PresetName } from "./lib/presets";
import {
  type ChatMessage,
  DEFAULT_PARAMS,
  DEFAULT_SYSTEM_PROMPT,
  type SamplingParams,
} from "./lib/types";

type Mode = "chat" | "compare";

const MODE_OPTIONS = [
  { value: "chat", text: "Chat" },
  { value: "compare", text: "Compare" },
];

/** Accepts a full model id or any case-insensitive fragment of it, eg. `qwen2.5-72b` */
function resolveModel(value: string | null, fallback: string) {
  if (!value) return fallback;
  const needle = value.toLowerCase();
  return (
    MODELS.find((model) => model.id.toLowerCase() === needle)?.id ??
    MODELS.find((model) => model.id.toLowerCase().includes(needle))?.id ??
    fallback
  );
}

/** Sampling params in the URL use the API's own names, eg. `?temperature=0.2&max_tokens=256` */
const NUMERIC_PARAMS = [
  ["temperature", "temperature"],
  ["topP", "top_p"],
  ["topK", "top_k"],
  ["maxTokens", "max_tokens"],
  ["frequencyPenalty", "frequency_penalty"],
  ["presencePenalty", "presence_penalty"],
] as const;

function readParams(
  query: URLSearchParams,
  preset: string | null,
): SamplingParams {
  const params: SamplingParams = {
    ...DEFAULT_PARAMS,
    maxTokens: preset === "length" ? 120 : DEFAULT_PARAMS.maxTokens,
  };
  for (const [key, name] of NUMERIC_PARAMS) {
    const value = Number.parseFloat(query.get(name) ?? "");
    if (Number.isFinite(value)) params[key] = value;
  }
  const stop = query.getAll("stop").filter(Boolean).slice(0, 4);
  if (stop.length) params.stop = stop;
  const seed = Number.parseInt(query.get("seed") ?? "", 10);
  if (Number.isFinite(seed)) params.seed = seed;
  if (query.get("stream") === "false") params.stream = false;
  return params;
}

function writeParams(query: URLSearchParams, params: SamplingParams) {
  for (const [key, name] of NUMERIC_PARAMS) {
    if (params[key] !== DEFAULT_PARAMS[key])
      query.set(name, String(params[key]));
  }
  for (const stop of params.stop) query.append("stop", stop);
  if (params.seed !== null) query.set("seed", String(params.seed));
  if (!params.stream) query.set("stream", "false");
}

function readInitialState() {
  const query = new URLSearchParams(window.location.search);
  const code = query.get("code");
  const theme = query.get("theme");
  const preset = query.get("preset");
  const mode: Mode = query.get("mode") === "compare" ? "compare" : "chat";
  return {
    mode,
    modelA: resolveModel(query.get("model"), DEFAULT_MODEL_ID),
    modelB: resolveModel(query.get("model2"), DEFAULT_COMPARE_MODEL_ID),
    codeOpen: code !== null,
    codeLang:
      CODE_LANGUAGES.find((item) => item.value === code)?.value ?? "curl",
    preset: isPreset(preset) ? preset : null,
    params: readParams(query, preset),
    systemPrompt: query.get("system") ?? DEFAULT_SYSTEM_PROMPT,
    paramsOpen: query.get("params") === "open",
    shortcutsOpen: query.get("shortcuts") === "open",
    theme: VESPER_THEMES.find((item) => item === theme) ?? null,
  };
}

/** Pairs each reply with the prompt it answers, keyed by its assistant index */
function turns(messages: ChatMessage[]) {
  const result: { index: number; prompt: string; reply: ChatMessage }[] = [];
  let prompt = "";
  for (const message of messages) {
    if (message.role === "user") prompt = message.content;
    else result.push({ index: result.length, prompt, reply: message });
  }
  return result;
}

/**
 * Pairs finished replies to the same prompt across both lanes. Turns are
 * aligned from the end, since a lane may have history from before compare mode
 */
function compareTurns(
  a: ChatMessage[],
  b: ChatMessage[],
): [Map<number, PeerComparison>, Map<number, PeerComparison>] {
  const left = new Map<number, PeerComparison>();
  const right = new Map<number, PeerComparison>();
  const aTurns = turns(a);
  const bTurns = turns(b);
  for (
    let offset = 1;
    offset <= Math.min(aTurns.length, bTurns.length);
    offset++
  ) {
    const x = aTurns[aTurns.length - offset];
    const y = bTurns[bTurns.length - offset];
    if (x.prompt !== y.prompt) break;
    const xs = x.reply.stats;
    const ys = y.reply.stats;
    if (!xs || !ys || x.reply.status !== "done" || y.reply.status !== "done")
      continue;
    left.set(x.index, {
      peer: ys,
      peerName: getModel(y.reply.modelId ?? "").name,
    });
    right.set(y.index, {
      peer: xs,
      peerName: getModel(x.reply.modelId ?? "").name,
    });
  }
  return [left, right];
}

interface ComparePaneProps {
  lane: Lane;
  modelId: string;
  onModelChange: (modelId: string) => void;
  onRegenerate: () => void;
  comparisons: Map<number, PeerComparison>;
  label: string;
  /** Hide the A/B letter when a tab above already labels the pane */
  hideLetter?: boolean;
}

function ComparePane({
  lane,
  modelId,
  onModelChange,
  onRegenerate,
  comparisons,
  label,
  hideLetter,
}: ComparePaneProps) {
  const model = getModel(modelId);
  return (
    <section aria-label={label} className="flex min-h-0 min-w-0 flex-col">
      <div className="flex items-center gap-vesper-3 border-b border-vesper-border-tertiary px-vesper-5 py-vesper-3">
        {!hideLetter && (
          <Typography
            as="span"
            variant="label-xs-mono"
            className="text-vesper-text-tertiary"
            aria-hidden
          >
            {label.slice(-1)}
          </Typography>
        )}
        <ModelSelect
          aria-label={`${label} model`}
          size="sm"
          value={modelId}
          onValueChange={onModelChange}
          disabled={lane.isGenerating}
          className="w-full max-w-72"
        />
      </div>
      {lane.messages.length === 0 ? (
        <div className="flex flex-1 items-start justify-center overflow-y-auto px-vesper-5 py-vesper-8">
          <div className="flex w-full max-w-md flex-col gap-vesper-3">
            <Typography
              variant="copy-sm"
              className="text-balance text-vesper-text-tertiary"
            >
              {model.description}
            </Typography>
            <ModelCard model={model} />
          </div>
        </div>
      ) : (
        <Thread
          aria-label={`${label} conversation`}
          messages={lane.messages}
          onRegenerate={onRegenerate}
          comparisons={comparisons}
          className="px-vesper-5 py-vesper-6"
        />
      )}
    </section>
  );
}

/** Marks a compare tab whose model is still streaming, so the hidden pane isn't forgotten */
function StreamingDot() {
  return (
    <>
      <span
        aria-hidden
        className="ml-vesper-2 inline-block size-vesper-2 rounded-full bg-vesper-background-accent-base motion-safe:animate-pulse"
      />
      <span className="sr-only">(streaming)</span>
    </>
  );
}

const THEME_ITEMS: {
  theme: VesperTheme;
  text: string;
  icon: React.ReactNode;
}[] = [
  { theme: "light", text: "Light theme", icon: <ModeLight /> },
  { theme: "dark", text: "Dark theme", icon: <ModeDark /> },
  { theme: "system", text: "System theme", icon: <ModeSystem /> },
];

export function App() {
  const initial = useMemo(readInitialState, []);
  const [mode, setMode] = useState<Mode>(initial.mode);
  const [modelA, setModelA] = useState(initial.modelA);
  const [modelB, setModelB] = useState(initial.modelB);
  const [params, setParams] = useState<SamplingParams>(initial.params);
  const [systemPrompt, setSystemPrompt] = useState(initial.systemPrompt);
  const [codeOpen, setCodeOpen] = useState(initial.codeOpen);
  const [codeLang, setCodeLang] = useState<CodeLanguage>(initial.codeLang);
  const [paramsSheetOpen, setParamsSheetOpen] = useState(initial.paramsOpen);
  const [shortcutsOpen, setShortcutsOpen] = useState(initial.shortcutsOpen);
  // The preset stays in the URL until the conversation changes
  const [preset, setPreset] = useState<PresetName | null>(initial.preset);
  const [theme, setTheme] = useTheme();
  const narrow = useMediaQuery(NARROW);
  // Below Tailwind's `sm` the header has no room for the app's name. There the logo shows only its mark.
  const showName = !useMediaQuery("(max-width: 639px)");
  // Phones get 40px controls. The Toggle's segments then clear the 24px tap-target minimum.
  const controlSize = narrow ? "md" : "sm";
  const [comparePane, setComparePane] = useState<"a" | "b">("a");

  const laneA = useLane();
  const laneB = useLane();
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const draftRef = useRef("");

  const isGenerating = laneA.isGenerating || laneB.isGenerating;
  const activeLanes = mode === "compare" ? [laneA, laneB] : [laneA];

  const maxOutput = Math.min(
    getModel(modelA).maxOutput,
    mode === "compare" ? getModel(modelB).maxOutput : Infinity,
  );

  const contextFor = useCallback(
    (modelId: string): LaneContext => ({ modelId, params, systemPrompt }),
    [params, systemPrompt],
  );

  // Apply URL presets and theme once on load
  useEffect(() => {
    if (initial.theme) setTheme(initial.theme);
    if (initial.preset) {
      laneA.setMessages(
        buildPreset(
          initial.preset,
          initial.modelA,
          initial.params,
          initial.systemPrompt,
        ),
      );
      if (initial.mode === "compare") {
        laneB.setMessages(
          buildPreset(
            initial.preset,
            initial.modelB,
            initial.params,
            initial.systemPrompt,
          ),
        );
      }
    }
    // Runs once, on mount. Later changes come from the UI, not the URL.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the URL in sync so any state can be linked or reloaded
  useEffect(() => {
    const query = new URLSearchParams();
    if (mode === "compare") query.set("mode", "compare");
    if (modelA !== DEFAULT_MODEL_ID) query.set("model", modelA);
    if (mode === "compare" && modelB !== DEFAULT_COMPARE_MODEL_ID)
      query.set("model2", modelB);
    if (preset) query.set("preset", preset);
    writeParams(query, params);
    if (systemPrompt !== DEFAULT_SYSTEM_PROMPT)
      query.set("system", systemPrompt);
    if (codeOpen) query.set("code", codeLang);
    if (paramsSheetOpen) query.set("params", "open");
    if (shortcutsOpen) query.set("shortcuts", "open");
    const search = query.toString();
    window.history.replaceState(
      null,
      "",
      search ? `?${search}` : window.location.pathname,
    );
  }, [
    mode,
    modelA,
    modelB,
    preset,
    params,
    systemPrompt,
    codeOpen,
    codeLang,
    paramsSheetOpen,
    shortcutsOpen,
  ]);

  // Keep Max tokens within what the selected models allow
  useEffect(() => {
    if (params.maxTokens > maxOutput)
      setParams((current) => ({ ...current, maxTokens: maxOutput }));
  }, [maxOutput, params.maxTokens]);

  const send = useCallback(
    (text: string) => {
      const prompt = text.trim();
      if (!prompt) return;
      setPreset(null);
      laneA.send(prompt, contextFor(modelA));
      if (mode === "compare") laneB.send(prompt, contextFor(modelB));
    },
    [laneA, laneB, contextFor, modelA, modelB, mode],
  );

  const stop = useCallback(() => {
    laneA.stop();
    laneB.stop();
  }, [laneA, laneB]);

  const { restore: restoreA, regenerate: regenerateLaneA } = laneA;
  const { restore: restoreB, regenerate: regenerateLaneB } = laneB;

  /** Regenerates one lane, offering to bring back the reply it replaced */
  const regenerateWithUndo = useCallback(
    (
      regenerate: Lane["regenerate"],
      restore: Lane["restore"],
      modelId: string,
    ) => {
      const previous = regenerate(contextFor(modelId));
      setPreset(null);
      const replaced = previous?.[previous.length - 1];
      // Undo only brings back a finished reply, never an error
      if (
        !previous ||
        replaced?.role !== "assistant" ||
        replaced.status !== "done"
      )
        return;
      const toast = addToast({
        content: "Generating a new response",
        timeout: 5000,
        action: {
          content: "Undo",
          altText:
            "The previous response can’t be restored after this notification closes.",
          handler: () => {
            restore(previous);
            toast.dismiss();
          },
        },
      });
    },
    [contextFor],
  );

  const regenerateA = useCallback(
    () => regenerateWithUndo(regenerateLaneA, restoreA, modelA),
    [regenerateWithUndo, regenerateLaneA, restoreA, modelA],
  );
  const regenerateB = useCallback(
    () => regenerateWithUndo(regenerateLaneB, restoreB, modelB),
    [regenerateWithUndo, regenerateLaneB, restoreB, modelB],
  );

  const newChat = useCallback(() => {
    const snapshot = { a: laneA.messages, b: laneB.messages };
    composerRef.current?.focus();
    if (snapshot.a.length === 0 && snapshot.b.length === 0) return;
    laneA.clear();
    laneB.clear();
    setPreset(null);
    const toast = addToast({
      content: "Conversation cleared",
      timeout: 5000,
      action: {
        content: "Undo",
        altText:
          "Conversations can’t be restored after this notification closes.",
        handler: () => {
          laneA.restore(snapshot.a);
          laneB.restore(snapshot.b);
          toast.dismiss();
        },
      },
    });
  }, [laneA, laneB]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const mod = event.metaKey || event.ctrlKey;
      if (mod && event.key.toLowerCase() === "k") {
        event.preventDefault();
        newChat();
        return;
      }
      if (event.key === "Escape") {
        // Esc belongs to whatever overlay is open: dialogs, menus, listboxes and tooltips
        const overlayOpen =
          codeOpen ||
          paramsSheetOpen ||
          shortcutsOpen ||
          // Select keeps its popup mounted when closed, so ask the triggers instead
          document.querySelector(
            "[aria-haspopup][aria-expanded='true'], .vesper-tooltip",
          );
        if (!isGenerating || event.defaultPrevented || overlayOpen) return;
        event.preventDefault();
        stop();
        return;
      }
      const target = event.target instanceof Element ? event.target : null;
      const typing = target?.closest(
        "input, textarea, select, [contenteditable=true], [role=dialog]",
      );
      if (typing || mod || event.altKey) return;
      if (event.key === "/") {
        event.preventDefault();
        composerRef.current?.focus();
      } else if (event.key === "?") {
        event.preventDefault();
        setShortcutsOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [newChat, stop, isGenerating, codeOpen, paramsSheetOpen, shortcutsOpen]);

  const [leftComparisons, rightComparisons] = useMemo(
    () =>
      mode === "compare"
        ? compareTurns(laneA.messages, laneB.messages)
        : [new Map(), new Map()],
    [mode, laneA.messages, laneB.messages],
  );

  const history = useMemo(
    () =>
      laneA.messages
        .filter((message) => message.status !== "error" && message.content)
        .map((message) => ({
          role: message.role,
          content: message.content.replace(/^<think>[\s\S]*?<\/think>\n?/, ""),
        })),
    [laneA.messages],
  );

  const panel = (
    <ParamsPanel
      mode={mode}
      modelId={modelA}
      onModelChange={setModelA}
      systemPrompt={systemPrompt}
      onSystemPromptChange={setSystemPrompt}
      params={params}
      onParamsChange={setParams}
      maxOutput={maxOutput}
    />
  );

  const showShortcuts = useCallback(() => setShortcutsOpen(true), []);

  const composer = (
    <Composer
      textAreaRef={composerRef}
      draftRef={draftRef}
      onSend={send}
      onStop={stop}
      onShowShortcuts={showShortcuts}
      isGenerating={isGenerating}
      placeholder={
        mode === "compare"
          ? "Send the same message to both models…"
          : "Send a message…"
      }
    />
  );

  const empty = activeLanes.every((lane) => lane.messages.length === 0);

  const paneA = (
    <ComparePane
      label="Model A"
      lane={laneA}
      modelId={modelA}
      onModelChange={setModelA}
      onRegenerate={regenerateA}
      comparisons={leftComparisons}
      hideLetter={narrow}
    />
  );
  const paneB = (
    <ComparePane
      label="Model B"
      lane={laneB}
      modelId={modelB}
      onModelChange={setModelB}
      onRegenerate={regenerateB}
      comparisons={rightComparisons}
      hideLetter={narrow}
    />
  );

  return (
    <div className="flex h-full flex-col">
      <a
        href="#main"
        className="sr-only rounded-vesper-1 bg-vesper-background-inverse-primary text-vesper-text-inverse-primary focus:not-sr-only focus:absolute focus:left-vesper-2 focus:top-vesper-2 focus:px-vesper-3 focus:py-vesper-2"
      >
        Skip to conversation
      </a>

      {/* The header is the logo row: 56px tall, with the mark 20px from the window's left edge */}
      <header className="flex h-14 shrink-0 items-center gap-vesper-3 border-b border-vesper-border-tertiary pl-vesper-5 pr-vesper-4">
        <h1>
          <AppLogo
            name="Playground"
            href={examplePath("playground")}
            showName={showName}
          />
        </h1>
        <Toggle
          size={controlSize}
          aria-label="Mode"
          options={MODE_OPTIONS}
          value={mode}
          onValueChange={(value) =>
            setMode(value === "compare" ? "compare" : "chat")
          }
        />
        <div className="ml-auto flex items-center gap-vesper-2">
          <Tooltip content={`New chat (${MOD_KEY}\u00a0K)`} delayDuration={300}>
            <Button
              size="sm"
              variant="ghost"
              iconLeft={<Add />}
              onClick={newChat}
              className="max-md:hidden"
            >
              New chat
            </Button>
          </Tooltip>
          <IconButton
            size={controlSize}
            variant="ghost"
            icon={<Add />}
            aria-label="New chat"
            onClick={newChat}
            className="md:hidden"
          />
          <Button
            size="sm"
            variant="tertiary"
            onClick={() => setCodeOpen(true)}
            className="whitespace-nowrap max-md:hidden"
          >
            View code
          </Button>
          <IconButton
            size={controlSize}
            variant="tertiary"
            icon={<SliderHorizontal />}
            aria-label="Parameters"
            className="lg:hidden"
            onClick={() => setParamsSheetOpen(true)}
          />
          {/* lg is Vesper's 32px theme switcher, matching the sm buttons */}
          <ThemeSwitcher size="lg" className="max-md:hidden" />
          <Menu
            as={IconButton}
            size={controlSize}
            variant="ghost"
            icon={<Ellipses />}
            aria-label="More"
            align="end"
            className="md:hidden"
            items={[
              {
                text: "View code",
                icon: <Document />,
                onSelect: () => setCodeOpen(true),
              },
              ...THEME_ITEMS.map((item) => ({
                text: item.text,
                icon: item.icon,
                style:
                  theme === item.theme
                    ? ("selected" as const)
                    : ("default" as const),
                onSelect: () => setTheme(item.theme),
              })),
            ]}
          />
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* No tabIndex: following the skip link moves the sequential focus starting point here */}
        <main id="main" className="flex min-w-0 flex-1 flex-col">
          {mode === "chat" ? (
            <>
              {laneA.messages.length === 0 ? (
                <div className="scrollbar-thin flex min-h-0 flex-1 flex-col overflow-y-auto px-vesper-6">
                  <EmptyState model={getModel(modelA)} onPick={send} />
                </div>
              ) : (
                <Thread
                  messages={laneA.messages}
                  onRegenerate={regenerateA}
                  className="px-vesper-6 py-vesper-8 [&>div]:mx-auto [&>div]:max-w-3xl"
                />
              )}
              <div className="mx-auto w-full max-w-3xl px-vesper-6 pb-vesper-4 pt-vesper-2">
                {composer}
              </div>
            </>
          ) : (
            <>
              {narrow ? (
                // On a phone, half-height panes are too short to read. Tabs show one pane at a time.
                <TabsRoot
                  variant="secondary"
                  value={comparePane}
                  onValueChange={(value) =>
                    setComparePane(value === "b" ? "b" : "a")
                  }
                  className="flex min-h-0 flex-1 flex-col"
                >
                  <div className="border-b border-vesper-border-tertiary px-vesper-4 py-vesper-2">
                    <TabsList>
                      <TabTrigger value="a">
                        Model A{laneA.isGenerating && <StreamingDot />}
                      </TabTrigger>
                      <TabTrigger value="b">
                        Model B{laneB.isGenerating && <StreamingDot />}
                      </TabTrigger>
                    </TabsList>
                  </div>
                  <TabPanel value="a" className="flex min-h-0 flex-1 flex-col">
                    {paneA}
                  </TabPanel>
                  <TabPanel value="b" className="flex min-h-0 flex-1 flex-col">
                    {paneB}
                  </TabPanel>
                </TabsRoot>
              ) : (
                <div className="grid min-h-0 flex-1 grid-cols-2 divide-x divide-vesper-border-tertiary">
                  {paneA}
                  {paneB}
                </div>
              )}
              <div className="border-t border-vesper-border-tertiary px-vesper-6 pb-vesper-4 pt-vesper-3">
                <div className="mx-auto flex max-w-4xl flex-col gap-vesper-3">
                  {empty && (
                    <div className="flex flex-wrap gap-vesper-2">
                      {SUGGESTED_PROMPTS.map((suggestion) => (
                        <Chip
                          key={suggestion.title}
                          size="sm"
                          onClick={() => send(suggestion.prompt)}
                        >
                          {suggestion.title}
                        </Chip>
                      ))}
                    </div>
                  )}
                  {composer}
                </div>
              </div>
            </>
          )}
        </main>

        <aside
          aria-label="Model and parameters"
          className="scrollbar-thin hidden w-[22rem] shrink-0 overflow-y-auto border-l border-vesper-border-tertiary bg-vesper-background-secondary lg:block"
        >
          {panel}
        </aside>
      </div>

      <Sheet
        open={paramsSheetOpen}
        onOpenChange={setParamsSheetOpen}
        title="Parameters"
        description="Model, system prompt, and sampling settings."
        className="overscroll-contain"
      >
        <div className="-mx-vesper-4">{panel}</div>
      </Sheet>

      <CodeModal
        open={codeOpen}
        onOpenChange={setCodeOpen}
        language={codeLang}
        onLanguageChange={setCodeLang}
        modelId={modelA}
        systemPrompt={systemPrompt}
        history={history}
        draft={draftRef.current}
        params={params}
      />

      <ShortcutsModal open={shortcutsOpen} onOpenChange={setShortcutsOpen} />

      <Toasts />
    </div>
  );
}
