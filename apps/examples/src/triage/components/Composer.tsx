import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { Button } from "@tenstorrent/vesper/button";
import { IconButton } from "@tenstorrent/vesper/icon-button";
import { Document, Lock } from "@tenstorrent/vesper/icons";
import { Modal } from "@tenstorrent/vesper/modal";
import { TextArea } from "@tenstorrent/vesper/text-area";
import { Toggle } from "@tenstorrent/vesper/toggle";
import { Tooltip } from "@tenstorrent/vesper/tooltip";
import { Typography } from "@tenstorrent/vesper/typography";

import type { Agent, Conversation, Customer } from "../data/types";

import { usePresence } from "../data/presence";
import { agentById, ME } from "../data/seed";
import { addNote, assign } from "../data/store";
import {
  recentTeammateReply,
  sendAndToast,
  type TriageContext,
} from "../lib/actions";
import { now as clockNow } from "../lib/clock";
import { long } from "../lib/format";
import { START_STATE } from "../lib/params";
import { focusComposer, setUI, useUI } from "../lib/ui";
import { AgentAvatar, Kbd, UnassignedAvatar } from "./atoms";

const drafts = new Map<string, string>();
// "?state=collision": you were halfway through an answer to Dana when Tomás sent his
if (START_STATE === "collision")
  drafts.set(
    "c-1042",
    "Hi Dana,\n\nThanks for the request ID. It was on our side: the signing secret never reached our delivery workers. A fix is going out now.",
  );
/** focus requests already served, so a new conversation doesn't steal focus on mount */
let servedFocus = 0;
const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
const MOD = isMac ? "⌘" : "Ctrl";
const openReplies = () => setUI({ modal: "replies" });

/**
 * Whose this is, said above the box: a teammate's (and whether they're writing
 * now), nobody's, or closed. For your own conversations the line is left out.
 */
function OwnerLine({ conversation }: { conversation: Conversation }) {
  const here = usePresence(conversation.id);
  const owner = conversation.assignee ? agentById[conversation.assignee] : null;
  if (conversation.status === "closed")
    return (
      <Typography
        as="p"
        variant="label-xs"
        className="m-0 text-vesper-text-tertiary"
      >
        Closed. Replying reopens it.
      </Typography>
    );
  if (owner?.id === ME) return null;
  const visitor = here && here.agent !== ME ? agentById[here.agent] : null;
  const activity = visitor
    ? here!.replying
      ? `${visitor.id === owner?.id ? "" : `${visitor.first} `}${visitor.id === owner?.id ? "replying now" : "is replying"}`
      : visitor.id === owner?.id
        ? "has it open"
        : `${visitor.first} has it open`
    : null;
  return (
    <div className="flex min-w-0 items-center gap-vesper-2">
      {owner ? (
        <AgentAvatar agent={owner} size={16} here={visitor?.id === owner.id} />
      ) : visitor ? (
        <AgentAvatar agent={visitor} size={16} here />
      ) : (
        <UnassignedAvatar size={16} />
      )}
      <Typography
        as="span"
        variant="label-xs"
        className="min-w-0 truncate text-vesper-text-secondary"
      >
        {owner ? `${owner.name} owns this` : "Nobody owns this"}
        {activity && (
          <span
            className={
              here?.replying
                ? "text-vesper-text-primary"
                : "text-vesper-text-tertiary"
            }
          >
            {" "}
            · {activity}
          </span>
        )}
      </Typography>
      <Button
        size="xs"
        variant="ghost"
        className="ml-auto shrink-0"
        onClick={() => assign(conversation.id, ME)}
      >
        <span className="inline-flex items-center gap-vesper-1">
          Take it
          <Kbd className="kbd-hint h-vesper-4 min-w-vesper-4">I</Kbd>
        </span>
      </Button>
    </div>
  );
}

export function Composer({
  conversation,
  customer,
  context,
  phone,
}: {
  conversation: Conversation;
  customer: Customer;
  context: TriageContext;
  phone: boolean;
}) {
  const mode = useUI((ui) => ui.composerMode);
  const focusRequest = useUI((ui) => ui.composerFocus);
  const insert = useUI((ui) => ui.insert);
  const [draft, setDraft] = useState(() => drafts.get(conversation.id) ?? "");
  const [focused, setFocused] = useState(false);
  const [collision, setCollision] = useState<{
    agent: Agent;
    at: number;
    body: string;
    andClose: boolean;
  } | null>(null);
  const confirmed = useRef(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  const id = conversation.id;

  // a new conversation brings back the draft saved for it
  const [draftFor, setDraftFor] = useState(id);
  if (draftFor !== id) {
    setDraftFor(id);
    setDraft(drafts.get(id) ?? "");
  }

  useLayoutEffect(() => {
    // focus lands before the next keystroke: the box is already expanded in this render
    if (focusRequest > servedFocus) {
      servedFocus = focusRequest;
      // R and N ask through the store. Once this request is served, `focused` keeps the box open
      // oxlint-disable-next-line react/set-state-in-effect
      setFocused(true);
      ref.current?.focus();
    }
  }, [focusRequest]);

  // a saved reply was picked
  useEffect(() => {
    if (!insert) return;
    // the picked reply arrives through the store: add it to the draft once, then clear the request
    // oxlint-disable-next-line react/set-state-in-effect
    setDraft((current) => {
      const next = current.trim()
        ? `${current.trimEnd()}\n\n${insert.text}`
        : insert.text;
      drafts.set(id, next);
      return next;
    });
    setUI({ insert: null, composerMode: "reply" });
    setFocused(true);
    requestAnimationFrame(() => {
      const node = ref.current;
      if (!node) return;
      node.focus();
      node.setSelectionRange(node.value.length, node.value.length);
    });
  }, [insert, id]);

  const update = (value: string) => {
    drafts.set(id, value);
    setDraft(value);
  };

  const submit = (andClose = false) => {
    const body = draft.trim();
    if (!body) return;
    if (mode === "note") {
      update("");
      addNote(id, body);
      return;
    }
    // a teammate just answered: ask once before the customer gets two replies
    const teammate = recentTeammateReply(id);
    if (teammate && !confirmed.current) {
      const theirs = conversation.messages.findLast((m) => m.kind === "agent");
      setCollision({ ...teammate, body: theirs?.body ?? "", andClose });
      return;
    }
    update("");
    sendAndToast(id, body, {
      andClose,
      context,
      restoreDraft: (text) => {
        drafts.set(id, text);
        setDraft(text);
      },
    });
    ref.current?.blur();
  };

  const note = mode === "note";
  const recipient =
    conversation.channel === "email"
      ? `${customer.contact.name} <${customer.contact.email}>`
      : `${customer.contact.name}, in chat`;

  const collisionAgo = collision
    ? (() => {
        const seconds = Math.max(
          1,
          Math.round((clockNow() - collision.at) / 1000),
        );
        return seconds < 60
          ? `${seconds}\u00a0seconds`
          : long(clockNow() - collision.at);
      })()
    : "";
  const collisionModal = (
    <Modal
      open={collision !== null}
      onOpenChange={(open) => !open && setCollision(null)}
      title={
        collision
          ? `${collision.agent.first} replied ${collisionAgo} ago`
          : "A teammate replied"
      }
      description={`${customer.contact.first} already has an answer from ${collision?.agent.first ?? "a teammate"}. Send yours too?`}
    >
      <div className="flex flex-col gap-vesper-6">
        {collision?.body && (
          <blockquote className="m-0 border-l-2 border-vesper-border-secondary pl-vesper-3">
            <Typography
              variant="copy-sm"
              className="line-clamp-3 text-vesper-text-secondary"
            >
              {collision.body
                .split(/\n+/)
                .filter(Boolean)
                .slice(0, 3)
                .join(" ")}
            </Typography>
          </blockquote>
        )}
        <div className="flex justify-end gap-vesper-3">
          <Button
            variant="tertiary"
            size="sm"
            onClick={() => {
              setCollision(null);
              setUI((ui) => ({ threadBottom: ui.threadBottom + 1 }));
            }}
          >
            Keep editing
          </Button>
          <Button
            size="sm"
            onClick={() => {
              const andClose = collision?.andClose ?? false;
              confirmed.current = true;
              setCollision(null);
              submit(andClose);
            }}
          >
            Send mine too
          </Button>
        </div>
      </div>
    </Modal>
  );

  // the composer waits as one line until you need it. That leaves the height to the thread.
  const wantsFocus = focusRequest > servedFocus;
  if (!focused && !draft.trim() && !wantsFocus)
    return (
      <div className="flex flex-col gap-vesper-2 border-t border-vesper-border-tertiary bg-vesper-background-primary px-vesper-4 pt-vesper-3 pb-[calc(var(--vesper-spacing-3)+env(safe-area-inset-bottom))] lg:px-vesper-6 [&>*]:max-w-[48rem]">
        <OwnerLine conversation={conversation} />
        <div className="flex items-center gap-vesper-2">
          <button
            type="button"
            onClick={() => focusComposer("reply")}
            className="flex h-vesper-10 min-w-0 flex-1 cursor-text items-center gap-vesper-2 rounded-vesper-2 border border-vesper-border-secondary bg-vesper-tint-neutral-100 px-vesper-3 text-left text-vesper-text-tertiary transition-colors duration-vesper-fast hover:border-vesper-border-primary focus-visible:shadow-vesper-focus-ring focus-visible:outline-none"
          >
            <Typography as="span" variant="copy-sm" className="truncate">
              Reply to {phone ? customer.contact.first : customer.contact.name}
            </Typography>
            <Kbd className="kbd-hint ml-auto">R</Kbd>
          </button>
          <Button
            size={phone ? "md" : "sm"}
            variant="ghost"
            iconLeft={<Lock />}
            onClick={() => focusComposer("note")}
          >
            Add note
          </Button>
          {phone ? (
            <IconButton
              size="md"
              variant="ghost"
              icon={<Document />}
              aria-label="Saved replies"
              onClick={openReplies}
            />
          ) : (
            <Tooltip content="Insert a saved reply · ⇧R" delayDuration={300}>
              <Button size="sm" variant="ghost" onClick={openReplies}>
                Saved replies
              </Button>
            </Tooltip>
          )}
        </div>
        {collisionModal}
      </div>
    );

  return (
    <div
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        // fold back to one line only when focus leaves the whole composer
        if (!event.currentTarget.contains(event.relatedTarget))
          setFocused(false);
      }}
      className="flex flex-col gap-vesper-2 border-t border-vesper-border-tertiary px-vesper-4 pt-vesper-3 pb-[calc(var(--vesper-spacing-3)+env(safe-area-inset-bottom))] lg:px-vesper-6 [&>*]:max-w-[48rem]"
    >
      <OwnerLine conversation={conversation} />
      <div
        className={`flex flex-col rounded-vesper-2 border transition-colors duration-vesper-fast ${
          note
            ? "border-dashed border-vesper-border-primary bg-vesper-background-secondary"
            : "border-vesper-border-secondary bg-vesper-tint-neutral-100"
        } focus-within:border-vesper-border-strong`}
      >
        <Typography
          as="label"
          htmlFor={`composer-${id}`}
          variant="label-xs"
          className="block truncate px-vesper-3 pt-vesper-2 text-vesper-text-tertiary"
        >
          {note ? (
            <>
              <Lock
                style={{ width: 12, height: 12 }}
                className="mr-vesper-1 inline-block align-[-2px]"
                aria-hidden="true"
              />
              <span className="text-vesper-text-secondary">Internal note</span>{" "}
              · only your team sees it
            </>
          ) : (
            <>
              To <span className="text-vesper-text-secondary">{recipient}</span>
            </>
          )}
        </Typography>
        <TextArea
          ref={ref}
          id={`composer-${id}`}
          height={phone ? 88 : 76}
          value={draft}
          onChange={(event) => update(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
              event.preventDefault();
              submit(event.shiftKey);
            } else if (event.key === "/" && !draft.trim()) {
              event.preventDefault();
              openReplies();
            } else if (event.key === "Escape") {
              event.currentTarget.blur();
            }
          }}
          className="border-0 bg-transparent px-vesper-3 pt-vesper-1 pb-vesper-2 shadow-none focus-visible:border-0 focus-visible:outline-none"
        />
      </div>
      <div className="flex items-center gap-vesper-2">
        <Toggle
          size={phone ? "md" : "sm"}
          aria-label="Message type"
          value={mode}
          onValueChange={(value) =>
            (value === "reply" || value === "note") &&
            setUI({ composerMode: value })
          }
          options={[
            { value: "reply", text: "Reply" },
            { value: "note", text: "Note" },
          ]}
        />
        <span className="ml-auto" />
        {phone ? (
          <IconButton
            size="md"
            variant="ghost"
            icon={<Document />}
            aria-label="Saved replies"
            onClick={openReplies}
          />
        ) : (
          <Tooltip content="Or type / in an empty composer" delayDuration={300}>
            <Button size="sm" variant="ghost" onClick={openReplies}>
              Saved replies
            </Button>
          </Tooltip>
        )}
        <span className="kbd-hint flex items-center gap-vesper-1">
          <Kbd>{MOD}</Kbd>
          <Kbd>↵</Kbd>
        </span>
        <Button
          size={phone ? "md" : "sm"}
          disabled={!draft.trim()}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => submit(false)}
        >
          {note ? "Add note" : "Send reply"}
        </Button>
      </div>
      {collisionModal}
    </div>
  );
}
