import { Button } from "@tenstorrent/vesper/button";
import { IconButton } from "@tenstorrent/vesper/icon-button";
import { Add, Trash } from "@tenstorrent/vesper/icons";
import { Tooltip } from "@tenstorrent/vesper/tooltip";
import { Typography } from "@tenstorrent/vesper/typography";

import { CARE_ICON } from "../components/icons";
import { PlantRow } from "../components/PlantRow";
import { removeLogWithUndo } from "../lib/actions";
import { dayOf, formatPast, formatTime, today } from "../lib/clock";
import {
  type Garden,
  CARE_PAST,
  conditionOf,
  roomsOf,
  waterState,
} from "../lib/model";
import { hrefTo, onLinkClick } from "../lib/router";
import { useGarden } from "../lib/store";
import { openOverlay } from "../lib/ui";
import { FirstRunPanel } from "./FirstRun";

const RECENT = 10;

/** "Today, 08:12", "Yesterday, 19:03", then the day as everywhere else. */
function loggedWhen(at: string, day: number) {
  const ago = day - dayOf(new Date(at));
  return ago <= 1
    ? `${formatPast(dayOf(new Date(at)))}, ${formatTime(at)}`
    : formatPast(dayOf(new Date(at)));
}

function RecentCare({ garden, day }: { garden: Garden; day: number }) {
  const names = new Map(garden.plants.map((p) => [p.id, p.name]));
  const recent = garden.events
    .filter((e) => names.has(e.plantId) && dayOf(new Date(e.at)) <= day)
    .toSorted((a, b) => b.at.localeCompare(a.at))
    .slice(0, RECENT);
  return (
    <section aria-labelledby="recent-title">
      <Typography as="h2" id="recent-title" variant="heading-sm">
        Recent care
      </Typography>
      {recent.length ? (
        <ul className="mt-vesper-3 flex flex-col divide-y divide-vesper-border-tertiary">
          {recent.map((event) => {
            const Icon = CARE_ICON[event.kind];
            const name = names.get(event.plantId)!;
            const when = loggedWhen(event.at, day);
            return (
              <li
                key={event.id}
                className="row flex items-center gap-vesper-3 py-vesper-2"
              >
                <span className="flex shrink-0 text-vesper-icon-tertiary">
                  <Icon size={16} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-vesper-1">
                  <Typography
                    as="a"
                    href={hrefTo(`/plants/${event.plantId}`)}
                    onClick={onLinkClick(`/plants/${event.plantId}`)}
                    variant="label-md"
                    title={`${CARE_PAST[event.kind]} ${name}`}
                    className="row-link truncate whitespace-nowrap text-vesper-text-primary"
                  >
                    {CARE_PAST[event.kind]} {name}
                  </Typography>
                  <Typography
                    as="span"
                    variant="label-xs"
                    className="whitespace-nowrap tabular-nums text-vesper-text-tertiary"
                  >
                    {when}
                  </Typography>
                </span>
                <Tooltip content="Remove log" delayDuration={300}>
                  <IconButton
                    className="row-action row-tool"
                    variant="ghost"
                    size="sm"
                    icon={<Trash width={16} height={16} />}
                    aria-label={`Remove log: ${CARE_PAST[event.kind]} ${name}, ${when}`}
                    onClick={() => removeLogWithUndo(event)}
                  />
                </Tooltip>
              </li>
            );
          })}
        </ul>
      ) : (
        <Typography
          variant="copy-sm"
          className="mt-vesper-2 text-vesper-text-secondary"
        >
          Waterings, feeds and repots show up here as you log them.
        </Typography>
      )}
    </section>
  );
}

export function PlantsPage() {
  const garden = useGarden();
  const day = today();
  if (garden.plants.length === 0) {
    return <FirstRunPanel />;
  }
  const rooms = roomsOf(garden).toSorted((a, b) => a.localeCompare(b));

  return (
    <div className="grid grid-cols-1 gap-vesper-12 lg:grid-cols-[minmax(0,44rem)_20rem] lg:justify-between lg:gap-vesper-16">
      <section aria-labelledby="plants-title">
        <div className="flex items-end justify-between gap-vesper-4">
          <div className="flex flex-col gap-vesper-2">
            <Typography as="h1" id="plants-title" variant="heading-lg">
              Plants
            </Typography>
            <Typography
              variant="copy-sm"
              className="tabular-nums text-vesper-text-secondary"
            >
              {garden.plants.length}{" "}
              {garden.plants.length === 1 ? "plant" : "plants"} in{" "}
              {rooms.length} {rooms.length === 1 ? "room" : "rooms"}
            </Typography>
          </div>
          <Button
            iconLeft={<Add width={16} height={16} />}
            onClick={() => openOverlay({ kind: "add" })}
          >
            Add plant
          </Button>
        </div>
        <div className="mt-vesper-8 flex flex-col gap-vesper-8">
          {rooms.map((room) => {
            const plants = garden.plants
              .filter((p) => p.room === room)
              .map((plant) => ({
                plant,
                state: waterState(plant, garden.events, day),
              }))
              .toSorted(
                (a, b) =>
                  a.state.due - b.state.due ||
                  a.plant.name.localeCompare(b.plant.name),
              );
            const id = `room-${room.replace(/\W+/g, "-").toLowerCase()}`;
            return (
              <section key={room} aria-labelledby={id}>
                <Typography
                  as="h2"
                  id={id}
                  variant="label-xs-mono"
                  className="uppercase text-vesper-text-tertiary"
                >
                  {room}
                </Typography>
                <ul className="rows mt-vesper-2 flex flex-col">
                  {plants.map(({ plant, state }) => (
                    <PlantRow
                      key={plant.id}
                      plant={plant}
                      state={state}
                      condition={conditionOf(garden, plant.id)?.condition}
                    />
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </section>
      <aside className="lg:pt-vesper-1">
        <RecentCare garden={garden} day={day} />
      </aside>
    </div>
  );
}
