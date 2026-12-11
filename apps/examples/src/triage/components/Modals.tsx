import { useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@tenstorrent/vesper/button";
import { Search } from "@tenstorrent/vesper/icons";
import { Modal } from "@tenstorrent/vesper/modal";
import { TextInput } from "@tenstorrent/vesper/text-input";
import { Typography } from "@tenstorrent/vesper/typography";

import type { Conversation, Customer, SavedReply } from "../data/types";

import { getPresence } from "../data/presence";
import { agentById, customerById, ME, SAVED_REPLIES } from "../data/seed";
import { findConversation } from "../data/store";
import { closeConversation, type TriageContext } from "../lib/actions";
import { formatNumber } from "../lib/format";
import { useMedia } from "../lib/media";
import { setUI, useUI } from "../lib/ui";
import { Kbd } from "./atoms";
import { MessageBody } from "./Thread";

const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
const MOD = isMac ? "⌘" : "Ctrl";
const closeReplies = () => setUI({ modal: null });
const dismissConfirm = () => setUI({ confirmClose: null });

export function fillReply(reply: SavedReply, customer: Customer | null) {
  const me = agentById[ME];
  return `${reply.body
    .replaceAll("{first_name}", customer?.contact.first ?? "there")
    .replaceAll("{company}", customer?.name ?? "your organization")
    .replaceAll(
      "{rate_limit}",
      customer ? formatNumber(customer.rateLimit) : "your",
    )}\n\n${me.first}`;
}

export function SavedRepliesModal({
  conversation,
  customer,
}: {
  conversation: Conversation | null;
  customer: Customer | null;
}) {
  const open = useUI((ui) => ui.modal === "replies");
  // phones get the list alone, and a tap inserts: the dialog has to fit the screen
  const phone = useMedia("(max-width: 639px)");
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  // replies tagged like this conversation come first
  const replies = useMemo(() => {
    const tags = conversation?.tags ?? [];
    const q = query.trim().toLowerCase();
    return SAVED_REPLIES.filter(
      (reply) =>
        !q ||
        reply.title.toLowerCase().includes(q) ||
        reply.body.toLowerCase().includes(q) ||
        reply.tags.some((tag) => tag.includes(q)),
    ).toSorted(
      (a, b) =>
        Number(b.tags.some((tag) => tags.includes(tag))) -
        Number(a.tags.some((tag) => tags.includes(tag))),
    );
  }, [conversation, query]);

  const active =
    replies.find((reply) => reply.id === activeId) ?? replies[0] ?? null;
  const suggested = (reply: SavedReply) =>
    reply.tags.some((tag) => conversation?.tags.includes(tag));

  // every opening starts over: no search, and the first reply picked
  const [wasOpen, setWasOpen] = useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (open) {
      setQuery("");
      setActiveId(null);
    }
  }

  useEffect(() => {
    if (!open) return undefined;
    // Modal focuses its close button; the search field is where people start
    const timer = setTimeout(() => searchRef.current?.focus(), 30);
    return () => clearTimeout(timer);
  }, [open]);

  const insert = (reply: SavedReply | null) => {
    if (!reply || !conversation) return;
    setUI((ui) => ({
      modal: null,
      insert: { text: fillReply(reply, customer), n: (ui.insert?.n ?? 0) + 1 },
    }));
  };

  const move = (delta: number) => {
    if (!replies.length) return;
    const index = Math.max(
      0,
      replies.findIndex((reply) => reply.id === active?.id),
    );
    const next = replies[(index + delta + replies.length) % replies.length];
    setActiveId(next.id);
    document
      .getElementById(`reply-${next.id}`)
      ?.scrollIntoView({ block: "nearest" });
  };

  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && closeReplies()}
      closeOnClickOutside
      width={760}
      title="Saved replies"
      description={
        !customer
          ? "Open a conversation to insert a saved reply."
          : phone
            ? `Tap one to add it to your reply to ${customer.contact.first}.`
            : `Inserted into your reply to ${customer.contact.name}, with their name filled in.`
      }
    >
      <div className="flex flex-col gap-vesper-4">
        <TextInput
          ref={searchRef}
          size="sm"
          type="search"
          aria-label="Search saved replies"
          placeholder="webhook, refund, key…"
          iconLeft={<Search />}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              move(1);
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              move(-1);
            } else if (event.key === "Enter") {
              event.preventDefault();
              insert(active);
            }
          }}
          aria-controls="saved-replies-list"
          aria-activedescendant={active ? `reply-${active.id}` : undefined}
        />
        <div
          className={`grid grid-cols-1 gap-vesper-4 ${phone ? "" : "sm:grid-cols-[15rem_1fr]"}`}
        >
          <ul
            id="saved-replies-list"
            // the search field moves through these options (aria-activedescendant),
            // and a <select> can't show two lines for each one
            // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-to-interactive-role, jsx-a11y/prefer-tag-over-role
            role="listbox"
            aria-label="Saved replies"
            className={`pane-scroll m-0 flex list-none flex-col overflow-y-auto p-0 ${phone ? "max-h-[50svh]" : "max-h-80"}`}
          >
            {replies.map((reply) => {
              const selected = reply.id === active?.id;
              return (
                // the search field handles the keys: arrows to pick, Enter to insert
                // oxlint-disable-next-line jsx-a11y/click-events-have-key-events
                <li
                  key={reply.id}
                  id={`reply-${reply.id}`}
                  // an option of the listbox above
                  // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-to-interactive-role, jsx-a11y/prefer-tag-over-role
                  role="option"
                  aria-selected={selected}
                  onClick={() =>
                    phone ? insert(reply) : setActiveId(reply.id)
                  }
                  onDoubleClick={() => insert(reply)}
                  className={`row relative flex cursor-pointer flex-col gap-vesper-1 rounded-vesper-1 px-vesper-3 ${phone ? "py-vesper-3" : "py-vesper-2"} ${
                    selected && !phone ? "bg-vesper-tint-neutral-200" : ""
                  }`}
                >
                  {selected && !phone && (
                    <span
                      aria-hidden="true"
                      className="absolute top-vesper-2 bottom-vesper-2 left-0 w-[3px] rounded-full bg-vesper-background-accent-base"
                    />
                  )}
                  <Typography as="span" variant="label-sm" className="truncate">
                    {reply.title}
                  </Typography>
                  <Typography
                    as="span"
                    variant="label-xs"
                    className="truncate text-vesper-text-tertiary"
                  >
                    {suggested(reply)
                      ? `Matches #${reply.tags.find((tag) => conversation?.tags.includes(tag))}`
                      : reply.tags.length
                        ? reply.tags.map((tag) => `#${tag}`).join(" ")
                        : "Any conversation"}
                  </Typography>
                </li>
              );
            })}
            {!replies.length && (
              <li className="px-vesper-3 py-vesper-2">
                <Typography
                  variant="copy-xs"
                  className="text-vesper-text-secondary"
                >
                  No saved replies match “{query}”.
                </Typography>
              </li>
            )}
          </ul>
          {!phone && (
            <div className="pane-scroll max-h-80 self-start overflow-y-auto rounded-vesper-2 border border-vesper-border-tertiary px-vesper-4 py-vesper-3">
              {active ? (
                <MessageBody body={fillReply(active, customer)} />
              ) : (
                <Typography
                  variant="copy-sm"
                  className="text-vesper-text-tertiary"
                >
                  —
                </Typography>
              )}
            </div>
          )}
        </div>
        {!phone && (
          <div className="flex items-center justify-end gap-vesper-3">
            <Typography
              as="span"
              variant="label-xs"
              className="kbd-hint mr-auto flex items-center gap-vesper-1 text-vesper-text-tertiary"
            >
              <Kbd>↑</Kbd>
              <Kbd>↓</Kbd> to pick, <Kbd>↵</Kbd> to insert
            </Typography>
            <Button variant="tertiary" size="sm" onClick={closeReplies}>
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={!active || !conversation}
              onClick={() => insert(active)}
            >
              Insert reply
            </Button>
          </div>
        )}
      </div>
    </Modal>
  );
}

const SHORTCUTS: { group: string; items: [string[], string][] }[] = [
  {
    group: "Move",
    items: [
      [["J"], "Next conversation"],
      [["K"], "Previous conversation"],
      [["G", "Q"], "Go to Queue"],
      [["G", "M"], "Go to Assigned to me"],
      [["G", "U"], "Go to Unassigned"],
      [["G", "H"], "Go to Queue health"],
      [["/"], "Search"],
    ],
  },
  {
    group: "Triage",
    items: [
      [["I"], "Take it (assign to me)"],
      [["A"], "Assign…"],
      [["P"], "Priority…"],
      [["T"], "Tags…"],
      [["S"], "Snooze…"],
      [["E"], "Close, or reopen"],
      [["Z"], "Undo the last action"],
    ],
  },
  {
    group: "Write",
    items: [
      [["R"], "Reply"],
      [["N"], "Internal note"],
      [["⇧", "R"], "Saved replies"],
      [[MOD, "↵"], "Send"],
      [[MOD, "⇧", "↵"], "Send and close"],
      [["Esc"], "Leave the composer"],
    ],
  },
];

export function ShortcutsModal() {
  const open = useUI((ui) => ui.modal === "shortcuts");
  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && setUI({ modal: null })}
      closeOnClickOutside
      width={720}
      title="Keyboard shortcuts"
      description="They work anywhere outside a text field."
    >
      <div className="grid grid-cols-1 gap-vesper-8 sm:grid-cols-3">
        {SHORTCUTS.map(({ group, items }) => (
          <section key={group} className="flex flex-col gap-vesper-3">
            <Typography
              as="h3"
              variant="label-sm-bold"
              className="text-vesper-text-secondary"
            >
              {group}
            </Typography>
            <dl className="m-0 grid grid-cols-[max-content_1fr] items-center gap-x-vesper-3 gap-y-vesper-2">
              {items.map(([keys, label]) => (
                <div key={label} className="contents">
                  <dt className="flex gap-vesper-1">
                    {keys.map((key, i) => (
                      <Kbd key={i}>{key}</Kbd>
                    ))}
                  </dt>
                  <Typography
                    as="dd"
                    variant="label-sm"
                    className="m-0 text-vesper-text-secondary"
                  >
                    {label}
                  </Typography>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </Modal>
  );
}

/** E on a conversation a teammate is writing to: ask once, as sending does */
export function ConfirmCloseModal({ context }: { context: TriageContext }) {
  const id = useUI((ui) => ui.confirmClose);
  const conversation = id ? findConversation(id) : undefined;
  const writer = getPresence(id);
  const customer = conversation ? customerById[conversation.customerId] : null;
  const agent = writer ? agentById[writer.agent] : null;
  return (
    <Modal
      open={Boolean(id && conversation && agent && customer)}
      onOpenChange={(next) => !next && dismissConfirm()}
      title={
        agent && customer
          ? `${agent.first} is replying to ${customer.contact.first}`
          : "A teammate is replying"
      }
      description={customer ? `Close ${customer.name} anyway?` : ""}
    >
      <div className="flex justify-end gap-vesper-3">
        <Button variant="tertiary" size="sm" onClick={dismissConfirm}>
          Keep it open
        </Button>
        <Button
          size="sm"
          onClick={() => {
            dismissConfirm();
            if (id) closeConversation(id, context, { confirmed: true });
          }}
        >
          Close anyway
        </Button>
      </div>
    </Modal>
  );
}
