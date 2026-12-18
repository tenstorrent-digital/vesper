import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

import { Badge } from "@tenstorrent/vesper/badge";
import { ProgressBar } from "@tenstorrent/vesper/progress-bar";
import {
  StatusIndicator,
  type StatusIndicatorState,
} from "@tenstorrent/vesper/status-indicator";
import { Tag } from "@tenstorrent/vesper/tag";
import {
  Typography,
  type TypographyVariant,
} from "@tenstorrent/vesper/typography";

import type {
  FleetNode,
  Job,
  JobKind,
  NodeEvent,
  Severity,
} from "../sim/types";

import { TEMP_CRIT, TEMP_WARN, nodeDisplayStatus } from "../sim/derive";

type NodeStatusKey = ReturnType<typeof nodeDisplayStatus>["key"];

// StatusIndicator's states describe a process lifecycle (queued → progress →
// ready/error/cancelled). Node health is mapped onto them by color. Only the
// transient states (rebooting, draining) pulse.
const NODE_STATE: Record<
  NodeStatusKey,
  { state: StatusIndicatorState; animated?: boolean }
> = {
  healthy: { state: "ready" },
  degraded: { state: "progress" },
  offline: { state: "error" },
  rebooting: { state: "queued", animated: true },
  draining: { state: "queued", animated: true },
  drained: { state: "cancelled" },
  cordoned: { state: "cancelled" },
};

export const nodeStatusState = (key: NodeStatusKey) => NODE_STATE[key];

export function NodeStatus({
  node,
  badge,
  label,
}: {
  node: FleetNode;
  badge?: boolean;
  label?: string;
}) {
  const status = nodeDisplayStatus(node);
  const { state, animated } = NODE_STATE[status.key];
  return (
    <StatusIndicator
      label={label ?? status.label}
      state={state}
      animated={animated}
      variant={badge ? "badge" : "default"}
    />
  );
}

/** Which semantic color a state change should briefly flash. */
export const NODE_FLASH: Record<NodeStatusKey, FlashTone> = {
  healthy: "success",
  degraded: "warning",
  offline: "error",
  rebooting: "info",
  draining: "info",
  drained: "info",
  cordoned: "info",
};

const JOB_STATE: Record<Job["status"], StatusIndicatorState> = {
  queued: "queued",
  running: "progress",
  succeeded: "ready",
  failed: "error",
  cancelled: "cancelled",
};

const JOB_LABEL: Record<Job["status"], string> = {
  queued: "Queued",
  running: "Running",
  succeeded: "Succeeded",
  failed: "Failed",
  cancelled: "Cancelled",
};

export function JobStatus({ job, badge }: { job: Job; badge?: boolean }) {
  return (
    <StatusIndicator
      label={JOB_LABEL[job.status]}
      state={JOB_STATE[job.status]}
      variant={badge ? "badge" : "default"}
    />
  );
}

export const JOB_STATE_MAP = JOB_STATE;
export const JOB_LABEL_MAP = JOB_LABEL;

/**
 * A status dot in front of an identifier (phone rows). StatusIndicator has no
 * dot-only form, so it gets an empty label and no gap; the status is spelled
 * out for screen readers.
 */
export function DotTitle({
  state,
  animated,
  status,
  children,
}: {
  state: StatusIndicatorState;
  animated?: boolean;
  status: string;
  children: ReactNode;
}) {
  return (
    <span className="flex min-w-0 items-center gap-vesper-2">
      <StatusIndicator
        state={state}
        animated={animated}
        label=""
        aria-hidden
        className="shrink-0 gap-0"
      />
      <Typography
        as="span"
        variant="label-sm-mono"
        translate="no"
        className="min-w-0 truncate"
      >
        {children}
      </Typography>
      <span className="sr-only">, {status}</span>
    </span>
  );
}

const EVENT_STATE: Record<
  NodeEvent["severity"],
  { state: StatusIndicatorState; label: string }
> = {
  ok: { state: "ready", label: "OK" },
  info: { state: "queued", label: "Info" },
  warning: { state: "progress", label: "Warning" },
  critical: { state: "error", label: "Error" },
};

export function EventSeverity({
  severity,
}: {
  severity: NodeEvent["severity"];
}) {
  const { state, label } = EVENT_STATE[severity];
  return <StatusIndicator state={state} label={label} />;
}

export function JobKindTag({ kind }: { kind: JobKind }) {
  return (
    <Tag
      size="sm"
      variant={kind === "training" ? "info-subtle" : "accent-subtle"}
    >
      {kind === "training" ? "Training" : "Inference"}
    </Tag>
  );
}

const SEVERITY_VARIANT = {
  critical: "danger",
  warning: "warning",
  info: "info",
} as const;

export function SeverityBadge({ severity }: { severity: Severity }) {
  return (
    <Badge size="sm" variant={SEVERITY_VARIANT[severity]} subtle>
      {severity === "critical"
        ? "Critical"
        : severity === "warning"
          ? "Warning"
          : "Info"}
    </Badge>
  );
}

/** Hostnames, job names, IPs: monospace and never machine-translated. */
export function Ident({
  children,
  variant = "label-sm-mono",
  className = "",
}: {
  children: ReactNode;
  variant?: TypographyVariant;
  className?: string;
}) {
  return (
    <Typography
      as="span"
      variant={variant}
      translate="no"
      className={className}
    >
      {children}
    </Typography>
  );
}

export type Tone = "default" | "warning" | "danger";

export const tempTone = (t: number | null): Tone =>
  t === null
    ? "default"
    : t >= TEMP_CRIT
      ? "danger"
      : t >= TEMP_WARN
        ? "warning"
        : "default";

export const TONE_TEXT: Record<Tone, string> = {
  default: "",
  warning: "text-vesper-text-warning",
  danger: "text-vesper-text-error",
};

// ProgressBar has no color variants. Its fill is drawn with the accent token,
// so re-pointing that token on the bar recolors it without touching internals.
type AccentStyle = CSSProperties & {
  "--vesper-color-background-accent-base": string;
};

const TONE_BAR: Record<Tone, AccentStyle | undefined> = {
  default: undefined,
  warning: {
    "--vesper-color-background-accent-base":
      "var(--vesper-color-background-warning-base)",
  },
  danger: {
    "--vesper-color-background-accent-base":
      "var(--vesper-color-background-error-base)",
  },
};

/** A small labelled ProgressBar for gauges in tables and cards. */
export function Meter({
  value,
  label,
  tone = "default",
  children,
  className = "",
  size = "sm",
}: {
  value: number;
  label: string;
  tone?: Tone;
  children?: ReactNode;
  className?: string;
  size?: "sm" | "md";
}) {
  return (
    <div className={`flex items-center gap-vesper-2 ${className}`}>
      <ProgressBar
        size={size}
        value={Math.round(value)}
        aria-label={label}
        className="min-w-12 flex-1"
        style={TONE_BAR[tone]}
      />
      {children !== undefined && (
        <Typography
          as="span"
          variant="label-xs-mono"
          className={`shrink-0 text-right ${TONE_TEXT[tone]}`}
        >
          {children}
        </Typography>
      )}
    </div>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="fleet-kbd">
      <Typography as="span" variant="label-xxs-mono">
        {children}
      </Typography>
    </kbd>
  );
}

/** Re-renders every `interval` ms to keep relative times up to date. */
export function useNow(interval = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), interval);
    return () => clearInterval(id);
  }, [interval]);
  return now;
}

export type FlashTone = "error" | "warning" | "success" | "info";

/**
 * Returns a class that briefly tints an element when `key` changes (never on
 * first render). The animation itself is disabled under reduced motion in CSS.
 */
export function useFlash(key: string, tone: FlashTone) {
  const previous = useRef(key);
  const [flash, setFlash] = useState<string | null>(null);
  useEffect(() => {
    if (previous.current === key) return undefined;
    previous.current = key;
    setFlash(`fleet-flash fleet-flash-${tone}`);
    const id = setTimeout(() => setFlash(null), 650);
    return () => clearTimeout(id);
  }, [key, tone]);
  return flash ?? "";
}
