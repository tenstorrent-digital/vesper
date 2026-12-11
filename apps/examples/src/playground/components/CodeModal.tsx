import { useMemo, useState } from "react";

import { Code } from "@tenstorrent/vesper/code";
import { Modal } from "@tenstorrent/vesper/modal";
import { Snippet } from "@tenstorrent/vesper/snippet";
import { Switch } from "@tenstorrent/vesper/switch";
import {
  TabPanel,
  TabsList,
  TabsRoot,
  TabTrigger,
} from "@tenstorrent/vesper/tabs";
import { Typography } from "@tenstorrent/vesper/typography";

import type { SamplingParams } from "../lib/types";

import {
  API_KEY_ENV,
  CODE_LANGUAGES,
  type CodeLanguage,
  generateCode,
  type RequestMessage,
} from "../lib/codegen";
import { CodeBlock } from "./CodeBlock";

const INSTALL: Record<CodeLanguage, string | null> = {
  curl: null,
  python: "pip install openai",
  javascript: "npm install openai",
};

interface CodeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  language: CodeLanguage;
  onLanguageChange: (language: CodeLanguage) => void;
  modelId: string;
  systemPrompt: string;
  /** Conversation so far */
  history: RequestMessage[];
  /** Unsent composer text, appended as the next user message */
  draft: string;
  params: SamplingParams;
}

export function CodeModal({
  open,
  onOpenChange,
  language,
  onLanguageChange,
  modelId,
  systemPrompt,
  history,
  draft,
  params,
}: CodeModalProps) {
  const [includeHistory, setIncludeHistory] = useState(true);

  const messages = useMemo(() => {
    const result: RequestMessage[] = [];
    if (systemPrompt.trim())
      result.push({ role: "system", content: systemPrompt.trim() });
    if (includeHistory) result.push(...history);
    if (draft.trim()) result.push({ role: "user", content: draft.trim() });
    if (!result.some((message) => message.role === "user")) {
      result.push({ role: "user", content: "Hello! What can you do?" });
    }
    return result;
  }, [systemPrompt, history, draft, includeHistory]);

  // The modal is still mounted when closed. Only generate code while it's open.
  const code = useMemo(
    () =>
      open ? generateCode(language, { model: modelId, messages, params }) : "",
    [open, language, modelId, messages, params],
  );

  const install = INSTALL[language];

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      closeOnClickOutside
      width="min(820px, calc(100vw - var(--vesper-spacing-8)))"
      title="API request"
      description="Reproduce this conversation with your current model and parameters. The endpoint is OpenAI-compatible."
    >
      <TabsRoot
        variant="secondary"
        value={language}
        onValueChange={(value) => {
          const next = CODE_LANGUAGES.find((item) => item.value === value);
          if (next) onLanguageChange(next.value);
        }}
        className="code-always-copyable flex min-w-0 flex-col gap-vesper-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-vesper-3">
          <TabsList>
            {CODE_LANGUAGES.map((item) => (
              <TabTrigger key={item.value} value={item.value}>
                {item.label}
              </TabTrigger>
            ))}
          </TabsList>
          <Switch
            size="sm"
            label="Include conversation"
            checked={includeHistory}
            disabled={history.length === 0}
            onChange={(event) => setIncludeHistory(event.target.checked)}
          />
        </div>

        {CODE_LANGUAGES.map((item) => (
          <TabPanel
            key={item.value}
            value={item.value}
            className="flex min-w-0 flex-col gap-vesper-3"
          >
            {install && <Snippet>{install}</Snippet>}
            {/* The block scrolls internally, so its copy button (the modal's one copy control) stays in view */}
            <CodeBlock
              lang={item.lang}
              showLineNumbers
              className="max-h-[50vh] min-w-0"
            >
              {code}
            </CodeBlock>
          </TabPanel>
        ))}

        <Typography variant="copy-xs" className="text-vesper-text-tertiary">
          Reads your key from <Code>{API_KEY_ENV}</Code>.{" "}
          {params.stream
            ? "Streams tokens as server-sent events."
            : "Returns the full completion at once."}
        </Typography>
      </TabsRoot>
    </Modal>
  );
}
