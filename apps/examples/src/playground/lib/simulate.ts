import type { Model } from "../data/models";

import { ERROR_TRIGGER, pickResponse } from "../data/responses";
import {
  computeCost,
  type FinishReason,
  type ResponseStats,
  type SamplingParams,
  tokenize,
} from "./types";

export interface GenerationRequest {
  model: Model;
  params: SamplingParams;
  prompt: string;
  inputTokens: number;
}

export interface GenerationCallbacks {
  /** Called once the first token is available (or immediately before the full text when not streaming) */
  onStart: () => void;
  /** Called with the accumulated text so far */
  onText: (text: string, outputTokens: number) => void;
  onDone: (result: {
    text: string;
    finishReason: FinishReason;
    stopSequence?: string;
    stats: ResponseStats;
  }) => void;
  onError: (error: { status: number; message: string }) => void;
}

function jitter(spread: number) {
  return 1 - spread + Math.random() * spread * 2;
}

/**
 * Simulates a streamed chat completion against a canned response. Returns a
 * function that cancels the generation (finishing with `cancelled`)
 */
export function simulateGeneration(
  { model, params, prompt, inputTokens }: GenerationRequest,
  callbacks: GenerationCallbacks,
): () => void {
  const startedAt = performance.now();
  let cancelled = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  // Prefill time grows with prompt length
  const ttft = model.ttft * (1 + inputTokens / 6000) * jitter(0.15);
  const msPerToken = (1000 / model.speed) * jitter(0.08);

  if (ERROR_TRIGGER.test(prompt)) {
    timer = setTimeout(() => {
      if (cancelled) return;
      cancelled = true;
      callbacks.onError({
        status: 429,
        message: `Rate limit exceeded for ${model.id}: 40,000 input tokens per minute. Retry after 12s or request a higher limit.`,
      });
    }, ttft * 1.5);
    return () => {
      if (cancelled) return;
      cancelled = true;
      clearTimeout(timer);
      const totalMs = performance.now() - startedAt;
      callbacks.onDone({
        text: "",
        finishReason: "cancelled",
        stats: {
          ttftMs: totalMs,
          tokensPerSec: 0,
          inputTokens,
          outputTokens: 0,
          totalMs,
          cost: computeCost(model, inputTokens, 0),
        },
      });
    };
  }

  let text = pickResponse(prompt, model.family, params.temperature);
  let finishReason: FinishReason = "stop";

  // Apply stop sequences: cut at the earliest match
  let stopSequence: string | undefined;
  let stopIndex = Infinity;
  for (const stop of params.stop) {
    const index = stop ? text.indexOf(stop) : -1;
    if (index >= 0 && index < stopIndex) {
      stopIndex = index;
      stopSequence = stop;
    }
  }
  if (stopSequence !== undefined) text = text.slice(0, stopIndex);

  let tokens = tokenize(text);
  if (tokens.length > params.maxTokens) {
    tokens = tokens.slice(0, params.maxTokens);
    finishReason = "length";
    stopSequence = undefined;
  }

  let emitted = 0;
  let firstTokenAt = 0;
  let output = "";

  const finish = (reason: FinishReason) => {
    const now = performance.now();
    const ttftMs = (firstTokenAt || now) - startedAt;
    const decodeMs = Math.max(1, now - (firstTokenAt || now));
    const stats: ResponseStats = {
      ttftMs,
      tokensPerSec: emitted > 1 ? ((emitted - 1) / decodeMs) * 1000 : 0,
      inputTokens,
      outputTokens: emitted,
      totalMs: now - startedAt,
      cost: computeCost(model, inputTokens, emitted),
    };
    callbacks.onDone({
      text: output,
      finishReason: reason,
      stopSequence: reason === "stop" ? stopSequence : undefined,
      stats,
    });
  };

  const tick = () => {
    if (cancelled) return;
    const now = performance.now();
    const due = Math.min(
      tokens.length,
      1 + Math.floor((now - firstTokenAt) / msPerToken),
    );
    if (due > emitted) {
      output += tokens.slice(emitted, due).join("");
      emitted = due;
      callbacks.onText(output, emitted);
    }
    if (emitted >= tokens.length) {
      finish(finishReason);
      return;
    }
    // ~25 UI updates per second: smooth to read, cheap to render
    timer = setTimeout(tick, 40);
  };

  if (params.stream) {
    timer = setTimeout(() => {
      if (cancelled) return;
      firstTokenAt = performance.now();
      callbacks.onStart();
      tick();
    }, ttft);
  } else {
    // Non-streaming: the whole completion arrives after decode finishes
    timer = setTimeout(
      () => {
        if (cancelled) return;
        firstTokenAt = performance.now() - tokens.length * msPerToken;
        emitted = tokens.length;
        output = tokens.join("");
        callbacks.onStart();
        callbacks.onText(output, emitted);
        finish(finishReason);
      },
      ttft + tokens.length * msPerToken,
    );
  }

  return () => {
    if (cancelled) return;
    cancelled = true;
    clearTimeout(timer);
    finish("cancelled");
  };
}
