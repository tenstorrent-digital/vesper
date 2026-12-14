import type { CSSProperties } from "react";

import type { CareKind } from "../lib/care";

import { DropletSolid, Granules, PotUp } from "./icons";

/** Each care kind has one mark and one categorical color everywhere (sky for water, purple for feed and pink for repot). */
export const CARE_COLOR: Record<CareKind, string> = {
  water: "var(--sprout-water)",
  feed: "var(--sprout-feed)",
  repot: "var(--sprout-repot)",
};

export function CareIcon({
  kind,
  size = 16,
  style,
}: {
  kind: CareKind;
  size?: number;
  style?: CSSProperties;
}) {
  const Icon =
    kind === "water" ? DropletSolid : kind === "feed" ? Granules : PotUp;
  return (
    <Icon
      width={size}
      height={size}
      style={{ color: CARE_COLOR[kind], flexShrink: 0, ...style }}
    />
  );
}
