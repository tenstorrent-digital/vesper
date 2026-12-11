import { Select } from "@tenstorrent/vesper/select";
import { Toggle } from "@tenstorrent/vesper/toggle";

import { TASKS, type TaskFilter } from "../data/models";
import { setParams, useLocation } from "../lib/router";

export function useTask(): TaskFilter {
  const { params } = useLocation();
  const task = params.get("task");
  return TASKS.some((t) => t.id === task) ? (task as TaskFilter) : "all";
}

export const taskName = (task: TaskFilter) =>
  TASKS.find((t) => t.id === task)!.name;

const setTask = (v: string | null) =>
  v && setParams({ task: v === "all" ? null : v });

/** the task picker shared by every page: segmented on desktop, a select on phones */
export function TaskPicker({ task }: { task: TaskFilter }) {
  return (
    <>
      <Toggle
        size="sm"
        aria-label="Task"
        className="hidden self-start sm:inline-flex"
        options={TASKS.map((t) => ({ value: t.id, text: t.name }))}
        value={task}
        onValueChange={setTask}
      />
      <Select
        size="md"
        aria-label="Task"
        className="w-full sm:hidden"
        options={TASKS.map((t) => ({ value: t.id, label: t.name }))}
        value={task}
        onValueChange={setTask}
      />
    </>
  );
}
