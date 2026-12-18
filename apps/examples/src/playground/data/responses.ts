import type { ModelFamily } from "./models";

/**
 * Canned completions. The mock backend picks a topic from the prompt, then a
 * variant from the topic (deterministically at temperature 0, randomly
 * otherwise), so different models give different-but-plausible answers.
 */

interface Topic {
  id: string;
  match: RegExp;
  variants: string[];
}

const RETRY_A = `Here's a small, dependency-light helper built on \`requests\`. It retries on connection errors and on retryable status codes (429 and 5xx), doubling the wait each time and adding jitter so many clients don't retry in lockstep.

\`\`\`python
import random
import time

import requests

RETRYABLE = {429, 500, 502, 503, 504}


def get_with_backoff(
    url: str,
    *,
    max_retries: int = 5,
    base_delay: float = 0.5,
    max_delay: float = 30.0,
    timeout: float = 10.0,
) -> requests.Response:
    """GET \`url\`, retrying with exponential backoff and full jitter."""
    for attempt in range(max_retries + 1):
        retry_after = None
        try:
            response = requests.get(url, timeout=timeout)
            if response.status_code not in RETRYABLE:
                return response
            if attempt == max_retries:
                response.raise_for_status()
            retry_after = response.headers.get("Retry-After")
        except (requests.ConnectionError, requests.Timeout):
            if attempt == max_retries:
                raise

        # Respect Retry-After when the server sends one
        if retry_after and retry_after.isdigit():
            time.sleep(float(retry_after))
        else:
            time.sleep(random.uniform(0, min(max_delay, base_delay * 2**attempt)))

    raise RuntimeError("unreachable")
\`\`\`

**How it works**

- **Exponential growth:** the ceiling doubles each attempt: 0.5s, 1s, 2s, 4s…, capped at \`max_delay\`.
- **Full jitter:** sleeping a random amount in \`[0, delay]\` spreads retries out and avoids a thundering herd.
- **\`Retry-After\`:** if the server tells you when to come back, that wins.

> Only retry idempotent requests. For \`POST\`, send an idempotency key so a retried request can't be applied twice.`;

const RETRY_B = `Sure! Below is an \`async\` version using \`httpx\`, which is handy if you're already calling an inference API from asyncio code.

\`\`\`python
import asyncio
import random

import httpx


async def fetch_with_retry(
    client: httpx.AsyncClient,
    url: str,
    retries: int = 4,
    base: float = 0.25,
) -> httpx.Response:
    for attempt in range(retries + 1):
        try:
            resp = await client.get(url)
            if resp.status_code < 500 and resp.status_code != 429:
                return resp
        except httpx.TransportError:
            if attempt == retries:
                raise
        delay = base * (2 ** attempt)
        await asyncio.sleep(delay + random.random() * delay)
    resp.raise_for_status()
    return resp
\`\`\`

Usage:

\`\`\`python
async def main():
    async with httpx.AsyncClient(timeout=10) as client:
        resp = await fetch_with_retry(client, "https://api.example.com/v1/models")
        print(resp.json())

asyncio.run(main())
\`\`\`

A few notes:

1. Retries happen on **5xx**, **429**, and transport errors only. A 4xx means the request itself is wrong, so retrying won't help.
2. The jitter term \`random.random() * delay\` keeps clients from synchronizing.
3. If you need this everywhere, consider \`tenacity\`, which gives you decorators like \`@retry(wait=wait_exponential_jitter())\`.`;

const KV_A = `## The KV cache in one sentence

During generation, a transformer reuses the **keys and values** it already computed for earlier tokens instead of recomputing them for every new token.

### Why it matters

Autoregressive decoding produces one token at a time. Without a cache, step \`t\` would re-run attention projections over all \`t\` previous tokens, so generating \`n\` tokens costs roughly **O(n²)** projection work. With a cache:

1. **Prefill:** the prompt is processed once, in parallel, and each layer stores its \`K\` and \`V\` tensors.
2. **Decode:** for each new token, the model computes \`q\`, \`k\`, \`v\` for *that token only*, appends \`k\` and \`v\` to the cache, and attends over the cached history.

### The trade-off

The cache trades compute for memory. Its size is roughly:

\`\`\`text
2 × layers × kv_heads × head_dim × seq_len × batch × bytes_per_value
\`\`\`

For Llama 3.1 70B (80 layers, 8 KV heads, head dim 128) at FP16, that's about **320 KB per token**, so a 32K-token context needs ~10 GB per sequence.

### Tricks to shrink it

- **Grouped-query attention (GQA):** fewer KV heads than query heads. Llama 3 uses 8 KV heads vs. 64 query heads.
- **Quantized KV:** store \`K\`/\`V\` in FP8 or INT8.
- **Paged attention:** allocate the cache in fixed-size blocks to avoid fragmentation, which lets a server batch many more requests.

This is why **time to first token** (prefill) and **tokens/sec** (decode) behave so differently: prefill is compute-bound, decode is memory-bandwidth-bound.`;

const KV_B = `<think>
The user wants an explanation of KV caching. I should cover what K and V are, why recomputation is wasteful, the prefill/decode split, and the memory cost. A worked number would help: Llama 70B with GQA. Keep it structured.
</think>
Great question. Let's build it up from attention.

**Attention recap.** Each token produces a query \`q\`, key \`k\`, and value \`v\`. A token's output is a weighted sum of the values of all previous tokens, weighted by how well its \`q\` matches their \`k\`.

**The waste.** When generating token 501, the keys and values of tokens 1–500 are *exactly the same* as they were when generating token 500. Recomputing them is pure waste.

**The fix.** Keep them around:

| Phase | What happens | Bottleneck |
| --- | --- | --- |
| Prefill | Whole prompt processed in parallel; K/V written to cache | Compute (FLOPs) |
| Decode | One token at a time; read entire cache, append one K/V | Memory bandwidth |

**The cost.** Memory grows linearly with sequence length and batch size. That's why long-context serving is mostly a memory problem, and why techniques like *grouped-query attention*, *FP8 KV*, and *paged attention* exist.

**Takeaway:** the KV cache turns per-token decode cost from "reprocess everything" into "process one token + read the cache", which is what makes streaming at 50–300 tok/s possible.`;

const COMPARE_A = `Here's a side-by-side summary based on published model cards and common benchmarks:

| | Llama 3.1 70B Instruct | Qwen 2.5 72B Instruct |
| --- | --- | --- |
| Parameters | 70.6B | 72.7B |
| Context window | 128K | 128K (32K native, YaRN) |
| Attention | GQA, 8 KV heads | GQA, 8 KV heads |
| MMLU | ~83.6 | ~86.1 |
| HumanEval | ~80.5 | ~86.6 |
| MATH | ~68.0 | ~83.1 |
| Languages | 8 officially | 29+ |
| License | Llama 3.1 Community | Qwen License |

**When to pick which**

- **Llama 3.1 70B:** mature tool-calling format, a huge ecosystem of fine-tunes, and very predictable instruction following.
- **Qwen 2.5 72B:** stronger at math, code, and structured JSON output, and noticeably better outside English.

Benchmarks are a starting point. Run your own prompts side by side in **Compare** mode before choosing.`;

const COMPARE_B = `Short version: they're close, and Qwen edges ahead on math and code while Llama has the broader ecosystem.

| Dimension | Llama 3.1 70B | Qwen 2.5 72B |
| --- | --- | --- |
| Reasoning (MMLU) | Strong | Slightly stronger |
| Code | Good | Very good |
| Math | Good | Excellent |
| Multilingual | Good | Excellent |
| Tool use | Excellent | Good |
| Fine-tune ecosystem | Largest | Growing |

If you're building an agent that calls tools, start with **Llama**. If you're doing extraction, analytics, or non-English workloads, start with **Qwen**.`;

const JSON_A = `\`\`\`json
{
  "entities": [
    { "text": "Jim Keller", "type": "PERSON" },
    { "text": "Tenstorrent", "type": "ORGANIZATION" },
    { "text": "Toronto", "type": "LOCATION" },
    { "text": "2021", "type": "DATE" }
  ]
}
\`\`\``;

const JSON_B = `Here are the extracted entities:

\`\`\`json
[
  {"entity": "Jim Keller", "label": "PER", "start": 0, "end": 10},
  {"entity": "Tenstorrent", "label": "ORG", "start": 18, "end": 29},
  {"entity": "Toronto", "label": "LOC", "start": 33, "end": 40},
  {"entity": "2021", "label": "DATE", "start": 44, "end": 48}
]
\`\`\`

Character offsets are zero-based and end-exclusive.`;

const HAIKU_A = `Silicon rivers
carry tensors to the sea,
tokens bloom like rain.`;

const HAIKU_B = `Cores hum in the dark,
each Tensix a quiet mind.
The answer arrives.`;

const TOPICS: Topic[] = [
  {
    id: "retry",
    match: /retr(y|ies)|backoff|python|function|code|script/i,
    variants: [RETRY_A, RETRY_B],
  },
  {
    id: "kv",
    match: /kv|cache|attention|explain|how does|inference/i,
    variants: [KV_A, KV_B],
  },
  {
    id: "compare",
    match: /compare|table|versus|\bvs\.?\b|differen/i,
    variants: [COMPARE_A, COMPARE_B],
  },
  {
    id: "json",
    match: /json|extract|entit/i,
    variants: [JSON_A, JSON_B],
  },
  {
    id: "haiku",
    match: /haiku|poem|poetry/i,
    variants: [HAIKU_A, HAIKU_B],
  },
];

/** Prompts matching this produce a simulated API error */
export const ERROR_TRIGGER = /rate.?limit|\b429\b|simulate.*error/i;

function fallback(prompt: string): string {
  const trimmed = prompt.trim().replace(/\s+/g, " ");
  const quoted = trimmed.length > 80 ? `${trimmed.slice(0, 77)}…` : trimmed;
  return `This playground runs on canned responses, so I can't really answer *"${quoted}"*. Here's what a real response would include:

- A direct answer in the first sentence
- Supporting detail, formatted with **Markdown** where it helps
- Code in fenced blocks, such as \`print("hello")\`

Try one of the suggested prompts (retry logic, KV cache, model comparison, entity extraction, or a haiku) to see richer streamed output, including syntax-highlighted code and tables.`;
}

/** Families that favour each variant when sampling deterministically */
const FAMILY_BIAS: Record<ModelFamily, number> = {
  llama: 0,
  mistral: 0,
  gemma: 0,
  qwen: 1,
  deepseek: 1,
};

export function pickResponse(
  prompt: string,
  family: ModelFamily,
  temperature: number,
): string {
  const topic = TOPICS.find((candidate) => candidate.match.test(prompt));
  if (!topic) return fallback(prompt);

  const variants =
    family === "deepseek"
      ? topic.variants
      : topic.variants.map((variant) => stripThinking(variant));

  // Higher temperatures make it more likely to stray from the model's usual answer
  const flip = Math.random() < Math.min(temperature, 2) * 0.1;
  const index = flip ? 1 - FAMILY_BIAS[family] : FAMILY_BIAS[family];

  let text = variants[index % variants.length];
  if (family === "deepseek" && !text.startsWith("<think>")) {
    text = `<think>\nLet me make sure I understand the request, then answer concisely with an example.\n</think>\n${text}`;
  }
  return text;
}

function stripThinking(text: string): string {
  return text.replace(/^<think>[\s\S]*?<\/think>\n?/, "");
}

export const SUGGESTED_PROMPTS = [
  {
    title: "Write code",
    prompt:
      "Write a Python function that retries an HTTP request with exponential backoff.",
  },
  {
    title: "Explain a concept",
    prompt: "Explain how the KV cache speeds up LLM inference.",
  },
  {
    title: "Compare in a table",
    prompt: "Compare Llama 3.1 70B and Qwen 2.5 72B in a table.",
  },
  {
    title: "Extract JSON",
    prompt:
      "Extract the entities from this sentence as JSON: 'Jim Keller joined Tenstorrent in Toronto in 2021.'",
  },
];
