import { memo, type ReactNode } from "react";

import { Admonition } from "@tenstorrent/vesper/admonition";
import { Badge } from "@tenstorrent/vesper/badge";
import { IconButton } from "@tenstorrent/vesper/icon-button";
import { Bolt, Checkmark, Clock, Copy, Reset } from "@tenstorrent/vesper/icons";
import { Skeleton } from "@tenstorrent/vesper/skeleton";
import { StatusIndicator } from "@tenstorrent/vesper/status-indicator";
import { addToast } from "@tenstorrent/vesper/toast";
import { Tooltip } from "@tenstorrent/vesper/tooltip";
import { Typography } from "@tenstorrent/vesper/typography";

import { getModel } from "../data/models";
import { Markdown } from "../lib/markdown";
import {
  type ChatMessage,
  copyText,
  countTokens,
  formatCost,
  formatDecimal,
  formatMs,
  formatNumber,
  formatPrice,
  formatRate,
  type ResponseStats,
} from "../lib/types";
import { ModelIcon } from "./ModelIcon";

const STATUS_TEXT: Record<number, string> = {
  400: "Bad Request",
  401: "Unauthorized",
  429: "Too Many Requests",
  500: "Internal Server Error",
  503: "Service Unavailable",
};

export const UserMessage = memo(function UserMessage({
  message,
}: {
  message: ChatMessage;
}) {
  return (
    <div className="flex justify-end">
      <div className="max-w-[80%] rounded-vesper-3 bg-vesper-background-secondary px-vesper-4 py-vesper-3">
        <Typography
          variant="copy-md"
          className="whitespace-pre-wrap leading-vesper-normal [overflow-wrap:anywhere]"
        >
          {message.content}
        </Typography>
      </div>
    </div>
  );
});

interface StatProps {
  icon?: ReactNode;
  label: string;
  tooltip: string;
  /** Present when this stat is better than the other model's: the margin, in words, eg. "41 tok/s faster than Llama 3.1 70B" */
  win?: string;
}

function Stat({ icon, label, tooltip, win }: StatProps) {
  return (
    // When this stat is the better one, the tooltip gives the margin instead
    <Tooltip content={win ?? tooltip} maxWidth={280} delayDuration={200}>
      <span
        // The stat has no action, but keyboard users focus it to read its tooltip
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
        className={`inline-flex cursor-default items-center gap-vesper-1 whitespace-nowrap rounded-vesper-1 outline-none focus-visible:shadow-vesper-focus-ring forced-colors:focus-visible:outline-2 forced-colors:focus-visible:outline-[CanvasText] ${
          win ? "text-vesper-text-success" : "text-vesper-text-tertiary"
        }`}
      >
        {icon}
        <Typography as="span" variant="label-xs-mono" className="tabular-nums">
          {label}
        </Typography>
        {win && <Checkmark width={12} height={12} aria-hidden />}
        {win && <span className="sr-only">(better)</span>}
      </span>
    </Tooltip>
  );
}

/** The other model's reply to the same prompt, in compare mode */
export interface PeerComparison {
  peerName: string;
  peer: ResponseStats;
}

function wins(stats: ResponseStats, comparison?: PeerComparison) {
  if (!comparison) return {};
  const { peer, peerName } = comparison;
  const result: { ttft?: string; rate?: string; cost?: string } = {};
  if (stats.ttftMs < peer.ttftMs) {
    result.ttft = `First token ${formatMs(peer.ttftMs - stats.ttftMs)} sooner than ${peerName}`;
  }
  if (stats.tokensPerSec > peer.tokensPerSec) {
    result.rate = `${formatDecimal(stats.tokensPerSec - peer.tokensPerSec)} tok/s faster than ${peerName}`;
  }
  if (stats.cost < peer.cost) {
    const percent = Math.round((1 - stats.cost / peer.cost) * 100);
    result.cost = `${formatCost(peer.cost - stats.cost)} (${percent}%) cheaper than ${peerName}`;
  }
  return result;
}

interface AssistantMessageProps {
  message: ChatMessage;
  isLast: boolean;
  onRegenerate?: () => void;
  /** Present in compare mode once both sides have finished this turn */
  comparison?: PeerComparison;
}

function AssistantMessageImpl({
  message,
  isLast,
  onRegenerate,
  comparison,
}: AssistantMessageProps) {
  const model = getModel(message.modelId ?? "");
  const { status, stats } = message;
  const streaming = status === "streaming";
  const won = stats ? wins(stats, comparison) : {};

  const copy = async () => {
    const ok = await copyText(
      message.content.replace(/^<think>[\s\S]*?<\/think>\n?/, ""),
    );
    addToast(
      ok
        ? {
            content: "Response copied to clipboard",
            variant: "success",
            timeout: 2500,
          }
        : {
            content: "Couldn’t access the clipboard",
            variant: "warning",
            timeout: 4000,
          },
    );
  };

  return (
    <article
      className="message-enter group flex min-w-0 flex-col gap-vesper-3"
      aria-busy={status === "waiting" || streaming}
    >
      <header className="flex min-w-0 items-center gap-vesper-2">
        <span
          aria-hidden
          className="flex size-6 shrink-0 items-center justify-center rounded-vesper-2 border border-vesper-border-tertiary bg-vesper-background-secondary"
        >
          <ModelIcon family={model.family} size={14} />
        </span>
        <Typography
          as="h2"
          variant="copy-sm-bold"
          translate="no"
          className="min-w-0 truncate"
        >
          {model.name}
        </Typography>
        {status === "waiting" && (
          <StatusIndicator
            state="queued"
            animated
            label="Waiting for first token…"
            className="shrink-0"
          />
        )}
        {streaming && (
          <StatusIndicator
            state="progress"
            animated
            label="Streaming…"
            className="shrink-0"
          />
        )}
        {/* The live count is in the header, which keeps the body from gaining and losing a line around the stream */}
        {streaming && (
          <Typography
            as="span"
            variant="label-xs-mono"
            className="ml-auto shrink-0 tabular-nums text-vesper-text-tertiary"
          >
            {formatNumber(countTokens(message.content))}&nbsp;tokens
          </Typography>
        )}
      </header>

      {status === "waiting" && (
        <div className="flex flex-col gap-vesper-2">
          <output className="sr-only">Waiting for response…</output>
          <Skeleton shape="pill" height={12} width="92%" />
          <Skeleton shape="pill" height={12} width="78%" />
          <Skeleton shape="pill" height={12} width="55%" />
        </div>
      )}

      {status === "error" && message.error && (
        <Admonition
          variant="danger"
          subtle
          cta={
            onRegenerate
              ? { children: "Retry", onClick: onRegenerate }
              : undefined
          }
        >
          <span className="font-medium">
            {message.error.status}{" "}
            {STATUS_TEXT[message.error.status] ?? "Error"}.
          </span>{" "}
          {message.error.message}
        </Admonition>
      )}

      {(streaming || status === "done") && message.content && (
        <Markdown source={message.content} streaming={streaming} />
      )}

      {status === "done" && !message.content && (
        <Typography
          variant="copy-sm"
          className="italic text-vesper-text-tertiary"
        >
          {message.finishReason === "cancelled"
            ? "Stopped before the first token arrived."
            : message.stopSequence !== undefined
              ? "Empty response: the output began with a stop sequence."
              : "The model returned an empty response."}
        </Typography>
      )}

      {status === "done" && stats && (
        <footer className="flex flex-wrap items-center gap-x-vesper-4 gap-y-vesper-2 border-t border-vesper-border-tertiary pt-vesper-2">
          <Stat
            icon={<Clock width={14} height={14} aria-hidden />}
            label={formatMs(stats.ttftMs)}
            tooltip="Time to first token"
            win={won.ttft}
          />
          <Stat
            icon={<Bolt width={14} height={14} aria-hidden />}
            label={formatRate(stats.tokensPerSec)}
            tooltip="Decode throughput, excluding time to first token"
            win={won.rate}
          />
          <Stat
            label={`${formatNumber(stats.inputTokens)} in · ${formatNumber(stats.outputTokens)} out`}
            tooltip="Prompt tokens (system + history) and completion tokens"
          />
          <Stat
            label={formatCost(stats.cost)}
            tooltip={`${formatPrice(model.priceIn)} / 1M input · ${formatPrice(model.priceOut)} / 1M output`}
            win={won.cost}
          />
          {message.finishReason === "length" && (
            <Tooltip
              content="Output hit the Max tokens limit. Raise it to get the full response."
              delayDuration={200}
            >
              <Badge
                size="sm"
                variant="warning"
                subtle
                tabIndex={0}
                translate="no"
              >
                max_tokens reached
              </Badge>
            </Tooltip>
          )}
          {message.stopSequence !== undefined && (
            <Tooltip
              content="Generation ended at a stop sequence, which isn’t included in the output."
              delayDuration={200}
            >
              <Badge
                size="sm"
                variant="info"
                subtle
                tabIndex={0}
                translate="no"
                className="max-w-48 font-vesper-mono"
              >
                <span className="truncate">{`stop: ${JSON.stringify(message.stopSequence)}`}</span>
              </Badge>
            </Tooltip>
          )}
          {message.finishReason === "cancelled" && (
            <Badge size="sm" variant="contrast" subtle>
              Stopped
            </Badge>
          )}
          <div
            className={`ml-auto flex items-center gap-vesper-1 transition-opacity duration-vesper-fast group-focus-within:opacity-100 group-hover:opacity-100 ${
              isLast ? "" : "[@media(hover:hover)]:opacity-0"
            }`}
          >
            <Tooltip content="Copy response" delayDuration={200}>
              <IconButton
                size="xs"
                variant="ghost"
                icon={<Copy />}
                aria-label="Copy response"
                onClick={copy}
              />
            </Tooltip>
            {isLast && onRegenerate && (
              <Tooltip content="Regenerate" delayDuration={200}>
                <IconButton
                  size="xs"
                  variant="ghost"
                  icon={<Reset />}
                  aria-label="Regenerate response"
                  onClick={onRegenerate}
                />
              </Tooltip>
            )}
          </div>
        </footer>
      )}
    </article>
  );
}

/**
 * Memoized so that only the streaming message re-renders per token. The
 * comparison is rebuilt every render. Compare it by the peer stats in it.
 */
export const AssistantMessage = memo(
  AssistantMessageImpl,
  (previous, next) =>
    previous.message === next.message &&
    previous.isLast === next.isLast &&
    previous.onRegenerate === next.onRegenerate &&
    previous.comparison?.peer === next.comparison?.peer &&
    previous.comparison?.peerName === next.comparison?.peerName,
);
