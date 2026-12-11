import { Material } from "@tenstorrent/vesper/material";
import { Typography } from "@tenstorrent/vesper/typography";

import { formatContext, type Model } from "../data/models";
import { formatNumber, formatPrice } from "../lib/types";

function Spec({
  label,
  value,
  wide,
  text,
}: {
  label: string;
  value: string;
  wide?: boolean;
  text?: boolean;
}) {
  return (
    <div
      className={`flex min-w-0 flex-col gap-vesper-1 ${wide ? "col-span-full" : ""}`}
    >
      <Typography
        as="dt"
        variant="label-xs"
        className="text-vesper-text-tertiary"
      >
        {label}
      </Typography>
      {/* Numbers in mono so they line up; names stay in the text face */}
      <Typography
        as="dd"
        variant={text ? "label-sm" : "label-sm-mono"}
        className="truncate tabular-nums"
      >
        {value}
      </Typography>
    </div>
  );
}

/** Spec sheet for a model: the numbers you choose on, nothing else */
export function ModelCard({ model }: { model: Model }) {
  return (
    <Material variant="inset" className="p-vesper-3">
      <dl className="grid grid-cols-3 gap-x-vesper-3 gap-y-vesper-3">
        <Spec label="Context" value={formatContext(model.contextWindow)} />
        <Spec label="Input / 1M" value={formatPrice(model.priceIn)} />
        <Spec label="Output / 1M" value={formatPrice(model.priceOut)} />
        <Spec
          label="Throughput"
          value={`~${formatNumber(model.speed)}\u00a0tok/s`}
        />
        <Spec
          label="First token"
          value={`~${formatNumber(model.ttft)}\u00a0ms`}
        />
        <Spec label="Max output" value={formatContext(model.maxOutput)} />
        <Spec label="Hardware" value={model.hardware} wide text />
      </dl>
    </Material>
  );
}
