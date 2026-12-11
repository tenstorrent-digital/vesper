import { useState } from "react";

import { Button } from "@tenstorrent/vesper/button";
import { Chip } from "@tenstorrent/vesper/chip";
import { CaretDown, CaretUp, Close, Search } from "@tenstorrent/vesper/icons";
import { Select } from "@tenstorrent/vesper/select";
import { TextInput } from "@tenstorrent/vesper/text-input";

import {
  LICENSES,
  MODELS,
  type LicenseId,
  type Model,
  type TaskFilter,
} from "../data/models";
import { setParams, useLocation } from "../lib/router";
import { usePins } from "../lib/state";
import { Pin } from "./icons";
import { TaskPicker } from "./TaskPicker";

export const SIZES = [
  { id: "s", label: "Under 10B", test: (p: number) => p < 10 },
  { id: "m", label: "10–40B", test: (p: number) => p >= 10 && p <= 40 },
  { id: "l", label: "Over 40B", test: (p: number) => p > 40 },
] as const;

const LICENSE_OPTIONS = [
  { value: "any", label: "Any license" },
  { value: "permissive", label: "Permissive (Apache 2.0, MIT)" },
  ...(Object.keys(LICENSES) as LicenseId[]).map((id) => ({
    value: id,
    label: `${LICENSES[id].name} (${MODELS.filter((m) => m.license === id).length})`,
  })),
];

/** size, license, pinned and search filters, kept in the URL and shared by every page */
export function useModelFilters() {
  const { params } = useLocation();
  const pins = usePins();
  const sizes = (params.get("size") ?? "").split(",").filter(Boolean);
  const license = params.get("license") ?? "any";
  const pinnedOnly = params.get("pinned") === "1";
  const query = params.get("q") ?? "";
  const q = query.trim().toLowerCase();

  const matches = (model: Model) => {
    if (
      sizes.length &&
      !SIZES.some((s) => sizes.includes(s.id) && s.test(model.params))
    )
      return false;
    if (license === "permissive" && !LICENSES[model.license].permissive)
      return false;
    if (
      license !== "any" &&
      license !== "permissive" &&
      model.license !== license
    )
      return false;
    if (pinnedOnly && !pins.includes(model.id)) return false;
    if (q && !`${model.name} ${model.family}`.toLowerCase().includes(q))
      return false;
    return true;
  };

  const active =
    sizes.length > 0 || license !== "any" || pinnedOnly || query !== "";
  const constraints = [
    ...SIZES.filter((s) => sizes.includes(s.id)).map((s) =>
      s.label.toLowerCase(),
    ),
    license === "permissive"
      ? "permissive license"
      : license !== "any"
        ? `${LICENSES[license as LicenseId].name} license`
        : null,
    pinnedOnly ? "pinned" : null,
    query ? `“${query}”` : null,
  ].filter(Boolean) as string[];

  return {
    sizes,
    license,
    pinnedOnly,
    query,
    pins,
    matches,
    active,
    constraints,
  };
}

export const clearFilters = () =>
  setParams({ size: null, license: null, pinned: null, q: null });

/** the task picker plus the filters, in one row */
export function FilterBar({
  task,
  search = true,
}: {
  task: TaskFilter;
  search?: boolean;
}) {
  const { sizes, license, pinnedOnly, query, pins, constraints } =
    useModelFilters();
  // phones: the filters fold behind one button, and the answer fits on the first screen
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col gap-vesper-3 xl:flex-row xl:items-center xl:justify-between">
      <div className="flex items-center gap-vesper-2">
        <div className="min-w-0 flex-1">
          <TaskPicker task={task} />
        </div>
        <Button
          variant="tertiary"
          size="md"
          className="shrink-0 sm:hidden"
          aria-expanded={open}
          aria-controls="model-filters"
          iconRight={open ? <CaretUp /> : <CaretDown />}
          onClick={() => setOpen(!open)}
        >
          {constraints.length ? `Filters ${constraints.length}` : "Filters"}
        </Button>
      </div>
      <div
        id="model-filters"
        className={`flex-wrap items-center gap-vesper-2 ${open ? "flex" : "hidden"} sm:flex`}
      >
        {SIZES.map((s) => {
          const on = sizes.includes(s.id);
          const count = MODELS.filter((m) => s.test(m.params)).length;
          return (
            <Chip
              key={s.id}
              size="md"
              className="!h-vesper-8"
              selected={on}
              onChange={() =>
                setParams({
                  size:
                    (on
                      ? sizes.filter((x) => x !== s.id)
                      : [...sizes, s.id]
                    ).join(",") || null,
                })
              }
            >
              <span className="whitespace-nowrap tabular-nums">
                {s.label}
                <span className={on ? "" : "text-vesper-text-tertiary"}>
                  {" "}
                  {count}
                </span>
              </span>
            </Chip>
          );
        })}
        <Chip
          size="md"
          className="!h-vesper-8"
          selected={pinnedOnly}
          iconLeft={<Pin width={14} height={14} />}
          onChange={() => setParams({ pinned: pinnedOnly ? null : "1" })}
        >
          <span className="whitespace-nowrap tabular-nums">
            Pinned
            <span className={pinnedOnly ? "" : "text-vesper-text-tertiary"}>
              {" "}
              {pins.length}
            </span>
          </span>
        </Chip>
        <Select
          size="sm"
          aria-label="License"
          options={LICENSE_OPTIONS}
          value={license}
          onValueChange={(v) =>
            setParams({ license: !v || v === "any" ? null : v })
          }
          className="w-[14.5rem]"
        />
        {search && (
          <TextInput
            size="sm"
            aria-label="Search models"
            placeholder="e.g. Qwen"
            iconLeft={<Search />}
            value={query}
            onChange={(e) => setParams({ q: e.target.value || null })}
            iconRight={query ? <Close /> : undefined}
            iconRightAction={
              query
                ? {
                    handler: () => setParams({ q: null }),
                    ariaLabel: "Clear search",
                  }
                : undefined
            }
            className="w-full sm:w-[11rem]"
          />
        )}
      </div>
    </div>
  );
}
