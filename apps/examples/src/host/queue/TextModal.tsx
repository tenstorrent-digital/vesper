import { useEffect, useRef } from "react";

import { Button } from "@tenstorrent/vesper/button";
import { Material } from "@tenstorrent/vesper/material";
import { Modal } from "@tenstorrent/vesper/modal";
import { Typography } from "@tenstorrent/vesper/typography";

import { textParty } from "../flows";
import { HOLD_MIN } from "../model/derive";
import { firstName, tablesLabel } from "../model/format";
import { useFloor } from "../model/hooks";
import { navigate } from "../model/route";

export const textMessage = (name: string, size: number) =>
  `Hi ${name}, your table for ${size} is ready. Please come back to the host stand within ${HOLD_MIN} minutes.`;

const close = () => navigate({ text: undefined, at: undefined });

/** Text a waiting party that their table is ready, and hold the table for them. */
export function TextModal({ partyId, at }: { partyId?: string; at?: string }) {
  const { parties, ready } = useFloor();
  const party = partyId
    ? parties.find((candidate) => candidate.id === partyId)
    : undefined;
  const tableIds = at ? at.split("+") : party ? ready.get(party.id) : undefined;
  const open = Boolean(party && tableIds?.length);
  // the dialog focuses its close button; move focus to Send, the action this dialog is for
  const send = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return undefined;
    const timer = window.setTimeout(() => send.current?.focus(), 60);
    return () => window.clearTimeout(timer);
  }, [open]);
  return (
    <Modal
      className="sheet-on-phone"
      open={open}
      onOpenChange={(next) => !next && close()}
      title={party ? `Text ${party.name}` : "Text"}
      description={
        party ? `${party.phone} · party of ${party.size}` : "No party"
      }
      width={480}
    >
      {party && tableIds && (
        <div className="gap-vesper-6 flex flex-col">
          <Material variant="inset" className="p-vesper-4 rounded-vesper-3">
            <Typography variant="copy-md">
              {textMessage(firstName(party), party.size)}
            </Typography>
          </Material>
          <Typography variant="copy-sm" className="text-vesper-text-secondary">
            Holds {tablesLabel(tableIds).toLowerCase()} for {HOLD_MIN} minutes.
          </Typography>
          <div className="gap-vesper-3 flex justify-end">
            <Button variant="tertiary" size="lg" onClick={close}>
              Cancel
            </Button>
            <Button
              ref={send}
              size="lg"
              onClick={() => {
                textParty(party, tableIds);
                close();
              }}
            >
              Send text
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
