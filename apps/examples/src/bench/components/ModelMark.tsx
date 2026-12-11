import {
  ModelDeepSeek,
  ModelDeepSeekColor,
  ModelFalcon,
  ModelFalconColor,
  ModelGoogle,
  ModelGoogleColor,
  ModelLlama,
  ModelLlamaColor,
  ModelQwen,
  ModelQwenColor,
} from "@tenstorrent/vesper/icons";

import type { Model, Vendor } from "../data/models";

const LOGOS: Partial<Record<Vendor, typeof ModelLlamaColor>> = {
  meta: ModelLlamaColor,
  qwen: ModelQwenColor,
  deepseek: ModelDeepSeekColor,
  google: ModelGoogleColor,
  tii: ModelFalconColor,
};

/* single-color marks, for places where another color already means something */
const MONO: Partial<Record<Vendor, typeof ModelLlama>> = {
  meta: ModelLlama,
  qwen: ModelQwen,
  deepseek: ModelDeepSeek,
  google: ModelGoogle,
  tii: ModelFalcon,
};

const LETTERS: Partial<Record<Vendor, { letter: string; hue: string }>> = {
  mistral: { letter: "M", hue: "var(--vendor-mistral)" },
  microsoft: { letter: "P", hue: "var(--vendor-microsoft)" },
};

/** the vendor's mark, so people can find their models at a glance */
export function ModelMark({
  model,
  size = 20,
  mono = false,
}: {
  model: Model;
  size?: number;
  mono?: boolean;
}) {
  const Logo = (mono ? MONO : LOGOS)[model.vendor];
  if (Logo) {
    return (
      <Logo
        width={size}
        height={size}
        aria-hidden="true"
        className={`shrink-0 ${mono ? "text-vesper-icon-secondary" : ""}`}
      />
    );
  }
  const lettered = LETTERS[model.vendor]!;
  if (mono) {
    return (
      <span
        aria-hidden="true"
        className="inline-flex shrink-0 items-center justify-center rounded-vesper-1 bg-vesper-tint-neutral-200 text-vesper-text-secondary"
        style={{
          width: size,
          height: size,
          fontFamily: "var(--vesper-font-mono)",
          fontSize: size * 0.6,
          fontWeight: 500,
          lineHeight: 1,
        }}
      >
        {lettered.letter}
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center rounded-vesper-1"
      style={{
        width: size,
        height: size,
        background: `color-mix(in srgb, ${lettered.hue} 26%, transparent)`,
        color: lettered.hue,
        fontFamily: "var(--vesper-font-mono)",
        fontSize: size * 0.6,
        fontWeight: 500,
        lineHeight: 1,
      }}
    >
      {lettered.letter}
    </span>
  );
}
