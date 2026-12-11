import { IconButton } from "@tenstorrent/vesper/icon-button";
import { Checkmark } from "@tenstorrent/vesper/icons";
import { addToast } from "@tenstorrent/vesper/toast";
import { Tooltip } from "@tenstorrent/vesper/tooltip";

import type { Alert } from "../sim/types";

import { actions } from "../sim/store";

/** The acknowledge button on each row. It's a quiet icon because every row repeats it. */
export function AckButton({
  alert,
  className = "",
}: {
  alert: Alert;
  className?: string;
}) {
  return (
    <Tooltip content="Acknowledge" side="left">
      <IconButton
        size="sm"
        variant="ghost"
        icon={<Checkmark />}
        aria-label={`Acknowledge: ${alert.title}`}
        className={className}
        onClick={() => {
          actions.acknowledgeAlert(alert.id);
          addToast({
            variant: "success",
            timeout: 4000,
            content: `Acknowledged “${alert.title}”.`,
          });
        }}
      />
    </Tooltip>
  );
}

/** Resolving hides the alert from the default view, so it always offers Undo. */
export function resolveWithUndo(alert: Alert) {
  actions.resolveAlert(alert.id);
  const toast = addToast({
    variant: "success",
    timeout: 8000,
    content: `Resolved “${alert.title}”.`,
    action: {
      content: "Undo",
      altText: "Reopen it from Alerts → Resolved",
      handler: () => {
        actions.reopenAlert(alert.id);
        toast.dismiss();
      },
    },
  });
}
