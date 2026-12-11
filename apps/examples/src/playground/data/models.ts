export type ModelFamily = "llama" | "qwen" | "mistral" | "deepseek" | "gemma";

export interface Model {
  /** API identifier, used in request bodies */
  id: string;
  /** Human-readable name */
  name: string;
  family: ModelFamily;
  provider: string;
  /** Parameter count, for display */
  params: string;
  contextWindow: number;
  /** Maximum output tokens the endpoint allows */
  maxOutput: number;
  /** USD per 1M input tokens */
  priceIn: number;
  /** USD per 1M output tokens */
  priceOut: number;
  /** Typical decode throughput in tokens/sec */
  speed: number;
  /** Typical time to first token in ms */
  ttft: number;
  hardware: string;
  tags: string[];
  description: string;
}

export const MODELS: Model[] = [
  {
    id: "meta-llama/Llama-3.1-70B-Instruct",
    name: "Llama 3.1 70B Instruct",
    family: "llama",
    provider: "Meta",
    params: "70B",
    contextWindow: 131072,
    maxOutput: 8192,
    priceIn: 0.59,
    priceOut: 0.79,
    speed: 86,
    ttft: 240,
    hardware: "Galaxy · Wormhole",
    tags: ["General", "Tool use"],
    description:
      "Strong general-purpose instruction model with a 128K context window.",
  },
  {
    id: "meta-llama/Llama-3.1-8B-Instruct",
    name: "Llama 3.1 8B Instruct",
    family: "llama",
    provider: "Meta",
    params: "8B",
    contextWindow: 131072,
    maxOutput: 8192,
    priceIn: 0.05,
    priceOut: 0.08,
    speed: 312,
    ttft: 95,
    hardware: "n300 · Wormhole",
    tags: ["Fast", "Low cost"],
    description: "Small, fast model for classification, extraction, and chat.",
  },
  {
    id: "Qwen/Qwen2.5-72B-Instruct",
    name: "Qwen 2.5 72B Instruct",
    family: "qwen",
    provider: "Alibaba",
    params: "72B",
    contextWindow: 131072,
    maxOutput: 8192,
    priceIn: 0.65,
    priceOut: 0.85,
    speed: 74,
    ttft: 280,
    hardware: "Galaxy · Wormhole",
    tags: ["Multilingual", "Math"],
    description:
      "Excels at math, structured output, and 29+ languages. Strong JSON mode.",
  },
  {
    id: "Qwen/Qwen2.5-Coder-32B-Instruct",
    name: "Qwen 2.5 Coder 32B",
    family: "qwen",
    provider: "Alibaba",
    params: "32B",
    contextWindow: 32768,
    maxOutput: 8192,
    priceIn: 0.3,
    priceOut: 0.4,
    speed: 128,
    ttft: 170,
    hardware: "QuietBox · Blackhole",
    tags: ["Code"],
    description: "Code-specialized model for generation, repair, and review.",
  },
  {
    id: "mistralai/Mistral-Small-24B-Instruct-2501",
    name: "Mistral Small 24B",
    family: "mistral",
    provider: "Mistral AI",
    params: "24B",
    contextWindow: 32768,
    maxOutput: 8192,
    priceIn: 0.1,
    priceOut: 0.3,
    speed: 164,
    ttft: 140,
    hardware: "QuietBox · Blackhole",
    tags: ["Fast", "Function calling"],
    description: "Latency-optimized mid-size model with solid reasoning.",
  },
  {
    id: "deepseek-ai/DeepSeek-R1-Distill-Llama-70B",
    name: "DeepSeek R1 Distill 70B",
    family: "deepseek",
    provider: "DeepSeek",
    params: "70B",
    contextWindow: 131072,
    maxOutput: 16384,
    priceIn: 0.75,
    priceOut: 0.99,
    speed: 68,
    ttft: 320,
    hardware: "Galaxy · Wormhole",
    tags: ["Reasoning"],
    description:
      "Reasoning model distilled from DeepSeek R1. Thinks before it answers.",
  },
  {
    id: "google/gemma-2-27b-it",
    name: "Gemma 2 27B",
    family: "gemma",
    provider: "Google",
    params: "27B",
    contextWindow: 8192,
    maxOutput: 4096,
    priceIn: 0.27,
    priceOut: 0.27,
    speed: 142,
    ttft: 150,
    hardware: "n300 · Wormhole",
    tags: ["General"],
    description: "Compact Google model, well suited for summarization and Q&A.",
  },
];

export const DEFAULT_MODEL_ID = MODELS[0].id;
export const DEFAULT_COMPARE_MODEL_ID = MODELS[2].id;

export function getModel(id: string): Model {
  return MODELS.find((model) => model.id === id) ?? MODELS[0];
}

const contextFormat = new Intl.NumberFormat();

/**
 * Context windows are quoted in binary thousands (131,072 tokens is "128K"),
 * so this can't use `notation: "compact"`, which would print "131K"
 */
export function formatContext(tokens: number): string {
  return tokens >= 1024
    ? `${contextFormat.format(Math.round(tokens / 1024))}K`
    : contextFormat.format(tokens);
}
