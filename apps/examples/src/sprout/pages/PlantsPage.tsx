import { useEffect } from "react";

import { ArrowLeft } from "@tenstorrent/vesper/icons";
import { TextButton } from "@tenstorrent/vesper/text-button";
import { Typography } from "@tenstorrent/vesper/typography";

import { CareActions, PlantDetail } from "../components/PlantDetail";
import { PlantList } from "../components/PlantList";
import { now } from "../lib/clock";
import { useWide } from "../lib/hooks";
import { plantStates, roomOrder } from "../lib/plan";
import { Link } from "../lib/router";
import { useData } from "../lib/store";

export function PlantsPage({ plantId }: { plantId: string | null }) {
  const data = useData();
  const wide = useWide();
  const plant = plantId
    ? (data.plants.find((entry) => entry.id === plantId) ?? null)
    : null;

  // phones: a plant gets the whole screen, with its actions under the thumb
  const phoneDetail = !wide && plantId !== null;
  useEffect(() => {
    document.body.classList.toggle(
      "sprout-has-actionbar",
      phoneDetail && plant !== null,
    );
    return () => document.body.classList.remove("sprout-has-actionbar");
  }, [phoneDetail, plant]);

  if (plantId && !plant) {
    return (
      <div className="flex max-w-[40rem] flex-col gap-vesper-4">
        <Typography as="h1" variant="heading-md">
          This plant isn’t in Sprout anymore
        </Typography>
        <Typography variant="copy-sm" className="text-vesper-text-secondary">
          It may have been deleted on this device.
        </Typography>
        <TextButton
          as={Link}
          to="/plants"
          iconLeft={<ArrowLeft />}
          className="self-start"
        >
          All plants
        </TextButton>
      </div>
    );
  }

  if (phoneDetail && plant) {
    return (
      <>
        <PlantDetail plant={plant} level="h1" />
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-vesper-border-tertiary bg-vesper-background-primary px-vesper-4 pt-vesper-3 pb-[calc(var(--vesper-spacing-3)+env(safe-area-inset-bottom))]">
          <CareActions plant={plant} data={data} stretch />
        </div>
      </>
    );
  }

  // desktop shows the first plant in the list until another is picked
  const states = plantStates(data, now());
  const rooms = roomOrder(data);
  const first = rooms
    .map(
      (room) =>
        states
          .filter((state) => state.plant.room === room)
          .toSorted((a, b) => a.water.daysLeft - b.water.daysLeft)[0],
    )
    .find(Boolean);
  const selected = plant ?? (wide ? (first?.plant ?? null) : null);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[22rem_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col gap-vesper-8 lg:pr-vesper-10">
        <header className="flex flex-col gap-vesper-2">
          <Typography as="h1" variant="heading-md">
            Plants
          </Typography>
          <Typography variant="copy-sm" className="text-vesper-text-secondary">
            {`${data.plants.length} ${data.plants.length === 1 ? "plant" : "plants"} in ${rooms.length} ${rooms.length === 1 ? "room" : "rooms"}`}
          </Typography>
        </header>
        <PlantList selectedId={wide ? (selected?.id ?? null) : null} />
      </div>
      {wide && selected && (
        <div className="min-w-0 border-l border-vesper-border-tertiary pl-vesper-10">
          <PlantDetail key={selected.id} plant={selected} level="h2" />
        </div>
      )}
    </div>
  );
}
