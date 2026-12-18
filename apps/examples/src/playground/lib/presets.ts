import { getModel } from "../data/models";
import { pickResponse, SUGGESTED_PROMPTS } from "../data/responses";
import {
  type ChatMessage,
  computeCost,
  countPromptTokens,
  createId,
  type FinishReason,
  type SamplingParams,
  tokenize,
} from "./types";

/**
 * Pre-baked conversations for linking straight to a finished state, eg.
 * `?preset=code`. Generated synchronously with realistic stats
 */
export const PRESETS = {
  code: SUGGESTED_PROMPTS[0].prompt,
  explain: SUGGESTED_PROMPTS[1].prompt,
  table: SUGGESTED_PROMPTS[2].prompt,
  json: SUGGESTED_PROMPTS[3].prompt,
  haiku: "Write a haiku about AI accelerators.",
  error: "Simulate a rate limit error.",
  length: SUGGESTED_PROMPTS[1].prompt,
} as const;

export type PresetName = keyof typeof PRESETS;

export function isPreset(value: string | null): value is PresetName {
  return value !== null && Object.hasOwn(PRESETS, value);
}

export function buildPreset(
  name: PresetName,
  modelId: string,
  params: SamplingParams,
  systemPrompt: string,
): ChatMessage[] {
  const model = getModel(modelId);
  const prompt = PRESETS[name];
  const user: ChatMessage = { id: createId(), role: "user", content: prompt };

  if (name === "error") {
    return [
      user,
      {
        id: createId(),
        role: "assistant",
        content: "",
        modelId,
        status: "error",
        finishReason: "error",
        error: {
          status: 429,
          message: `Rate limit exceeded for ${model.id}: 40,000 input tokens per minute. Retry after 12s or request a higher limit.`,
        },
      },
    ];
  }

  const maxTokens = name === "length" ? 120 : params.maxTokens;
  let tokens = tokenize(pickResponse(prompt, model.family, 0));
  let finishReason: FinishReason = "stop";
  if (tokens.length > maxTokens) {
    tokens = tokens.slice(0, maxTokens);
    finishReason = "length";
  }

  const inputTokens = countPromptTokens(systemPrompt, [user]);
  const ttftMs = model.ttft * (1 + inputTokens / 6000) * 1.04;
  const tokensPerSec = model.speed * 0.97;

  return [
    user,
    {
      id: createId(),
      role: "assistant",
      content: tokens.join(""),
      modelId,
      status: "done",
      finishReason,
      params: { temperature: params.temperature, topP: params.topP, maxTokens },
      stats: {
        ttftMs,
        tokensPerSec,
        inputTokens,
        outputTokens: tokens.length,
        totalMs: ttftMs + (tokens.length / tokensPerSec) * 1000,
        cost: computeCost(model, inputTokens, tokens.length),
      },
    },
  ];
}
