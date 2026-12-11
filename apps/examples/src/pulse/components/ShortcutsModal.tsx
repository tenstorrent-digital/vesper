import { Fragment } from "react";

import { Modal } from "@tenstorrent/vesper/modal";
import { Typography } from "@tenstorrent/vesper/typography";

import { isMac } from "../hooks";

interface Shortcut {
  /** One key cap per entry; "…" renders a range dash between caps */
  keys: string[];
  action: string;
}

const mod = () => (isMac() ? "⌘" : "Ctrl");

const groups = (): { title: string; items: Shortcut[] }[] => [
  {
    title: "Transport",
    items: [
      { keys: ["Space"], action: "Play or stop" },
      { keys: ["↑", "↓"], action: "Tempo ±1 (with Shift ±10)" },
      { keys: ["←", "→"], action: "Swing ±1% (with Shift ±5%)" },
      { keys: ["T"], action: "Tap tempo" },
    ],
  },
  {
    title: "Drums",
    items: [
      { keys: ["1", "…", "8"], action: "Play a drum" },
      { keys: ["Shift", "1", "…", "8"], action: "Mute or unmute a track" },
    ],
  },
  {
    title: "Pattern",
    items: [
      { keys: ["[", "]"], action: "Previous or next preset" },
      { keys: ["R"], action: "Randomize" },
      { keys: ["Backspace"], action: "Clear" },
      { keys: [mod(), "Z"], action: "Undo" },
      { keys: ["?"], action: "Show these shortcuts" },
    ],
  },
  {
    title: "Pads",
    items: [
      { keys: ["Click"], action: "Add or remove a hit" },
      { keys: ["Shift", "Click"], action: "Accent a hit (louder)" },
      { keys: ["Drag"], action: "Paint hits across pads" },
      { keys: ["↑", "↓", "←", "→"], action: "Move between pads" },
      { keys: ["Enter"], action: "Toggle the focused pad" },
    ],
  },
];

/** Pointer gestures, which aren't keys, so they don't get key caps */
const GESTURES = new Set(["Click", "Drag"]);

function Keys({ keys }: { keys: string[] }) {
  return (
    <span className="flex flex-wrap items-center gap-vesper-1" translate="no">
      {keys.map((k, i) =>
        k === "…" ? (
          <Typography
            key={i}
            as="span"
            variant="label-xs-mono"
            className="text-vesper-text-tertiary"
          >
            –
          </Typography>
        ) : GESTURES.has(k) ? (
          <Typography
            key={i}
            as="span"
            variant="label-xs-mono"
            className="px-vesper-half text-vesper-text-secondary"
          >
            {k}
          </Typography>
        ) : (
          <Typography
            key={i}
            as="kbd"
            variant="label-xs-mono"
            className="keycap"
          >
            {k}
          </Typography>
        ),
      )}
    </span>
  );
}

export function ShortcutsModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Keyboard shortcuts"
      description="Play Pulse from your keyboard."
      width={720}
      closeOnClickOutside
    >
      <div className="grid max-h-[min(36rem,65dvh)] grid-cols-1 gap-x-vesper-8 gap-y-vesper-6 overflow-y-auto overscroll-contain sm:grid-cols-2">
        {groups().map((group) => (
          <section key={group.title} className="flex flex-col gap-vesper-3">
            <Typography
              as="h3"
              variant="label-xs-mono"
              className="uppercase text-vesper-text-tertiary"
            >
              {group.title}
            </Typography>
            <dl className="grid grid-cols-[max-content_1fr] items-center gap-x-vesper-4 gap-y-vesper-2">
              {group.items.map((item) => (
                <Fragment key={item.action}>
                  <dt>
                    <Keys keys={item.keys} />
                  </dt>
                  <Typography
                    as="dd"
                    variant="copy-sm"
                    className="text-vesper-text-secondary"
                  >
                    {item.action}
                  </Typography>
                </Fragment>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </Modal>
  );
}
