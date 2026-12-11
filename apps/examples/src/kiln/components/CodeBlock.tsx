import { type ComponentProps, lazy, Suspense } from "react";

import type { CodeBlock as VesperCodeBlock } from "@tenstorrent/vesper/code-block";
import { Typography } from "@tenstorrent/vesper/typography";

/**
 * CodeBlock bundles its highlighter (WASM and every theme), which is most of
 * the page's JavaScript. Loading it lazily keeps it off the critical path;
 * until it arrives, the code renders as plain preformatted text.
 */
const LazyVesperCodeBlock = lazy(() =>
  import("@tenstorrent/vesper/code-block").then((module) => ({
    default: module.CodeBlock,
  })),
);

// strips ANSI escape sequences for the plain-text fallback (they start with
// the escape control character, so the regex has to match it)
// oxlint-disable-next-line no-control-regex
const ANSI = /\u001b\[[0-9;]*m/g;

type CodeBlockProps = ComponentProps<typeof VesperCodeBlock>;

export function CodeBlock(props: CodeBlockProps & { children: string }) {
  const { children, className = "" } = props;

  return (
    <Suspense
      fallback={
        <Typography
          as="pre"
          variant="copy-xs-mono"
          tabIndex={0}
          aria-label={props["aria-label"]}
          className={`overflow-auto rounded-vesper-2 border border-vesper-border-secondary bg-vesper-background-tertiary p-vesper-5 text-vesper-text-secondary ${className}`}
        >
          {children.replace(ANSI, "")}
        </Typography>
      }
    >
      <LazyVesperCodeBlock translate="no" {...props} />
    </Suspense>
  );
}
