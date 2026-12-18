import { Fragment, type ReactNode } from "react";

import { Code } from "@tenstorrent/vesper/code";
import { Document, Lock } from "@tenstorrent/vesper/icons";
import { Material } from "@tenstorrent/vesper/material";
import { Typography } from "@tenstorrent/vesper/typography";

import type { Conversation, Customer, Message } from "../data/types";

import { agentOf, ME } from "../data/seed";
import { MINUTE } from "../lib/clock";
import { fillTokens, stamp } from "../lib/format";
import { AgentAvatar, initialsOf } from "./atoms";

/** inline `code` and @mentions inside a paragraph */
function inline(text: string, key: string): ReactNode[] {
  return text.split(/(`[^`]+`|@[A-ZÀ-Ý][\wáéíóúñç]+)/g).map((part, i) => {
    if (part.startsWith("`") && part.endsWith("`"))
      return <Code key={`${key}-${i}`}>{part.slice(1, -1)}</Code>;
    if (part.startsWith("@"))
      return (
        <span
          key={`${key}-${i}`}
          className="font-medium text-vesper-text-primary"
        >
          {part}
        </span>
      );
    return <Fragment key={`${key}-${i}`}>{part}</Fragment>;
  });
}

export function MessageBody({ body }: { body: string }) {
  const blocks = body
    .split(/(```[\s\S]*?```)/g)
    .filter((block) => block.trim());
  return (
    <div className="flex max-w-[68ch] flex-col gap-vesper-3">
      {blocks.map((block, i) => {
        if (block.startsWith("```"))
          return (
            <Material
              key={i}
              variant="inset"
              as="pre"
              className="pane-scroll m-0 overflow-x-auto px-vesper-3 py-vesper-2"
            >
              <Typography
                as="code"
                variant="copy-xs-mono"
                className="text-vesper-text-secondary"
              >
                {block.replace(/^```\w*\n?|```$/g, "").replace(/\n$/, "")}
              </Typography>
            </Material>
          );
        return block
          .trim()
          .split(/\n{2,}/)
          .map((paragraph, j) => (
            <Typography
              key={`${i}-${j}`}
              variant="copy-sm"
              className="prose-body text-vesper-text-primary"
            >
              {inline(paragraph, `${i}-${j}`)}
            </Typography>
          ));
      })}
    </div>
  );
}

function PersonAvatar({ name, size = 28 }: { name: string; size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center rounded-full border border-vesper-border-secondary bg-vesper-background-secondary text-vesper-text-secondary"
      style={{ width: size, height: size }}
    >
      <Typography
        as="span"
        variant="label-xxs-bold"
        className="tracking-vesper-wide"
      >
        {initialsOf(name)}
      </Typography>
    </span>
  );
}

function Attachments({
  files,
}: {
  files: NonNullable<Message["attachments"]>;
}) {
  return (
    <ul className="m-0 flex list-none flex-wrap gap-vesper-2 p-0">
      {files.map((file) => (
        <li
          key={file.name}
          className="flex items-center gap-vesper-2 rounded-vesper-1 border border-vesper-border-tertiary px-vesper-2 py-vesper-1"
        >
          <Document
            style={{ width: 16, height: 16 }}
            className="text-vesper-icon-tertiary"
            aria-hidden="true"
          />
          <Typography as="span" variant="label-sm" translate="no">
            {file.name}
          </Typography>
          <Typography
            as="span"
            variant="label-xs"
            className="text-vesper-text-tertiary"
          >
            {file.size}
          </Typography>
        </li>
      ))}
    </ul>
  );
}

function Event({ message, now }: { message: Message; now: number }) {
  const agent = agentOf(message.author);
  return (
    <div className="flex items-center gap-vesper-3 py-vesper-1">
      <span className="flex w-7 justify-center">
        {agent ? <AgentAvatar agent={agent} size={16} /> : null}
      </span>
      <Typography variant="copy-xs" className="text-vesper-text-tertiary">
        <span className="text-vesper-text-secondary">
          {message.author === ME ? "You" : (agent?.name ?? message.author)}
        </span>{" "}
        {message.body} ·{" "}
        <time className="tabular-nums">{stamp(message.at, now)}</time>
      </Typography>
    </div>
  );
}

function Note({ message, now }: { message: Message; now: number }) {
  const agent = agentOf(message.author);
  return (
    <article className="note-well flex flex-col gap-vesper-2 rounded-vesper-2 px-vesper-4 py-vesper-3">
      <header className="flex items-center gap-vesper-2">
        <Lock
          style={{ width: 14, height: 14 }}
          className="text-vesper-icon-tertiary"
          aria-hidden="true"
        />
        <Typography
          as="span"
          variant="label-xs"
          className="text-vesper-text-tertiary"
        >
          Internal note
        </Typography>
        <span className="text-vesper-text-tertiary" aria-hidden="true">
          ·
        </span>
        {agent && <AgentAvatar agent={agent} size={16} />}
        <Typography as="span" variant="label-sm-bold">
          {message.author === ME ? "You" : (agent?.name ?? message.author)}
        </Typography>
        <Typography
          as="time"
          variant="label-xs"
          className="ml-auto tabular-nums text-vesper-text-tertiary"
        >
          {stamp(message.at, now)}
        </Typography>
      </header>
      <MessageBody body={message.body} />
    </article>
  );
}

export function Thread({
  conversation,
  customer,
  now,
}: {
  conversation: Conversation;
  customer: Customer;
  now: number;
}) {
  const items = conversation.messages;
  const latestCustomer = items.findLast((m) => m.kind === "customer")?.id;
  return (
    <ol className="m-0 flex list-none flex-col gap-vesper-5 p-0">
      {items.map((message, index) => {
        if (message.kind === "event")
          return (
            <li key={message.id}>
              <Event message={message} now={now} />
            </li>
          );
        if (message.kind === "note")
          return (
            <li key={message.id}>
              <Note message={message} now={now} />
            </li>
          );
        const previous = items[index - 1];
        // chat messages from the same person a moment apart read as one turn
        const continued =
          previous &&
          previous.kind === message.kind &&
          previous.author === message.author &&
          message.at - previous.at < 5 * MINUTE;
        const agent =
          message.kind === "agent" ? agentOf(message.author) : undefined;
        const body = fillTokens(
          message.body,
          message.at,
          message.kind === "customer" ? customer.contact.timeZone : undefined,
        );
        return (
          <li
            key={message.id}
            className={continued ? "-mt-vesper-3" : ""}
            data-latest-customer={
              message.id === latestCustomer ? "" : undefined
            }
          >
            <article
              className={`flex gap-vesper-3 ${message.sending ? "opacity-70" : ""}`}
            >
              <span className="flex w-7 shrink-0 justify-center">
                {!continued &&
                  (agent ? (
                    <AgentAvatar agent={agent} size={28} />
                  ) : (
                    <PersonAvatar name={message.author} />
                  ))}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-vesper-2">
                {!continued && (
                  <header className="flex min-w-0 items-baseline gap-vesper-2 pt-vesper-1">
                    <Typography
                      as="span"
                      variant="label-md-bold"
                      className="truncate"
                    >
                      {agent
                        ? agent.id === ME
                          ? "You"
                          : agent.name
                        : message.author}
                    </Typography>
                    <Typography
                      as="span"
                      variant="label-xs"
                      className="truncate text-vesper-text-tertiary"
                    >
                      {agent ? "Kestrel support" : customer.name}
                    </Typography>
                    <Typography
                      as="time"
                      variant="label-xs"
                      className="ml-auto shrink-0 tabular-nums text-vesper-text-tertiary"
                    >
                      {message.sending ? "Sending…" : stamp(message.at, now)}
                    </Typography>
                  </header>
                )}
                <MessageBody body={body} />
                {message.attachments && (
                  <Attachments files={message.attachments} />
                )}
              </div>
            </article>
          </li>
        );
      })}
    </ol>
  );
}
