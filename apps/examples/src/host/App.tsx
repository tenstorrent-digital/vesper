import { useEffect, useRef, useState } from "react";

import {
  TabPanel,
  TabsList,
  TabsRoot,
  TabTrigger,
} from "@tenstorrent/vesper/tabs";
import { Typography } from "@tenstorrent/vesper/typography";

import { FLOOR_SIZE } from "./data/floor";
import { FloorCounts, FloorKey } from "./floor/FloorLegend";
import { FloorPlan } from "./floor/FloorPlan";
import { TableSheet } from "./floor/TableSheet";
import { TableTiles } from "./floor/TableTiles";
import { UndoBar, useSettling } from "./flows";
import { seatCandidates, waitingQueue, type TableView } from "./model/derive";
import { useFloor, useMedia, useView, WIDE } from "./model/hooks";
import { isView, navigate, useRoute, type View } from "./model/route";
import { NightView } from "./night/NightView";
import { AddWalkInModal } from "./queue/AddWalkInModal";
import { ReservationsPanel, WaitingPanel } from "./queue/panels";
import { SeatPanel, selectedCandidate } from "./queue/SeatPanel";
import { TextModal } from "./queue/TextModal";
import { Header, TabBar } from "./shell/Header";

const DRAWING = { w: FLOOR_SIZE.w + 16, h: FLOOR_SIZE.h + 16, pad: 8 };

/** Where the drawing lands inside its box (it keeps its aspect ratio). The rows above and below align with it. */
function useDrawingEdge() {
  const ref = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ left: 0, width: 0 });
  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      const scale = Math.min(width / DRAWING.w, height / DRAWING.h);
      const drawn = DRAWING.w * scale;
      setEdge({
        left: (width - drawn) / 2 + DRAWING.pad * scale,
        width: drawn - 2 * DRAWING.pad * scale,
      });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return { ref, edge };
}

/** The floor drawing, which turns into a picker while a party is being seated. */
function FloorPane() {
  const { views, parties, now, plan } = useFloor();
  const route = useRoute();
  const settling = useSettling();
  const { ref, edge } = useDrawingEdge();
  const party = route.seat
    ? parties.find((candidate) => candidate.id === route.seat)
    : undefined;
  const seating =
    party && (party.status === "waiting" || party.status === "booked")
      ? party
      : undefined;
  const candidates = seating ? seatCandidates(seating, views, now) : null;
  // the tables that fit now or within half an hour, and the party's own table in the plan, stay lit
  const fits = new Set([
    ...(candidates
      ? [...candidates.available, ...candidates.soonAll].flatMap(
          (c) => c.tableIds,
        )
      : []),
    ...(seating ? (plan.byParty.get(seating.id)?.tableIds ?? []) : []),
  ]);
  const selected =
    candidates && seating
      ? (selectedCandidate(seating, candidates.available, plan, route.at)
          ?.tableIds ?? [])
      : [];

  const onSelect = (tableId: string) => {
    if (!candidates) {
      navigate({ table: tableId });
      return;
    }
    const pick =
      candidates.available.find((candidate) => candidate.id === tableId) ??
      candidates.available.find((candidate) =>
        candidate.tableIds.includes(tableId),
      );
    if (pick) navigate({ at: pick.id });
  };

  const align = { marginLeft: edge.left, width: edge.width || undefined };
  return (
    <section
      aria-label="Floor"
      className="bg-vesper-dot-pattern-secondary px-vesper-6 flex min-h-0 min-w-0 flex-1 flex-col"
    >
      <div className="flex min-h-vesper-14 shrink-0 items-center" style={align}>
        <FloorCounts views={views} />
      </div>
      <div ref={ref} className="min-h-0 flex-1">
        <FloorPlan
          views={views}
          plan={plan}
          now={now}
          label={
            seating
              ? `Floor plan: pick a table for ${seating.name}`
              : "Floor plan"
          }
          onSelect={onSelect}
          dimmed={candidates ? (id) => !fits.has(id) : undefined}
          showReady={candidates ? fits : undefined}
          selected={selected}
          settling={settling}
        />
      </div>
      <div className="flex min-h-vesper-12 shrink-0 items-center" style={align}>
        <FloorKey
          views={views}
          plan={plan}
          fadedFor={seating ? "Not free for them within 30 min" : undefined}
        />
      </div>
    </section>
  );
}

/** The left pane on a tablet: who's waiting and the reservations, or the seat panel. */
function QueuePane({ view }: { view: View }) {
  const route = useRoute();
  const { parties } = useFloor();
  if (route.seat)
    return (
      <aside className="border-vesper-border-tertiary bg-vesper-background-primary flex min-h-0 flex-col border-r">
        <SeatPanel partyId={route.seat} at={route.at} />
      </aside>
    );
  const tab = view === "reservations" ? "reservations" : "waiting";
  const waiting = waitingQueue(parties).length;
  const toCome = parties.filter(
    (party) => party.kind === "reservation" && party.status === "booked",
  ).length;
  return (
    <aside className="border-vesper-border-tertiary bg-vesper-background-primary flex min-h-0 flex-col border-r">
      <TabsRoot
        value={tab}
        onValueChange={(value) =>
          isView(value) &&
          navigate({ view: value, explicit: true }, { replace: true })
        }
        className="flex min-h-0 flex-1 flex-col"
      >
        <TabsList className="px-vesper-5 shrink-0">
          <TabTrigger value="waiting">
            Waiting{" "}
            <span className="text-vesper-text-tertiary tabular-nums">
              {waiting}
            </span>
          </TabTrigger>
          <TabTrigger value="reservations">
            Reservations{" "}
            <span className="text-vesper-text-tertiary tabular-nums">
              {toCome}
            </span>
          </TabTrigger>
        </TabsList>
        <TabPanel value="waiting" className="min-h-0 flex-1 overflow-y-auto">
          <WaitingPanel />
        </TabPanel>
        <TabPanel
          value="reservations"
          className="min-h-0 flex-1 overflow-y-auto"
        >
          <ReservationsPanel />
        </TabPanel>
      </TabsRoot>
      {/* the table sheet shows its own Undo while it's open */}
      {!route.table && <UndoBar />}
    </aside>
  );
}

function FloorScreen({ view }: { view: View }) {
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[23rem_minmax(0,1fr)] xl:grid-cols-[25rem_minmax(0,1fr)]">
      <h1 className="sr-only">Floor</h1>
      <QueuePane view={view} />
      <FloorPane />
    </div>
  );
}

/** On a phone, the tables that need someone now, above the tiles. */
function Exceptions({ views }: { views: Map<string, TableView> }) {
  const rows = [...views.values()].flatMap((view) => {
    const id = view.table.id;
    if (view.overBy > 0)
      return [{ id, text: `${view.overBy} min over the turn`, late: true }];
    if (view.status === "clearing")
      return [
        {
          id,
          text: `Needs clearing, ${view.minutes} min`,
          late: view.dirtyOverdue,
        },
      ];
    if (view.status === "held" && view.minutes >= 10)
      return [{ id, text: "Held, no reply to the text", late: true }];
    return [];
  });
  if (!rows.length) return null;
  return (
    <ul aria-label="Needs attention" className="m-0 list-none p-0">
      {rows.map((row) => (
        <li
          key={row.id}
          className="border-vesper-border-tertiary border-b first:border-t"
        >
          <button
            type="button"
            className="row gap-vesper-3 flex min-h-vesper-12 w-full cursor-pointer items-center bg-transparent text-left"
            onClick={() => navigate({ table: row.id })}
          >
            <Typography
              as="span"
              variant="label-md-bold"
              className="w-vesper-16 shrink-0 tabular-nums"
            >
              Table {row.id}
            </Typography>
            <Typography
              as="span"
              variant="label-md"
              className={
                row.late
                  ? "text-vesper-text-warning"
                  : "text-vesper-text-secondary"
              }
            >
              {row.text}
            </Typography>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Phones show one thing at a time, chosen in the tab bar. */
function PhoneScreen({ view }: { view: View }) {
  const route = useRoute();
  const { views, plan, now } = useFloor();
  if (route.seat)
    return (
      <div className="flex h-[calc(100svh-7rem-env(safe-area-inset-bottom))] flex-col">
        <SeatPanel partyId={route.seat} at={route.at} />
      </div>
    );
  if (view === "waiting")
    return (
      <>
        <h1 className="sr-only">Waiting</h1>
        <WaitingPanel />
      </>
    );
  if (view === "reservations")
    return (
      <>
        <h1 className="sr-only">Reservations</h1>
        <ReservationsPanel />
      </>
    );
  return (
    <div className="gap-vesper-5 px-vesper-4 py-vesper-5 flex flex-col">
      <h1 className="sr-only">Floor</h1>
      <FloorCounts views={views} compact />
      <Exceptions views={views} />
      <TableTiles
        views={views}
        plan={plan}
        now={now}
        onSelect={(tableId) => navigate({ table: tableId })}
      />
      <FloorKey views={views} plan={plan} />
    </div>
  );
}

export function App() {
  const route = useRoute();
  const view = useView();
  const wide = useMedia(WIDE);
  return (
    <div className="flex min-h-svh flex-col lg:h-svh">
      <Header />
      <main
        className={`flex min-h-0 flex-1 flex-col pb-[calc(var(--vesper-spacing-14)+var(--vesper-spacing-6)+env(safe-area-inset-bottom))] lg:pb-0 ${
          view === "night" ? "lg:overflow-y-auto" : ""
        }`}
      >
        {view === "night" ? (
          <NightView />
        ) : wide ? (
          <FloorScreen view={view} />
        ) : (
          <PhoneScreen view={view} />
        )}
      </main>
      {!wide && (
        <UndoBar className="bottom-[calc(var(--vesper-spacing-14)+env(safe-area-inset-bottom))] fixed inset-x-0 z-10" />
      )}
      <TabBar />
      <TableSheet tableId={route.table} />
      <TextModal partyId={route.text} at={route.at} />
      <AddWalkInModal open={Boolean(route.add)} />
    </div>
  );
}
