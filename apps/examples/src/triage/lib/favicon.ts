import { useEffect, useMemo } from "react";

import type { Row } from "../data/views";
import type { ClockState } from "./sla";

const SIZE = 32;

function wedge(share: number) {
  const r = SIZE / 2 - 3;
  const c = SIZE / 2;
  const s = Math.min(0.999, Math.max(0, share));
  const angle = s * 2 * Math.PI;
  const x = c + r * Math.sin(angle);
  const y = c - r * Math.cos(angle);
  return `M${c} ${c} L${c} ${c - r} A${r} ${r} 0 ${s > 0.5 ? 1 : 0} 1 ${x.toFixed(2)} ${y.toFixed(2)} Z`;
}

/**
 * The pinned tab is all of Triage most people see while they work elsewhere:
 * its icon is the clock face of the most urgent conversation.
 */
export function useFavicon(row: Row | null) {
  const state: ClockState | "none" = row?.clock?.state ?? "none";
  const share = row?.clock
    ? Math.round(Math.min(1, row.clock.used) * 12) / 12
    : 0;

  const href = useMemo(() => {
    const css = getComputedStyle(document.documentElement);
    const token = (name: string) => css.getPropertyValue(name).trim();
    const track = token("--vesper-color-border-primary");
    const fill =
      state === "over"
        ? token("--vesper-color-background-error-base")
        : state === "soon"
          ? token("--vesper-color-background-warning-base")
          : token("--vesper-color-icon-tertiary");
    const quiet = token("--vesper-color-text-secondary");
    // nothing waiting: an empty dial with its hand at twelve, still recognizably Triage
    const face =
      state === "over"
        ? `<circle cx="16" cy="16" r="13" fill="${fill}"/>`
        : state === "none"
          ? `<circle cx="16" cy="16" r="11.5" fill="none" stroke="${quiet}" stroke-width="3"/><rect x="14.75" y="8" width="2.5" height="9" fill="${quiet}"/>`
          : `<circle cx="16" cy="16" r="13" fill="${track}"/><path d="${wedge(share)}" fill="${fill}"/>`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE} ${SIZE}">${face}</svg>`;
    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
  }, [state, share]);

  useEffect(() => {
    let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!link) {
      link = document.createElement("link");
      link.rel = "icon";
      link.type = "image/svg+xml";
      document.head.append(link);
    }
    link.href = href;
  }, [href]);
}
