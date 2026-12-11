import type { ComponentProps } from "react";

import {
  AIModel,
  ModelDeepSeekColor,
  ModelGoogleColor,
  ModelLlamaColor,
  ModelQwenColor,
} from "@tenstorrent/vesper/icons";

import type { ModelFamily } from "../data/models";

const ICONS: Record<
  ModelFamily,
  (props: ComponentProps<"svg">) => React.ReactNode
> = {
  llama: ModelLlamaColor,
  qwen: ModelQwenColor,
  deepseek: ModelDeepSeekColor,
  gemma: ModelGoogleColor,
  // Vesper has no Mistral logo, so fall back to the generic model glyph
  mistral: (props) => (
    <AIModel color="var(--vesper-color-icon-brand-yellow)" {...props} />
  ),
};

interface ModelIconProps extends ComponentProps<"svg"> {
  family: ModelFamily;
  size?: number;
}

export function ModelIcon({ family, size = 16, ...rest }: ModelIconProps) {
  const Icon = ICONS[family];
  return <Icon width={size} height={size} aria-hidden {...rest} />;
}
