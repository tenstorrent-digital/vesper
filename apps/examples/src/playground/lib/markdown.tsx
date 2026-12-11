import { Fragment, type ReactNode, useState } from "react";

import { Accordion } from "@tenstorrent/vesper/accordion";
import { Code } from "@tenstorrent/vesper/code";
import { Typography } from "@tenstorrent/vesper/typography";

import { CodeBlock } from "../components/CodeBlock";

/**
 * A deliberately small Markdown renderer for model output. It handles the
 * subset LLMs actually produce (headings, paragraphs, lists, tables,
 * blockquotes, fenced code, inline code/bold/italic/links) and tolerates
 * partial input, since it re-renders on every streamed token.
 */

type Block =
  | { type: "heading"; level: number; text: string }
  | { type: "paragraph"; text: string }
  | { type: "list"; ordered: boolean; start: number; items: string[] }
  | { type: "table"; header: string[]; rows: string[][] }
  | { type: "quote"; text: string }
  | { type: "code"; lang: string; code: string; open: boolean };

const FENCE = /^```\s*([\w+-]*)\s*$/;
const HEADING = /^(#{1,6})\s+(.*)$/;
const UL_ITEM = /^\s*[-*+]\s+(.*)$/;
const OL_ITEM = /^\s*(\d+)[.)]\s+(.*)$/;
const TABLE_ROW = /^\s*\|.*\|?\s*$/;
const TABLE_DIVIDER = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;

function splitRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

export function parseBlocks(source: string): Block[] {
  const lines = source.split("\n");
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i++;
      continue;
    }

    const fence = line.match(FENCE);
    if (fence) {
      const body: string[] = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i]))
        body.push(lines[i++]);
      const open = i >= lines.length;
      i++;
      blocks.push({
        type: "code",
        lang: fence[1] || "text",
        code: body.join("\n"),
        open,
      });
      continue;
    }

    const heading = line.match(HEADING);
    if (heading) {
      blocks.push({
        type: "heading",
        level: heading[1].length,
        text: heading[2],
      });
      i++;
      continue;
    }

    if (
      TABLE_ROW.test(line) &&
      i + 1 < lines.length &&
      TABLE_DIVIDER.test(lines[i + 1])
    ) {
      const header = splitRow(line);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length && TABLE_ROW.test(lines[i]))
        rows.push(splitRow(lines[i++]));
      blocks.push({ type: "table", header, rows });
      continue;
    }

    if (UL_ITEM.test(line) || OL_ITEM.test(line)) {
      const ordered = OL_ITEM.test(line);
      const pattern = ordered ? OL_ITEM : UL_ITEM;
      const start = ordered ? Number(line.match(OL_ITEM)![1]) : 1;
      const items: string[] = [];
      while (i < lines.length && pattern.test(lines[i])) {
        const match = lines[i].match(pattern)!;
        items.push(ordered ? match[2] : match[1]);
        i++;
      }
      blocks.push({ type: "list", ordered, start, items });
      continue;
    }

    if (line.startsWith(">")) {
      const quote: string[] = [];
      while (i < lines.length && lines[i].startsWith(">")) {
        quote.push(lines[i].replace(/^>\s?/, ""));
        i++;
      }
      blocks.push({ type: "quote", text: quote.join(" ") });
      continue;
    }

    const paragraph: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !FENCE.test(lines[i]) &&
      !HEADING.test(lines[i]) &&
      !UL_ITEM.test(lines[i]) &&
      !OL_ITEM.test(lines[i]) &&
      !lines[i].startsWith(">") &&
      !(TABLE_ROW.test(lines[i]) && TABLE_DIVIDER.test(lines[i + 1] ?? ""))
    ) {
      paragraph.push(lines[i++]);
    }
    if (paragraph.length)
      blocks.push({ type: "paragraph", text: paragraph.join("\n") });
    else i++;
  }

  return blocks;
}

const INLINE = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*\s][^*]*\*|\[[^\]]+\]\([^)]+\))/g;

export function renderInline(source: string): ReactNode {
  // Hide a dangling `**` or backtick while a span is still streaming in
  let text = source;
  if ((text.match(/\*\*/g)?.length ?? 0) % 2 === 1) {
    const index = text.lastIndexOf("**");
    text = text.slice(0, index) + text.slice(index + 2);
  }
  if ((text.match(/`/g)?.length ?? 0) % 2 === 1) {
    const index = text.lastIndexOf("`");
    text = text.slice(0, index) + text.slice(index + 1);
  }
  if (/(^|[^*])\*$/.test(text) && (text.match(/\*/g)?.length ?? 0) % 2 === 1) {
    text = text.slice(0, -1);
  }
  const parts = text.split(INLINE);
  return parts.map((part, index) => {
    if (!part) return null;
    if (part.startsWith("`") && part.endsWith("`") && part.length > 1) {
      return <Code key={index}>{part.slice(1, -1)}</Code>;
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length > 3) {
      return (
        <strong key={index} className="font-medium">
          {renderInline(part.slice(2, -2))}
        </strong>
      );
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return <em key={index}>{renderInline(part.slice(1, -1))}</em>;
    }
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) {
      return (
        <a
          key={index}
          href={link[2]}
          target="_blank"
          rel="noreferrer"
          className="text-vesper-text-link-default underline underline-offset-2 hover:text-vesper-text-link-hover"
        >
          {link[1]}
        </a>
      );
    }
    return <Fragment key={index}>{part}</Fragment>;
  });
}

/** Message headers are h2, so answer headings start at h3 */
const HEADING_TAGS = ["h3", "h4", "h5", "h6"] as const;

const HEADING_VARIANTS = ["heading-sm", "heading-xs", "copy-md-bold"] as const;

/** Running text in answers uses Vesper's copy-md, with more leading and a readable measure */
const PROSE = "max-w-[70ch] leading-vesper-normal [overflow-wrap:anywhere]";

/** Values like 70.6B, ~83.6, $0.59, 128K, 12%: right-aligned in tables */
const NUMERIC_CELL =
  /^[~≈<>]?\s*[$€£]?\s*-?\d[\d,.]*\s*(%|[KMBT]|ms|s|GB|MB)?$/i;

function numericColumns(block: Extract<Block, { type: "table" }>) {
  return block.header.map((_, column) => {
    const cells = block.rows.map((row) =>
      (row[column] ?? "").replace(/[*`]/g, "").trim(),
    );
    return (
      cells.length > 0 &&
      cells.every((cell) => cell === "" || NUMERIC_CELL.test(cell))
    );
  });
}

function renderBlock(
  block: Block,
  index: number,
  isLast: boolean,
  caret: ReactNode,
) {
  const trailing = isLast ? caret : null;

  switch (block.type) {
    case "heading": {
      const tag = HEADING_TAGS[Math.min(block.level, HEADING_TAGS.length) - 1];
      const variant =
        HEADING_VARIANTS[Math.min(block.level, HEADING_VARIANTS.length) - 1];
      return (
        <Typography
          key={index}
          as={tag}
          variant={variant}
          className={`${PROSE} mt-vesper-2 text-balance`}
        >
          {renderInline(block.text)}
          {trailing}
        </Typography>
      );
    }
    case "paragraph":
      return (
        <Typography
          key={index}
          variant="copy-md"
          className={`${PROSE} whitespace-pre-wrap`}
        >
          {renderInline(block.text)}
          {trailing}
        </Typography>
      );
    case "list": {
      const ListTag = block.ordered ? "ol" : "ul";
      return (
        <ListTag
          key={index}
          start={block.ordered ? block.start : undefined}
          className={`flex max-w-[70ch] flex-col gap-vesper-2 pl-vesper-6 ${block.ordered ? "list-decimal" : "list-disc"} marker:text-vesper-text-tertiary`}
        >
          {block.items.map((item, itemIndex) => (
            <Typography
              key={itemIndex}
              as="li"
              variant="copy-md"
              className={PROSE}
            >
              {renderInline(item)}
              {itemIndex === block.items.length - 1 ? trailing : null}
            </Typography>
          ))}
        </ListTag>
      );
    }
    case "table": {
      const numeric = numericColumns(block);
      return (
        <div key={index} className="scrollbar-thin my-vesper-1 overflow-x-auto">
          <table className="md-table">
            <thead>
              <tr>
                {block.header.map((cell, cellIndex) => (
                  <th
                    key={cellIndex}
                    scope="col"
                    data-numeric={numeric[cellIndex] || undefined}
                  >
                    {renderInline(cell)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {block.header.map((_, cellIndex) => (
                    <td
                      key={cellIndex}
                      data-numeric={numeric[cellIndex] || undefined}
                    >
                      {renderInline(row[cellIndex] ?? "")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {trailing}
        </div>
      );
    }
    case "quote":
      return (
        <Typography
          key={index}
          as="blockquote"
          variant="copy-md"
          className={`${PROSE} border-l-2 border-vesper-border-secondary pl-vesper-4 text-vesper-text-secondary`}
        >
          {renderInline(block.text)}
          {trailing}
        </Typography>
      );
    case "code":
      return (
        <div key={index} className="my-vesper-1 min-w-0">
          <CodeBlock
            lang={block.lang}
            showLineNumbers={block.code.split("\n").length > 10}
          >
            {block.code}
          </CodeBlock>
        </div>
      );
    default:
      return null;
  }
}

/** Collapsible `<think>` section: open while the model reasons, collapses once it answers */
function Reasoning({
  text,
  thinking,
  streaming,
}: {
  text: string;
  thinking: boolean;
  streaming: boolean;
}) {
  const [open, setOpen] = useState(thinking);
  // Collapse once the model starts answering
  const [wasThinking, setWasThinking] = useState(thinking);
  if (thinking !== wasThinking) {
    setWasThinking(thinking);
    if (!thinking) setOpen(false);
  }

  return (
    <Accordion
      title={thinking ? "Thinking…" : "Reasoning"}
      open={open}
      onOpenChange={setOpen}
    >
      <Typography
        variant="copy-sm"
        className="max-w-[70ch] whitespace-pre-wrap text-vesper-text-tertiary [overflow-wrap:anywhere]"
      >
        {text}
        {thinking && streaming ? (
          <span className="stream-caret" aria-hidden />
        ) : null}
      </Typography>
    </Accordion>
  );
}

interface MarkdownProps {
  source: string;
  streaming?: boolean;
}

/** Renders model output, including `<think>` reasoning as a collapsible section */
export function Markdown({ source, streaming = false }: MarkdownProps) {
  let reasoning: string | null = null;
  let reasoningOpen = false;
  let body = source;

  const think = source.match(/^<think>\n?([\s\S]*?)(<\/think>\n?|$)/);
  if (think) {
    reasoning = think[1].trim();
    reasoningOpen = !think[2];
    body = source.slice(think[0].length);
  }

  const blocks = parseBlocks(body);
  const caret = streaming ? (
    <span className="stream-caret" aria-hidden />
  ) : null;
  const lastBlock = blocks[blocks.length - 1];
  const caretAfterBlocks =
    streaming && (!lastBlock || lastBlock.type === "code") && !reasoningOpen;

  return (
    <div className="flex min-w-0 flex-col gap-vesper-3">
      {reasoning !== null && (
        <Reasoning
          text={reasoning}
          thinking={reasoningOpen}
          streaming={streaming}
        />
      )}
      {blocks.map((block, index) =>
        renderBlock(
          block,
          index,
          index === blocks.length - 1 && !reasoningOpen,
          caret,
        ),
      )}
      {caretAfterBlocks && (
        <span>
          <span className="stream-caret" aria-hidden />
        </span>
      )}
    </div>
  );
}
