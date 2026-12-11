import { useEffect, useRef, useState } from "react";

import { IconButton } from "@tenstorrent/vesper/icon-button";
import { ArrowDown } from "@tenstorrent/vesper/icons";

import type { ChatMessage } from "../lib/types";

import { AssistantMessage, type PeerComparison, UserMessage } from "./Message";

interface ThreadProps {
  messages: ChatMessage[];
  onRegenerate: () => void;
  comparisons?: Map<number, PeerComparison>;
  /** Classes for the scrolling element, eg. padding */
  className?: string;
  "aria-label"?: string;
}

const PIN_THRESHOLD = 48;

/**
 * Scrollable message list that follows new output unless the user scrolls up.
 * Once they do, a button brings them back to the latest output
 */
export function Thread({
  messages,
  onRegenerate,
  comparisons,
  className = "",
  ...rest
}: ThreadProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const pinnedRef = useRef(true);
  const [pinned, setPinned] = useState(true);

  const pin = (next: boolean) => {
    pinnedRef.current = next;
    setPinned(next);
  };

  // Content can grow without a message changing (eg. a code block loading in)
  useEffect(() => {
    const scroller = scrollRef.current;
    const content = contentRef.current;
    if (!scroller || !content) return undefined;
    const observer = new ResizeObserver(() => {
      if (pinnedRef.current) scroller.scrollTop = scroller.scrollHeight;
    });
    observer.observe(content);
    return () => observer.disconnect();
  }, []);

  const last = messages[messages.length - 1];

  // A new turn always brings the conversation back to the bottom. This runs
  // after the render that added the turn, because `pin` also sets the ref the
  // observers read, and refs can't change during render.
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    pin(true);
  }, [messages.length]);

  useEffect(() => {
    const element = scrollRef.current;
    if (element && pinnedRef.current) element.scrollTop = element.scrollHeight;
  }, [messages.length, last?.content, last?.status]);

  const jumpToLatest = () => {
    const element = scrollRef.current;
    if (!element) return;
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    element.scrollTo({
      top: element.scrollHeight,
      behavior: reduce ? "auto" : "smooth",
    });
    pin(true);
  };

  // Comparisons are keyed by each reply's position among the replies
  const replies = messages.filter((message) => message.role !== "user");

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        ref={scrollRef}
        role="log"
        aria-label={rest["aria-label"] ?? "Conversation"}
        onScroll={(event) => {
          const element = event.currentTarget;
          const atBottom =
            element.scrollHeight - element.scrollTop - element.clientHeight <
            PIN_THRESHOLD;
          if (atBottom !== pinnedRef.current) pin(atBottom);
        }}
        className={`scrollbar-thin min-h-0 flex-1 overflow-y-auto ${className}`}
      >
        <div ref={contentRef} className="flex flex-col gap-vesper-6">
          {messages.map((message, index) => {
            if (message.role === "user")
              return <UserMessage key={message.id} message={message} />;
            return (
              <AssistantMessage
                key={message.id}
                message={message}
                isLast={index === messages.length - 1}
                onRegenerate={onRegenerate}
                comparison={comparisons?.get(replies.indexOf(message))}
              />
            );
          })}
        </div>
      </div>
      {!pinned && (
        <div className="pointer-events-none absolute inset-x-0 bottom-vesper-3 flex justify-center">
          <IconButton
            size="sm"
            variant="tertiary"
            icon={<ArrowDown />}
            aria-label={
              last?.status === "streaming"
                ? "Follow the response"
                : "Jump to latest"
            }
            onClick={jumpToLatest}
            className="pointer-events-auto rounded-full shadow-vesper-200"
          />
        </div>
      )}
    </div>
  );
}
