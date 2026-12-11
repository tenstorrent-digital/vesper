import { Modal } from "@tenstorrent/vesper/modal";
import { Typography } from "@tenstorrent/vesper/typography";

import { MOD_KEY } from "./Composer";

const SHORTCUTS: { keys: string[]; action: string }[] = [
  { keys: ["Enter"], action: "Send message" },
  { keys: ["Shift", "Enter"], action: "New line" },
  { keys: ["Esc"], action: "Stop generating" },
  { keys: [MOD_KEY, "K"], action: "New chat" },
  { keys: ["/"], action: "Focus the message box" },
  { keys: ["?"], action: "Show keyboard shortcuts" },
];

function Key({ children }: { children: string }) {
  return (
    <Typography
      as="kbd"
      variant="label-xs-mono"
      className="inline-flex h-6 min-w-6 items-center justify-center rounded-vesper-1 border border-vesper-border-secondary bg-vesper-background-secondary px-vesper-1"
    >
      {children}
    </Typography>
  );
}

interface ShortcutsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ShortcutsModal({ open, onOpenChange }: ShortcutsModalProps) {
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      closeOnClickOutside
      width={400}
      title="Keyboard shortcuts"
      description="/ and ? work whenever you’re not typing in a field."
    >
      <dl className="flex flex-col">
        {SHORTCUTS.map((shortcut) => (
          <div
            key={shortcut.action}
            className="flex items-center justify-between gap-vesper-4 border-b border-vesper-border-tertiary py-vesper-2 last:border-b-0"
          >
            <Typography as="dt" variant="copy-sm">
              {shortcut.action}
            </Typography>
            <dd className="flex items-center gap-vesper-1" translate="no">
              {shortcut.keys.map((key) => (
                <Key key={key}>{key}</Key>
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </Modal>
  );
}
