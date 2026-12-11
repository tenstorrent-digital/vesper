import type { CSSProperties, ReactNode } from "react";

import { Chat } from "@tenstorrent/vesper/icons";
import { Typography } from "@tenstorrent/vesper/typography";

import type { Agent, Channel, Hue, Priority } from "../data/types";

import { STATE_FILL, type ClockState } from "../lib/sla";

// keyboard keys

export function Kbd({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <Typography
      as="kbd"
      variant="label-xs-mono"
      className={`inline-flex h-vesper-5 min-w-vesper-5 items-center justify-center rounded-vesper-1 border border-vesper-border-secondary bg-vesper-background-secondary px-vesper-1 text-vesper-text-secondary ${className}`}
    >
      {children}
    </Typography>
  );
}

// teammates: initials on their own hue

const HUE: Record<Hue, { bg: string; fg: string }> = {
  purple: {
    bg: "var(--vesper-color-purple-200)",
    fg: "var(--vesper-color-purple-800)",
  },
  pink: {
    bg: "var(--vesper-color-pink-200)",
    fg: "var(--vesper-color-pink-800)",
  },
  sky: { bg: "var(--vesper-color-sky-200)", fg: "var(--vesper-color-sky-800)" },
  mint: {
    bg: "var(--vesper-color-mint-200)",
    fg: "var(--vesper-color-mint-800)",
  },
  yellow: {
    bg: "var(--vesper-color-yellow-200)",
    fg: "var(--vesper-color-yellow-800)",
  },
};

export function AgentAvatar({
  agent,
  size = 20,
  presence = false,
  here = false,
  className = "",
}: {
  agent: Agent;
  size?: number;
  /** show a small ring when the teammate is away */
  presence?: boolean;
  /** they have this conversation open right now: a ring in their own tint */
  here?: boolean;
  className?: string;
}) {
  const hue = HUE[agent.hue];
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full ${className}`}
      style={{
        width: size,
        height: size,
        background: hue.bg,
        color: hue.fg,
        boxShadow: here
          ? `0 0 0 1.5px var(--vesper-color-background-primary), 0 0 0 3px ${hue.fg}`
          : undefined,
      }}
      aria-hidden="true"
    >
      <Typography
        as="span"
        variant={size >= 28 ? "label-xs-bold" : "label-xxs-bold"}
        className="tracking-vesper-wide"
      >
        {agent.initials}
      </Typography>
      {presence && (
        <span
          className="absolute -right-px -bottom-px size-2 rounded-full border-2 border-vesper-background-secondary"
          style={{
            background: agent.onShift
              ? "var(--vesper-color-background-success-base)"
              : "var(--vesper-color-tint-neutral-400)",
          }}
        />
      )}
    </span>
  );
}

/** an empty seat: the conversation has no assignee yet */
export function UnassignedAvatar({ size = 20 }: { size?: number }) {
  return (
    <span
      className="inline-flex shrink-0 rounded-full border border-dashed border-vesper-border-primary"
      style={{ width: size, height: size }}
      aria-hidden="true"
    />
  );
}

// customers: a quiet monogram

export function initialsOf(name: string) {
  const words = name
    .replace(/[’'&]/g, " ")
    .split(/\s+/)
    .filter((word) => /^[A-Za-zÀ-ÿ]/.test(word));
  return ((words[0]?.[0] ?? "") + (words[1]?.[0] ?? "")).toUpperCase();
}

export function Monogram({ name, size = 32 }: { name: string; size?: number }) {
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-vesper-2 border border-vesper-border-tertiary bg-vesper-background-tertiary text-vesper-text-secondary"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <Typography
        as="span"
        variant={size >= 32 ? "label-sm-bold" : "label-xxs-bold"}
      >
        {initialsOf(name)}
      </Typography>
    </span>
  );
}

// priority: neutral bars, as in Linear

export const PRIORITY_LABEL: Record<Priority, string> = {
  urgent: "Urgent",
  high: "High",
  normal: "Normal",
  low: "Low",
};

export function PriorityIcon({
  priority,
  size = 16,
  className = "",
}: {
  priority: Priority;
  size?: number;
  className?: string;
}) {
  if (priority === "urgent")
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        aria-hidden="true"
        className={`shrink-0 text-vesper-text-primary ${className}`}
      >
        <path
          d="M3 1.5h10L14.5 3v10L13 14.5H3L1.5 13V3Z"
          style={{ fill: "currentColor" }}
        />
        <path
          d="M7.25 4h1.5v5h-1.5zM7.25 10.5h1.5V12h-1.5z"
          style={{ fill: "var(--vesper-color-background-primary)" }}
        />
      </svg>
    );
  const filled = priority === "high" ? 3 : priority === "normal" ? 2 : 1;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      aria-hidden="true"
      className={`shrink-0 text-vesper-icon-secondary ${className}`}
    >
      {[0, 1, 2].map((i) => (
        <rect
          key={i}
          x={2 + i * 4.5}
          y={10 - i * 3.5}
          width="3"
          height={4 + i * 3.5}
          style={{
            fill: "currentColor",
            opacity: i < filled ? 1 : 0.28,
          }}
        />
      ))}
    </svg>
  );
}

// channels

/** an envelope drawn on Vesper's 24-unit grid: filled shapes, square ends, 45° corners */
export function EmailIcon({
  size = 16,
  style,
}: {
  size?: number;
  style?: CSSProperties;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      style={style}
    >
      <path
        style={{ fill: "currentColor" }}
        fillRule="evenodd"
        d="M3 5h18l1 1v12l-1 1H3l-1-1V6ZM3.5 6.5v11h17v-11ZM3.5 6.5h2.4l6.1 4.8 6.1-4.8h2.4v0.8L12 13.6 3.5 7.3Z"
      />
    </svg>
  );
}

export function ChannelIcon({
  channel,
  size = 16,
}: {
  channel: Channel;
  size?: number;
}) {
  return channel === "email" ? (
    <EmailIcon size={size} />
  ) : (
    <Chat style={{ width: size, height: size }} aria-hidden="true" />
  );
}

export const CHANNEL_LABEL: Record<Channel, string> = {
  email: "Email",
  chat: "Chat",
};

// the reply clock face: its wedge fills toward the target

export function ClockFace({
  used,
  state,
  size = 14,
  replied = false,
  animate = false,
}: {
  used: number;
  state: ClockState;
  size?: number;
  /** the clock has stopped: within target (success) or late (neutral) */
  replied?: "within" | "late" | false;
  /** play the clock-stop moment (once, when a reply was just sent) */
  animate?: boolean;
}) {
  const r = size / 2;
  if (replied)
    return (
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        aria-hidden="true"
        className={`shrink-0 ${animate ? "clock-stop" : ""}`}
      >
        <circle
          cx={r}
          cy={r}
          r={r}
          style={{
            fill:
              replied === "within"
                ? "var(--vesper-color-background-success-base)"
                : "var(--vesper-color-icon-tertiary)",
          }}
        />
        <path
          d={`M${size * 0.28} ${size * 0.52} L${size * 0.44} ${size * 0.67} L${size * 0.73} ${size * 0.36}`}
          style={{
            fill: "none",
            stroke: "var(--vesper-color-text-on-color)",
            strokeWidth: size / 9,
            strokeLinecap: "square",
          }}
        />
      </svg>
    );
  const share = Math.min(1, Math.max(0, used));
  const angle = share * 2 * Math.PI;
  const x = r + r * Math.sin(angle);
  const y = r - r * Math.cos(angle);
  const wedge =
    share >= 0.999
      ? null
      : `M${r} ${r} L${r} 0 A${r} ${r} 0 ${share > 0.5 ? 1 : 0} 1 ${x.toFixed(2)} ${y.toFixed(2)} Z`;
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      aria-hidden="true"
      className="shrink-0"
    >
      <circle
        cx={r}
        cy={r}
        r={r}
        style={{ fill: "var(--vesper-color-tint-neutral-300)" }}
      />
      {wedge ? (
        <path d={wedge} style={{ fill: STATE_FILL[state] }} />
      ) : (
        <circle cx={r} cy={r} r={r} style={{ fill: STATE_FILL[state] }} />
      )}
    </svg>
  );
}

/** a 6px dot in a semantic color, for a status next to sans text */
export function Dot({
  color,
  className = "",
}: {
  color: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block size-1.5 shrink-0 rounded-full ${className}`}
      style={{ background: color }}
    />
  );
}
