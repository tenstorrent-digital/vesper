import { useState } from "react";

import { IconButton } from "@tenstorrent/vesper/icon-button";
import { ArrowDown, ArrowUp, Ellipses } from "@tenstorrent/vesper/icons";
import { Menu } from "@tenstorrent/vesper/menu";
import { Typography } from "@tenstorrent/vesper/typography";

import { format, now } from "../lib/clock";
import {
  plantStates,
  poseOf,
  roomOrder,
  waterLeft,
  type PlantState,
} from "../lib/plan";
import { Link } from "../lib/router";
import { moveRoom, useData } from "../lib/store";
import { PlantGlyph } from "./PlantGlyph";

export function whenLabel(state: PlantState): string {
  const { water } = state;
  if (water.state === "late") return `${format.days(-water.daysLeft)} late`;
  if (water.state === "due") return "Today";
  if (water.state === "soon") return "Tomorrow";
  return `In ${format.days(water.daysLeft)}`;
}

/** The second line under a name: its kind, unless the name already says it. */
function kindLine(state: PlantState): { text: string; latin: boolean } {
  const name = state.plant.name.toLowerCase();
  const kind = state.species.name.toLowerCase();
  return name.includes(kind)
    ? { text: state.species.latin, latin: true }
    : { text: state.species.name, latin: false };
}

/**
 * Every plant, grouped by room in walking order. The order inside a room is
 * set when the list appears, so watering a plant doesn't move it under the
 * pointer.
 */
export function PlantList({ selectedId }: { selectedId: string | null }) {
  const data = useData();
  const states = plantStates(data, now());
  const rooms = roomOrder(data);
  const key = data.plants.map((plant) => `${plant.id}:${plant.room}`).join();
  const [order, setOrder] = useState(() => sortedIds(states));
  const [orderKey, setOrderKey] = useState(key);
  if (orderKey !== key) {
    setOrderKey(key);
    setOrder(sortedIds(states));
  }
  const byId = new Map(states.map((state) => [state.plant.id, state]));

  return (
    <div className="flex flex-col gap-vesper-8">
      {rooms.map((room, index) => {
        const inRoom = order
          .map((id) => byId.get(id))
          .filter((state): state is PlantState => state?.plant.room === room);
        return (
          <section key={room} aria-labelledby={`room-${index}`}>
            <div className="flex items-center justify-between gap-vesper-2 pb-vesper-1">
              <Typography
                as="h2"
                id={`room-${index}`}
                variant="label-sm"
                className="text-vesper-text-secondary"
              >
                {room}
                <span className="ml-vesper-2 text-vesper-text-tertiary tabular-nums">
                  <span className="sr-only">: </span>
                  {inRoom.length}
                </span>
              </Typography>
              <Menu
                as={IconButton}
                variant="ghost"
                size="md"
                icon={<Ellipses />}
                aria-label={`Move ${room}`}
                align="end"
                width={220}
                className="-mr-vesper-2"
                items={[
                  {
                    text: "Move up",
                    icon: <ArrowUp />,
                    description: "Earlier in the morning round",
                    style: index === 0 ? "disabled" : "default",
                    onSelect: () => moveRoom(room, -1),
                  },
                  {
                    text: "Move down",
                    icon: <ArrowDown />,
                    style: index === rooms.length - 1 ? "disabled" : "default",
                    onSelect: () => moveRoom(room, 1),
                  },
                ]}
              />
            </div>
            <ul className="m-0 list-none border-t border-vesper-border-tertiary p-0">
              {inRoom.map((state) => (
                <PlantListRow
                  key={state.plant.id}
                  state={state}
                  selected={state.plant.id === selectedId}
                />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function sortedIds(states: PlantState[]): string[] {
  return states
    .toSorted((a, b) => a.water.daysLeft - b.water.daysLeft)
    .map((state) => state.plant.id);
}

function PlantListRow({
  state,
  selected,
}: {
  state: PlantState;
  selected: boolean;
}) {
  const { plant, species, water } = state;
  const kind = kindLine(state);
  return (
    <li className="border-b border-vesper-border-tertiary">
      <Link
        to={`/plants/${plant.id}`}
        aria-current={selected ? "page" : undefined}
        className={`sprout-focus flex items-center gap-vesper-3 px-vesper-2 py-vesper-2 text-inherit no-underline transition-colors duration-vesper-fast ${
          selected ? "bg-vesper-tint-neutral-200" : "sprout-hover"
        }`}
      >
        <PlantGlyph
          form={species.form}
          pose={poseOf(state)}
          water={waterLeft(state)}
          size={40}
          className="text-vesper-icon-secondary"
        />
        <span className="flex min-w-0 flex-1 flex-col gap-vesper-1">
          <Typography
            as="span"
            variant="label-md-bold"
            className="truncate"
            title={plant.name}
          >
            {plant.name}
          </Typography>
          <Typography
            as="span"
            variant="label-sm"
            className={`truncate text-vesper-text-tertiary ${kind.latin ? "italic" : ""}`}
            translate={kind.latin ? "no" : undefined}
          >
            {kind.text}
          </Typography>
        </span>
        <Typography
          as="span"
          variant="label-sm"
          className={`shrink-0 whitespace-nowrap tabular-nums ${
            water.state === "late"
              ? "text-vesper-text-warning"
              : "text-vesper-text-secondary"
          }`}
        >
          {whenLabel(state)}
        </Typography>
      </Link>
    </li>
  );
}
