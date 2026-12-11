import type { ComponentProps } from "react";

import { Select } from "@tenstorrent/vesper/select";

import { getModel, MODELS } from "../data/models";
import { ModelIcon } from "./ModelIcon";

const OPTIONS = MODELS.map((model) => ({ value: model.id, label: model.name }));

interface ModelSelectProps extends Omit<
  ComponentProps<typeof Select>,
  "options" | "value" | "onValueChange"
> {
  value: string;
  onValueChange: (modelId: string) => void;
}

/** Model picker; the leading icon follows the selected model's family */
export function ModelSelect({
  value,
  onValueChange,
  ...rest
}: ModelSelectProps) {
  const model = getModel(value);

  return (
    <Select
      options={OPTIONS}
      value={value}
      onValueChange={(next) => next && onValueChange(next)}
      icon={<ModelIcon family={model.family} />}
      translate="no"
      {...rest}
    />
  );
}
