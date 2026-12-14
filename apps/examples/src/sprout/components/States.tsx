import { Button } from "@tenstorrent/vesper/button";
import { Material } from "@tenstorrent/vesper/material";
import { Skeleton } from "@tenstorrent/vesper/skeleton";
import { Typography } from "@tenstorrent/vesper/typography";

import type { Form } from "../lib/species";

import { setParams } from "../lib/router";
import { speciesOf } from "../lib/species";
import { Droplet, DropletSolid } from "./icons";
import { PlantGlyph, type Pose } from "./PlantGlyph";

const EXAMPLES = ["monstera", "snake", "pothos", "fiddle"];

const SAMPLE: {
  form: Form;
  name: string;
  status: string;
  pose: Pose;
  water: number;
  late?: boolean;
  done?: boolean;
}[] = [
  {
    form: "blades",
    name: "Snake plant",
    status: "1 day late",
    pose: "late",
    water: 0,
    late: true,
  },
  {
    form: "split",
    name: "Monstera",
    status: "Due today",
    pose: "due",
    water: 0,
  },
  {
    form: "trailing",
    name: "Golden pothos",
    status: "Watered 8:12 AM",
    pose: "upright",
    water: 1,
    done: true,
  },
];

/** First run shows what lives here and the one action that fills it, with plants to start from. */
export function EmptyState() {
  return (
    <div className="grid grid-cols-1 items-start gap-vesper-12 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-vesper-16">
      <section className="flex flex-col gap-vesper-8">
        <div className="flex flex-col gap-vesper-3">
          <Typography as="h1" variant="heading-md">
            No plants yet
          </Typography>
          <Typography
            variant="copy-md"
            className="max-w-[36rem] text-vesper-text-secondary"
          >
            Add one and Sprout works out when it needs water from its kind, its
            pot and its light, and stretches the schedule through winter.
          </Typography>
        </div>
        <Button
          className="self-start"
          onClick={() => setParams({ open: "add" })}
        >
          Add plant
        </Button>
        <div className="flex flex-col gap-vesper-3">
          <Typography
            as="h2"
            variant="label-sm"
            className="text-vesper-text-secondary"
          >
            Or start from a common one
          </Typography>
          <div className="grid grid-cols-2 gap-vesper-3 sm:grid-cols-4">
            {EXAMPLES.map((id) => {
              const species = speciesOf(id);
              return (
                <Material
                  key={id}
                  as="button"
                  type="button"
                  variant="interactive"
                  className="sprout-press flex flex-col items-start gap-vesper-3 p-vesper-4 text-left"
                  onClick={() => setParams({ open: "add", species: id })}
                >
                  <PlantGlyph
                    form={species.form}
                    size={40}
                    className="text-vesper-icon-secondary"
                  />
                  <span className="flex flex-col gap-vesper-1">
                    <Typography as="span" variant="label-md-bold">
                      {species.name}
                    </Typography>
                    <Typography
                      as="span"
                      variant="copy-xs"
                      className="text-vesper-text-tertiary italic"
                      translate="no"
                    >
                      {species.latin}
                    </Typography>
                  </span>
                </Material>
              );
            })}
          </div>
        </div>
      </section>

      {/* a faded example of a morning shows what will live on the empty page */}
      <figure
        className="m-0 flex flex-col gap-vesper-3 rounded-vesper-3 border border-vesper-border-tertiary bg-vesper-dot-pattern-secondary p-vesper-5"
        aria-label="Example of a morning in Sprout"
      >
        <Typography
          as="figcaption"
          variant="label-xs-mono"
          className="uppercase text-vesper-text-tertiary"
        >
          Example
        </Typography>
        <ul className="m-0 list-none p-0 opacity-75" aria-hidden="true">
          {SAMPLE.map((row) => (
            <li
              key={row.name}
              className="flex items-center gap-vesper-3 border-b border-vesper-border-tertiary py-vesper-3 last:border-0"
            >
              <PlantGlyph
                form={row.form}
                pose={row.pose}
                water={row.water}
                size={36}
                className={
                  row.done
                    ? "text-vesper-icon-tertiary"
                    : "text-vesper-icon-secondary"
                }
              />
              <span className="flex min-w-0 flex-1 flex-col gap-vesper-2">
                <Typography
                  as="span"
                  variant="label-md-bold"
                  className={row.done ? "text-vesper-text-secondary" : ""}
                >
                  {row.name}
                </Typography>
                <Typography
                  as="span"
                  variant="label-sm"
                  className={
                    row.late
                      ? "text-vesper-text-warning"
                      : "text-vesper-text-tertiary"
                  }
                >
                  {row.status}
                </Typography>
              </span>
              <span
                className="sprout-water-button pointer-events-none"
                data-pressed={row.done}
              >
                {row.done ? (
                  <DropletSolid width={20} height={20} />
                ) : (
                  <Droplet width={20} height={20} />
                )}
              </span>
            </li>
          ))}
        </ul>
      </figure>
    </div>
  );
}

/** Loading: the Today layout, in skeletons of the same weight. */
export function LoadingState() {
  return (
    <div
      className="grid grid-cols-1 gap-vesper-12 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-vesper-16"
      aria-busy="true"
      aria-label="Loading your plants"
    >
      <div className="flex flex-col gap-vesper-8">
        <div className="flex flex-col gap-vesper-3">
          <Skeleton width={190} height={13} />
          <Skeleton width={210} height={56} />
          <Skeleton width={260} height={14} />
        </div>
        <Skeleton width="100%" className="h-[3.75rem] sm:h-[6.25rem]" />
        <div className="flex flex-col gap-vesper-2">
          <div className="flex min-h-vesper-6 items-center justify-between">
            <Skeleton width={64} height={13} />
            <Skeleton width={88} height={13} />
          </div>
          <div className="grid grid-cols-7">
            {Array.from({ length: 7 }, (_, index) => (
              <div
                key={index}
                className="flex flex-col items-center gap-vesper-2 py-vesper-2"
              >
                <Skeleton width={24} height={13} />
                <Skeleton shape="circle" size={32} />
                <Skeleton width={28} height={6} />
              </div>
            ))}
          </div>
        </div>
        <div className="flex flex-col">
          <Skeleton width={80} height={13} className="mb-vesper-3" />
          {Array.from({ length: 5 }, (_, index) => (
            <div
              key={index}
              className="flex items-center gap-vesper-3 border-b border-vesper-border-tertiary py-vesper-3"
            >
              <Skeleton size={40} />
              <div className="flex flex-1 flex-col gap-vesper-2">
                <Skeleton width={140} height={14} />
                <Skeleton width={90} height={12} />
              </div>
              <Skeleton shape="circle" size={44} />
            </div>
          ))}
        </div>
      </div>
      <div className="hidden flex-col gap-vesper-4 lg:flex">
        <Skeleton width={140} height={20} />
        {Array.from({ length: 3 }, (_, index) => (
          <Skeleton key={index} height={56} width="100%" />
        ))}
      </div>
    </div>
  );
}

/** Storage blocked or unreadable: what happened, and how to fix it. */
export function ErrorState() {
  return (
    <section
      className="flex max-w-[36rem] flex-col items-start gap-vesper-6"
      role="alert"
    >
      <div
        aria-hidden="true"
        className="flex size-[7.5rem] items-end justify-center rounded-vesper-3 border border-vesper-border-tertiary bg-vesper-dot-pattern-secondary pb-vesper-1 text-vesper-icon-tertiary"
      >
        <PlantGlyph
          form="split"
          pose="late"
          size={104}
          className="h-[88%] w-auto"
        />
      </div>
      <div className="flex flex-col gap-vesper-3">
        <Typography as="h1" variant="heading-md">
          Couldn’t open your plants
        </Typography>
        <Typography
          variant="copy-md"
          className="text-pretty text-vesper-text-secondary"
        >
          Sprout keeps your plants in this browser, and the browser blocked
          storage for this site. Allow site data for this page in your browser’s
          privacy settings, then reload.
        </Typography>
      </div>
      <Button variant="tertiary" onClick={() => location.reload()}>
        Reload
      </Button>
    </section>
  );
}
