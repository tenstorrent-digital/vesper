import { type ReactNode, useId, useState } from "react";

import { Accordion } from "@tenstorrent/vesper/accordion";
import { Chip } from "@tenstorrent/vesper/chip";
import { FormInputMessage } from "@tenstorrent/vesper/form-input-message";
import { Close, Reset } from "@tenstorrent/vesper/icons";
import { Switch } from "@tenstorrent/vesper/switch";
import { TextArea } from "@tenstorrent/vesper/text-area";
import { TextButton } from "@tenstorrent/vesper/text-button";
import { TextInput } from "@tenstorrent/vesper/text-input";
import { addToast } from "@tenstorrent/vesper/toast";
import { Typography } from "@tenstorrent/vesper/typography";

import { getModel } from "../data/models";
import {
  countTokens,
  DEFAULT_PARAMS,
  formatNumber,
  type SamplingParams,
} from "../lib/types";
import { ModelCard } from "./ModelCard";
import { ModelSelect } from "./ModelSelect";
import { ParamSlider } from "./ParamSlider";

const MAX_STOP_SEQUENCES = 4;

/** Vesper's eyebrow: small mono caps in the tertiary text color */
export function Eyebrow({
  children,
  as = "h2",
}: {
  children: ReactNode;
  as?: "h2" | "span";
}) {
  return (
    <Typography
      as={as}
      variant="label-xs-mono"
      className="uppercase text-vesper-text-tertiary"
    >
      {children}
    </Typography>
  );
}

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-vesper-3 border-b border-vesper-border-tertiary p-vesper-4">
      <div className="flex min-h-6 items-center justify-between gap-vesper-2">
        <Eyebrow>{title}</Eyebrow>
        {action}
      </div>
      {children}
    </section>
  );
}

interface ParamsPanelProps {
  mode: "chat" | "compare";
  modelId: string;
  onModelChange: (modelId: string) => void;
  systemPrompt: string;
  onSystemPromptChange: (value: string) => void;
  params: SamplingParams;
  onParamsChange: (params: SamplingParams) => void;
  /** Largest Max tokens every active model accepts */
  maxOutput: number;
}

export function ParamsPanel({
  mode,
  modelId,
  onModelChange,
  systemPrompt,
  onSystemPromptChange,
  params,
  onParamsChange,
  maxOutput,
}: ParamsPanelProps) {
  const [stopDraft, setStopDraft] = useState("");
  const [stopError, setStopError] = useState<string | null>(null);
  // The panel renders twice (sidebar and mobile sheet), so ids must be unique
  const id = useId();
  const stopId = `${id}-stop`;
  const stopHelpId = `${id}-stop-help`;
  const seedId = `${id}-seed`;
  const model = getModel(modelId);
  const set = <K extends keyof SamplingParams>(
    key: K,
    value: SamplingParams[K],
  ) => onParamsChange({ ...params, [key]: value });

  const stopsFull = params.stop.length >= MAX_STOP_SEQUENCES;

  const addStop = () => {
    // Allow escapes like \n so users can stop on newlines
    const value = stopDraft.replace(/\\n/g, "\n").replace(/\\t/g, "\t");
    if (!value) {
      setStopError("Type a sequence first.");
      return;
    }
    if (params.stop.includes(value)) {
      setStopError("That sequence is already in the list.");
      return;
    }
    setStopError(null);
    set("stop", [...params.stop, value]);
    setStopDraft("");
  };

  const reset = () => {
    const previous = params;
    onParamsChange(DEFAULT_PARAMS);
    const toast = addToast({
      content: "Parameters reset to defaults",
      timeout: 5000,
      action: {
        content: "Undo",
        altText: "Set each parameter again to restore it.",
        handler: () => {
          onParamsChange(previous);
          toast.dismiss();
        },
      },
    });
  };

  const isDefault = JSON.stringify(params) === JSON.stringify(DEFAULT_PARAMS);

  return (
    <div className="flex flex-col">
      {mode === "chat" && (
        <Section title="Model">
          <ModelSelect
            aria-label="Model"
            value={modelId}
            onValueChange={onModelChange}
          />
          <ModelCard model={model} />
        </Section>
      )}

      <Section
        title="System prompt"
        action={
          <Typography
            as="span"
            variant="label-xs-mono"
            className="tabular-nums text-vesper-text-tertiary"
          >
            {formatNumber(countTokens(systemPrompt))}&nbsp;tokens
          </Typography>
        }
      >
        <TextArea
          aria-label="System prompt"
          name="system-prompt"
          autoComplete="off"
          placeholder="You are a helpful assistant…"
          value={systemPrompt}
          onChange={(event) => onSystemPromptChange(event.target.value)}
          size="sm"
          height={112}
          resizeable
        />
      </Section>

      <Section
        title="Parameters"
        action={
          <TextButton
            size="sm"
            variant="subtle"
            iconLeft={<Reset />}
            disabled={isDefault}
            onClick={reset}
          >
            Reset
          </TextButton>
        }
      >
        <div className="flex flex-col gap-vesper-4">
          <ParamSlider
            label="Temperature"
            name="temperature"
            description="Controls randomness. Lower values are focused and deterministic; higher values are more creative."
            value={params.temperature}
            min={0}
            max={2}
            step={0.01}
            onChange={(value) => set("temperature", value)}
          />
          <ParamSlider
            label="Top P"
            name="top-p"
            description="Nucleus sampling: only tokens within the top P cumulative probability are considered."
            value={params.topP}
            min={0}
            max={1}
            step={0.01}
            onChange={(value) => set("topP", value)}
          />
          <ParamSlider
            label="Max tokens"
            name="max-tokens"
            description={`Upper bound on generated tokens. ${mode === "chat" ? model.name : "Both models"} allow${mode === "chat" ? "s" : ""} up to ${formatNumber(maxOutput)}.`}
            value={Math.min(params.maxTokens, maxOutput)}
            min={1}
            max={maxOutput}
            step={1}
            onChange={(value) => set("maxTokens", value)}
          />

          <div className="flex flex-col gap-vesper-2">
            <Typography as="label" htmlFor={stopId} variant="label-md">
              Stop sequences
            </Typography>
            <TextInput
              id={stopId}
              name="stop-sequence"
              size="sm"
              autoComplete="off"
              spellCheck={false}
              placeholder={stopsFull ? "" : "e.g. ### or \\n…"}
              disabled={stopsFull}
              variant={stopError ? "error" : "default"}
              aria-describedby={stopHelpId}
              aria-invalid={stopError ? true : undefined}
              value={stopDraft}
              onChange={(event) => {
                setStopDraft(event.target.value);
                setStopError(null);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  addStop();
                }
              }}
              className="[&_input]:font-vesper-mono"
            />
            {stopError ? (
              <FormInputMessage id={stopHelpId} variant="error">
                {stopError}
              </FormInputMessage>
            ) : (
              <Typography
                id={stopHelpId}
                variant="copy-xxs"
                className="text-vesper-text-tertiary"
              >
                {stopsFull
                  ? `Up to ${MAX_STOP_SEQUENCES} sequences. Remove one to add another.`
                  : "Press Enter to add. Generation ends before the first match."}
              </Typography>
            )}
            {params.stop.length > 0 && (
              <div className="flex flex-wrap gap-vesper-1">
                {params.stop.map((stop) => (
                  <Chip
                    key={stop}
                    size="sm"
                    iconRight={<Close />}
                    aria-label={`Remove stop sequence ${JSON.stringify(stop)}`}
                    onClick={() =>
                      set(
                        "stop",
                        params.stop.filter((item) => item !== stop),
                      )
                    }
                    translate="no"
                    className="max-w-full font-vesper-mono"
                  >
                    <span className="truncate">
                      {JSON.stringify(stop).slice(1, -1)}
                    </span>
                  </Chip>
                ))}
              </div>
            )}
          </div>
        </div>
      </Section>

      {/* The Accordion pads itself by 12px, so 4px more lines it up with the sections above */}
      <div className="p-vesper-1">
        <Accordion title={<Eyebrow as="span">Advanced</Eyebrow>}>
          <div className="flex flex-col gap-vesper-4 pb-vesper-2 pt-vesper-1">
            <Switch
              size="sm"
              label="Stream response"
              checked={params.stream}
              onChange={(event) => set("stream", event.target.checked)}
            />
            <ParamSlider
              label="Top K"
              name="top-k"
              description="Only sample from the K most likely next tokens."
              value={params.topK}
              min={1}
              max={100}
              step={1}
              onChange={(value) => set("topK", value)}
            />
            <ParamSlider
              label="Frequency penalty"
              name="frequency-penalty"
              description="Penalizes tokens in proportion to how often they’ve appeared, reducing repetition."
              value={params.frequencyPenalty}
              min={-2}
              max={2}
              step={0.01}
              onChange={(value) => set("frequencyPenalty", value)}
            />
            <ParamSlider
              label="Presence penalty"
              name="presence-penalty"
              description="Penalizes tokens that have appeared at all, nudging the model toward new topics."
              value={params.presencePenalty}
              min={-2}
              max={2}
              step={0.01}
              onChange={(value) => set("presencePenalty", value)}
            />
            <div className="flex items-center justify-between gap-vesper-2">
              <Typography as="label" htmlFor={seedId} variant="label-md">
                Seed
              </Typography>
              <TextInput
                id={seedId}
                name="seed"
                size="sm"
                inputMode="numeric"
                autoComplete="off"
                spellCheck={false}
                placeholder="Random"
                value={params.seed === null ? "" : String(params.seed)}
                onChange={(event) => {
                  const digits = event.target.value
                    .replace(/\D/g, "")
                    .slice(0, 10);
                  set("seed", digits ? Number(digits) : null);
                }}
                className="w-32 [&_input]:text-right [&_input]:font-vesper-mono [&_input]:tabular-nums"
              />
            </div>
          </div>
        </Accordion>
      </div>
    </div>
  );
}
