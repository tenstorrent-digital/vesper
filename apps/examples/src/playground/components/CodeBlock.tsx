import { type ComponentProps, lazy, Suspense, useEffect, useRef } from "react";

import { Skeleton } from "@tenstorrent/vesper/skeleton";

/*
 * CodeBlock bundles its WebAssembly highlighter and every grammar (~450 KB
 * minified), so load it on demand instead of in the main chunk
 */
const VesperCodeBlock = lazy(() =>
  import("@tenstorrent/vesper/code-block").then((module) => ({
    default: module.CodeBlock,
  })),
);

/**
 * Marks the wrapper with `data-fade="end"` while the code can scroll further
 * right, which index.css turns into a fade on the trailing edge
 */
function useOverflowFade() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const wrapper = ref.current;
    if (!wrapper) return undefined;
    // The block's scrolling element, once it has loaded. The observers below
    // swap it, so it's a property and not a reassigned variable.
    const current: { scroller: HTMLElement | null } = { scroller: null };

    const update = () => {
      const { scroller } = current;
      if (!scroller) return;
      const more =
        scroller.scrollWidth - scroller.clientWidth - scroller.scrollLeft > 2;
      if (more) wrapper.dataset.fade = "end";
      else delete wrapper.dataset.fade;
    };

    const resize = new ResizeObserver(update);
    const attach = () => {
      const next = wrapper.querySelector<HTMLElement>(
        ".vesper-code-block-pre-wrapper",
      );
      if (!next || next === current.scroller) return;
      current.scroller?.removeEventListener("scroll", update);
      current.scroller = next;
      next.addEventListener("scroll", update, { passive: true });
      resize.observe(next);
      const code = next.querySelector("pre");
      if (code) resize.observe(code);
      update();
    };

    // The block loads lazily and re-renders as it streams, so watch for it
    const mutations = new MutationObserver(() => {
      attach();
      update();
    });
    mutations.observe(wrapper, { childList: true, subtree: true });
    attach();

    return () => {
      mutations.disconnect();
      resize.disconnect();
      current.scroller?.removeEventListener("scroll", update);
    };
  }, []);

  return ref;
}

export function CodeBlock({
  className,
  ...props
}: ComponentProps<typeof VesperCodeBlock>) {
  const ref = useOverflowFade();
  const code = typeof props.children === "string" ? props.children : "";
  const lines = Math.max(1, Math.min(code.split("\n").length, 12));

  return (
    <div ref={ref} className="min-w-0">
      <Suspense
        fallback={
          <Skeleton width="100%" height={`calc(${lines} * 1.25rem + 2.5rem)`} />
        }
      >
        <VesperCodeBlock className={className} {...props} />
      </Suspense>
    </div>
  );
}
