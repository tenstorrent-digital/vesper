import { Material } from "@tenstorrent/vesper/material";
import { Typography } from "@tenstorrent/vesper/typography";

import type { Model } from "../data/models";

import { SUGGESTED_PROMPTS } from "../data/responses";
import { ModelIcon } from "./ModelIcon";

interface EmptyStateProps {
  model: Model;
  onPick: (prompt: string) => void;
}

export function EmptyState({ model, onPick }: EmptyStateProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-vesper-8 py-vesper-10">
      <div className="flex flex-col items-center gap-vesper-3 text-center">
        <div className="flex size-12 items-center justify-center rounded-vesper-3 border border-vesper-border-tertiary bg-vesper-background-secondary">
          <ModelIcon family={model.family} size={24} />
        </div>
        <Typography
          as="h2"
          variant="heading-md"
          translate="no"
          className="text-balance"
        >
          {model.name}
        </Typography>
        <Typography
          variant="copy-sm"
          className="max-w-md text-balance text-vesper-text-tertiary"
        >
          {model.description}
        </Typography>
      </div>

      <ul
        className="grid w-full max-w-2xl grid-cols-1 gap-vesper-3 sm:grid-cols-2"
        aria-label="Example prompts"
      >
        {SUGGESTED_PROMPTS.map((suggestion) => (
          <li key={suggestion.title} className="flex">
            <Material
              as="button"
              type="button"
              variant="interactive"
              onClick={() => onPick(suggestion.prompt)}
              className="flex w-full cursor-pointer flex-col items-start gap-vesper-1 p-vesper-4 text-left"
            >
              <Typography as="span" variant="copy-sm-bold">
                {suggestion.title}
              </Typography>
              <Typography
                as="span"
                variant="copy-xs"
                className="line-clamp-2 text-vesper-text-tertiary"
              >
                {suggestion.prompt}
              </Typography>
            </Material>
          </li>
        ))}
      </ul>
    </div>
  );
}
