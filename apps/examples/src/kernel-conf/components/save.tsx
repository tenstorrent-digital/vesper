import { type MouseEvent, useState } from "react";

import { IconButton } from "@tenstorrent/vesper/icon-button";
import { addToast } from "@tenstorrent/vesper/toast";
import { Tooltip } from "@tenstorrent/vesper/tooltip";

import {
  SESSIONS,
  type Session,
  formatTime,
  overlaps,
  roomById,
} from "../data/schedule";
import { navigate } from "../lib/router";
import { isSaved, toggleSaved, useSaved } from "../lib/saved";
import { Bookmark } from "./ui";

/** Saved sessions that overlap this one. */
export function clashesWith(session: Session, saved: readonly string[]) {
  return SESSIONS.filter(
    (other) =>
      other.id !== session.id &&
      saved.includes(other.id) &&
      overlaps(session, other),
  );
}

/** Save or unsave a session, with the toasts that go with it. */
export function toggleSession(session: Session) {
  const wasSaved = isSaved(session.id);
  toggleSaved(session.id);
  if (wasSaved) {
    addToast({
      content: "Removed from your schedule",
      timeout: 6000,
      action: {
        content: "Undo",
        altText: "Undo remove",
        handler: () => {
          if (!isSaved(session.id)) toggleSaved(session.id);
        },
      },
    });
    return;
  }
  const saved = SESSIONS.filter((other) => isSaved(other.id)).map(
    (other) => other.id,
  );
  const clash = clashesWith(session, saved)[0];
  if (clash) {
    addToast({
      content: `Saved. Overlaps ${clash.short === "Keynote" || clash.short === "Lightning" ? clash.title : `“${clash.short}”`} at ${formatTime(clash.start)} in ${clash.room ? roomById[clash.room].name : ""}.`,
      timeout: 6000,
      action: {
        content: "View",
        altText: "View your schedule",
        handler: () => navigate(`/schedule?day=mine`, { scroll: true }),
      },
    });
  }
}

/** The quiet per-row save control. */
export function SaveButton({
  session,
  size = "sm",
}: {
  session: Session;
  size?: "sm" | "md";
}) {
  const saved = useSaved().includes(session.id);
  const [pop, setPop] = useState(0);
  return (
    <Tooltip
      content={saved ? "Remove from your schedule" : "Save to your schedule"}
    >
      <IconButton
        variant="ghost"
        size={size}
        aria-label={
          saved
            ? `Remove “${session.title}” from your schedule`
            : `Save “${session.title}”`
        }
        aria-pressed={saved}
        className={
          saved ? "text-vesper-text-accent" : "text-vesper-text-tertiary"
        }
        icon={
          <Bookmark
            key={pop}
            filled={saved}
            width={20}
            height={20}
            className={pop ? "save-pop" : ""}
          />
        }
        onClick={(event: MouseEvent) => {
          event.stopPropagation();
          if (!saved) setPop((value) => value + 1);
          toggleSession(session);
        }}
      />
    </Tooltip>
  );
}

const pad = (value: number) => String(value).padStart(2, "0");

/** Download an .ics file for one session (Toronto local time). */
export function downloadIcs(session: Session, date: string) {
  const stamp = (minutes: number) =>
    `${date.replaceAll("-", "")}T${pad(Math.floor(minutes / 60))}${pad(minutes % 60)}00`;
  const body = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Kernel Conf//2026//EN",
    "BEGIN:VEVENT",
    `UID:${session.id}@kernelconf.dev`,
    `DTSTART;TZID=America/Toronto:${stamp(session.start)}`,
    `DTEND;TZID=America/Toronto:${stamp(session.end)}`,
    `SUMMARY:${session.title}`,
    `LOCATION:${session.room ? roomById[session.room].name : ""}, Roundhouse Hall, 255 Bremner Blvd, Toronto`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  const url = URL.createObjectURL(new Blob([body], { type: "text/calendar" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${session.id}.ics`;
  link.click();
  URL.revokeObjectURL(url);
}
