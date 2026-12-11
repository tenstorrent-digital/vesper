import type { SamplingParams } from "./types";

export const API_BASE_URL = "https://api.inference.tenstorrent.com/v1";
export const API_KEY_ENV = "TT_API_KEY";

export type CodeLanguage = "curl" | "python" | "javascript";

export const CODE_LANGUAGES: {
  value: CodeLanguage;
  label: string;
  lang: string;
}[] = [
  { value: "curl", label: "cURL", lang: "bash" },
  { value: "python", label: "Python", lang: "python" },
  { value: "javascript", label: "JavaScript", lang: "javascript" },
];

export interface RequestMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface RequestSpec {
  model: string;
  messages: RequestMessage[];
  params: SamplingParams;
}

/** The JSON body sent to `/chat/completions`, omitting defaults where the API would */
export function buildRequestBody({ model, messages, params }: RequestSpec) {
  const body: Record<string, unknown> = {
    model,
    messages,
    temperature: params.temperature,
    top_p: params.topP,
    top_k: params.topK,
    max_tokens: params.maxTokens,
  };
  if (params.frequencyPenalty !== 0)
    body.frequency_penalty = params.frequencyPenalty;
  if (params.presencePenalty !== 0)
    body.presence_penalty = params.presencePenalty;
  if (params.stop.length) body.stop = params.stop;
  if (params.seed !== null) body.seed = params.seed;
  if (params.stream) {
    body.stream = true;
    body.stream_options = { include_usage: true };
  }
  return body;
}

/** An object key in JS: unquoted where it's a valid identifier */
function jsKey(name: string) {
  return /^[A-Za-z_$][\w$]*$/.test(name) ? name : JSON.stringify(name);
}

/** Serializes to a JS literal with unquoted keys where possible */
function toJs(value: unknown, depth = 0): string {
  const pad = "  ".repeat(depth + 1);
  const closePad = "  ".repeat(depth);
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) {
    if (value.every((item) => typeof item !== "object")) {
      return `[${value.map((item) => toJs(item)).join(", ")}]`;
    }
    return `[\n${value.map((item) => pad + toJs(item, depth + 1)).join(",\n")},\n${closePad}]`;
  }
  const entries: [string, unknown][] = Object.entries(value);
  if (
    depth > 1 ||
    entries.every(([, item]) => typeof item !== "object" || item === null)
  ) {
    if (depth > 0) {
      return `{ ${entries.map(([name, item]) => `${jsKey(name)}: ${toJs(item, depth + 1)}`).join(", ")} }`;
    }
  }
  return `{\n${entries.map(([name, item]) => `${pad}${jsKey(name)}: ${toJs(item, depth + 1)}`).join(",\n")},\n${closePad}}`;
}

function shellQuote(text: string) {
  return `'${text.replace(/'/g, `'\\''`)}'`;
}

function toPython(value: unknown, depth = 0): string {
  const pad = "    ".repeat(depth + 1);
  const closePad = "    ".repeat(depth);
  if (value === null) return "None";
  if (value === true) return "True";
  if (value === false) return "False";
  if (typeof value === "string") return JSON.stringify(value);
  if (typeof value === "number") return String(value);
  if (Array.isArray(value)) {
    if (value.every((item) => typeof item !== "object")) {
      return `[${value.map((item) => toPython(item)).join(", ")}]`;
    }
    return `[\n${value.map((item) => pad + toPython(item, depth + 1)).join(",\n")},\n${closePad}]`;
  }
  const entries: [string, unknown][] = Object.entries(value ?? {});
  return `{${entries.map(([key, item]) => `${JSON.stringify(key)}: ${toPython(item, depth + 1)}`).join(", ")}}`;
}

export function generateCode(
  language: CodeLanguage,
  spec: RequestSpec,
): string {
  const body = buildRequestBody(spec);
  const { params } = spec;

  if (language === "curl") {
    return [
      `curl ${API_BASE_URL}/chat/completions \\`,
      `  -H "Authorization: Bearer $${API_KEY_ENV}" \\`,
      `  -H "Content-Type: application/json" \\`,
      params.stream ? "  -N \\" : null,
      `  -d ${shellQuote(JSON.stringify(body, null, 2))}`,
    ]
      .filter(Boolean)
      .join("\n");
  }

  // Both SDK samples use the OpenAI-compatible client
  const { model, messages, stream, stream_options, top_k, ...rest } = body;
  void stream_options;

  if (language === "python") {
    const kwargs = Object.entries(rest)
      .map(([key, value]) => `    ${key}=${toPython(value, 1)},`)
      .join("\n");
    const extra = `    extra_body={"top_k": ${toPython(top_k)}},`;
    const lines = [
      "import os",
      "",
      "from openai import OpenAI",
      "",
      "client = OpenAI(",
      `    base_url="${API_BASE_URL}",`,
      `    api_key=os.environ["${API_KEY_ENV}"],`,
      ")",
      "",
      `${stream ? "stream" : "completion"} = client.chat.completions.create(`,
      `    model=${JSON.stringify(model)},`,
      `    messages=${toPython(messages, 1)},`,
      kwargs,
      extra,
      stream ? "    stream=True," : null,
      ")",
      "",
    ].filter((line) => line !== null);

    if (stream) {
      lines.push(
        "for chunk in stream:",
        "    if chunk.choices and chunk.choices[0].delta.content:",
        '        print(chunk.choices[0].delta.content, end="", flush=True)',
      );
    } else {
      lines.push("print(completion.choices[0].message.content)");
    }
    return lines.join("\n");
  }

  const options = {
    model,
    messages,
    ...rest,
    top_k,
    ...(stream ? { stream: true } : {}),
  };
  const lines = [
    'import OpenAI from "openai";',
    "",
    "const client = new OpenAI({",
    `  baseURL: "${API_BASE_URL}",`,
    `  apiKey: process.env.${API_KEY_ENV},`,
    "});",
    "",
    `const ${stream ? "stream" : "completion"} = await client.chat.completions.create(${toJs(options)});`,
    "",
  ];
  if (stream) {
    lines.push(
      "for await (const chunk of stream) {",
      '  process.stdout.write(chunk.choices[0]?.delta?.content ?? "");',
      "}",
    );
  } else {
    lines.push("console.log(completion.choices[0].message.content);");
  }
  return lines.join("\n");
}
