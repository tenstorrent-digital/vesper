import type { Model } from "../data/models";

export interface SamplingParams {
  temperature: number;
  topP: number;
  topK: number;
  maxTokens: number;
  frequencyPenalty: number;
  presencePenalty: number;
  stop: string[];
  /** `null` means no fixed seed */
  seed: number | null;
  stream: boolean;
}

export const DEFAULT_PARAMS: SamplingParams = {
  temperature: 0.7,
  topP: 0.9,
  topK: 40,
  maxTokens: 1024,
  frequencyPenalty: 0,
  presencePenalty: 0,
  stop: [],
  seed: null,
  stream: true,
};

export const DEFAULT_SYSTEM_PROMPT =
  "You are a helpful assistant. Answer concisely and use Markdown for structure. Put code in fenced blocks with a language tag.";

export type FinishReason = "stop" | "length" | "cancelled" | "error";

export interface ResponseStats {
  /** Time to first token, ms */
  ttftMs: number;
  /** Decode throughput, tokens/sec */
  tokensPerSec: number;
  inputTokens: number;
  outputTokens: number;
  /** Total wall time, ms */
  totalMs: number;
  /** USD */
  cost: number;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  /** Model that produced an assistant message */
  modelId?: string;
  status?: "waiting" | "streaming" | "done" | "error";
  finishReason?: FinishReason;
  /** The stop sequence that ended generation, if any */
  stopSequence?: string;
  stats?: ResponseStats;
  error?: { status: number; message: string };
  /** Parameter snapshot used for an assistant message */
  params?: Pick<SamplingParams, "temperature" | "topP" | "maxTokens">;
}

/**
 * Splits text into BPE-ish tokens. A token is a run of up to 7 letters, or one
 * digit or punctuation mark, with the whitespace before it. It isn't a real
 * tokenizer, but its counts are realistic (~4 chars/token)
 */
const TOKEN_PATTERN = /\s*[A-Za-z]{1,7}|\s*\d|\s*[^\sA-Za-z\d]|\s+/g;

export function tokenize(text: string): string[] {
  return text.match(TOKEN_PATTERN) ?? [];
}

export function countTokens(text: string): number {
  return tokenize(text).length;
}

/** Tokens for a chat-formatted prompt, including per-message overhead */
export function countPromptTokens(
  system: string,
  messages: Pick<ChatMessage, "content">[],
): number {
  const overhead = 4;
  const systemTokens = system.trim() ? countTokens(system) + overhead : 0;
  return (
    systemTokens +
    messages.reduce(
      (sum, message) => sum + countTokens(message.content) + overhead,
      0,
    ) +
    3
  );
}

export function computeCost(
  model: Model,
  inputTokens: number,
  outputTokens: number,
) {
  return (
    (inputTokens * model.priceIn + outputTokens * model.priceOut) / 1_000_000
  );
}

const NBSP = "\u00a0";

const usdSmall = new Intl.NumberFormat(undefined, {
  style: "currency",
  currency: "USD",
  maximumSignificantDigits: 2,
});
const usdLarge = new Intl.NumberFormat(undefined, {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
});
const usdPrice = new Intl.NumberFormat(undefined, {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
});

/** Per-request costs: tiny amounts round to 2 digits after the leading zeros, eg. $0.00042 */
export function formatCost(usd: number): string {
  return usd < 0.01 ? usdSmall.format(usd) : usdLarge.format(usd);
}

/** Per-million-token prices, eg. $0.59 */
export function formatPrice(usd: number): string {
  return usdPrice.format(usd);
}

const msFormat = new Intl.NumberFormat(undefined, {
  style: "unit",
  unit: "millisecond",
  maximumFractionDigits: 0,
});
const secondsFormat = new Intl.NumberFormat(undefined, {
  style: "unit",
  unit: "second",
  maximumFractionDigits: 2,
});

export function formatMs(ms: number): string {
  const text =
    ms >= 1000 ? secondsFormat.format(ms / 1000) : msFormat.format(ms);
  return text.replace(/ /g, NBSP);
}

const integerFormat = new Intl.NumberFormat();
const decimalFormat = new Intl.NumberFormat(undefined, {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export function formatNumber(value: number): string {
  return integerFormat.format(value);
}

export function formatDecimal(value: number): string {
  return decimalFormat.format(value);
}

export function formatRate(tokensPerSec: number): string {
  return `${decimalFormat.format(tokensPerSec)}${NBSP}tok/s`;
}

let idCounter = 0;
export function createId(prefix = "msg"): string {
  idCounter += 1;
  return `${prefix}_${Date.now().toString(36)}${idCounter.toString(36)}`;
}

/** Writes to the clipboard, resolving to whether it worked */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
