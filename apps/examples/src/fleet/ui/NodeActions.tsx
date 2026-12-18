import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { Admonition } from "@tenstorrent/vesper/admonition";
import { Button } from "@tenstorrent/vesper/button";
import { FormInputMessage } from "@tenstorrent/vesper/form-input-message";
import { Modal } from "@tenstorrent/vesper/modal";
import { TextInput } from "@tenstorrent/vesper/text-input";
import { addToast } from "@tenstorrent/vesper/toast";
import { Typography } from "@tenstorrent/vesper/typography";

import type { Job } from "../sim/types";

import { fmtInt } from "../format";
import { jobsOnNode, nodeHealth } from "../sim/derive";
import { actions, getState, useFleet, when } from "../sim/store";
import { JobKindTag } from "./status";

type NodeActionsApi = {
  cordon: (ids: string[]) => void;
  uncordon: (ids: string[]) => void;
  requestDrain: (ids: string[]) => void;
  requestReboot: (id: string) => void;
  requestCancelJob: (id: string) => void;
  requeueJob: (id: string) => void;
};

const Ctx = createContext<NodeActionsApi | null>(null);

export function useNodeActions() {
  const api = useContext(Ctx);
  if (!api)
    throw new Error("useNodeActions must be used inside <NodeActionsProvider>");
  return api;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const listNames = (ids: string[]) =>
  ids.length <= 2 ? ids.join(" and ") : `${ids.length} nodes`;

/** One empty list for a closed dialog, so it stays the same between renders. */
const NO_IDS: string[] = [];

export function NodeActionsProvider({ children }: { children: ReactNode }) {
  const [drainIds, setDrainIds] = useState<string[] | null>(null);
  const [rebootId, setRebootId] = useState<string | null>(null);
  const [cancelJobId, setCancelJobId] = useState<string | null>(null);

  const uncordon = useCallback((ids: string[]) => {
    const targets = ids.filter(
      (id) =>
        getState().nodes.find((n) => n.id === id)?.sched !== "schedulable",
    );
    if (!targets.length) return;
    for (const id of targets) actions.uncordon(id);
    addToast({
      variant: "success",
      timeout: 5000,
      content: `Uncordoned ${listNames(targets)}. New jobs can be scheduled.`,
    });
  }, []);

  const cordon = useCallback(
    (ids: string[]) => {
      const targets = ids.filter(
        (id) =>
          getState().nodes.find((n) => n.id === id)?.sched === "schedulable",
      );
      if (!targets.length) return;
      for (const id of targets) actions.cordon(id);
      addToast({
        variant: "success",
        timeout: 8000,
        content: `Cordoned ${listNames(targets)}. Running jobs keep running; no new jobs will be placed.`,
        action: {
          content: "Undo",
          altText: "Uncordon the node from its actions menu",
          handler: () => uncordon(targets),
        },
      });
    },
    [uncordon],
  );

  const requeueJob = useCallback((id: string) => {
    actions.requeueJob(id);
    const job = getState().jobs.find((j) => j.id === id);
    if (job)
      addToast({
        variant: "success",
        timeout: 5000,
        content: `Resubmitted ${job.name}. It’s back in the queue.`,
      });
  }, []);

  const api = useMemo<NodeActionsApi>(
    () => ({
      cordon,
      uncordon,
      requestDrain: (ids) => setDrainIds(ids),
      requestReboot: (id) => setRebootId(id),
      requestCancelJob: (id) => setCancelJobId(id),
      requeueJob,
    }),
    [cordon, uncordon, requeueJob],
  );

  return (
    <Ctx.Provider value={api}>
      {children}
      <DrainModal ids={drainIds} onClose={() => setDrainIds(null)} />
      <RebootModal
        id={rebootId}
        onClose={() => setRebootId(null)}
        onDrainInstead={(id) => {
          setRebootId(null);
          setDrainIds([id]);
        }}
      />
      <CancelJobModal id={cancelJobId} onClose={() => setCancelJobId(null)} />
    </Ctx.Provider>
  );
}

function JobList({ jobs }: { jobs: Job[] }) {
  if (!jobs.length) return null;
  return (
    <ul className="m-0 flex max-h-40 list-none flex-col gap-vesper-1 overflow-y-auto p-0">
      {jobs.map((job) => (
        <li
          key={job.id}
          className="flex min-w-0 items-center justify-between gap-vesper-3"
        >
          <Typography
            as="span"
            variant="label-sm-mono"
            translate="no"
            className="min-w-0 truncate"
          >
            {job.name}
          </Typography>
          <JobKindTag kind={job.kind} />
        </li>
      ))}
    </ul>
  );
}

function DrainModal({
  ids,
  onClose,
}: {
  ids: string[] | null;
  onClose: () => void;
}) {
  const state = useFleet();
  const [reason, setReason] = useState("Maintenance");
  const reasonId = useId();
  const open = ids !== null && ids.length > 0;
  const targets = ids ?? NO_IDS;
  const jobs = useMemo(() => {
    const seen = new Map<string, Job>();
    for (const id of targets)
      for (const job of jobsOnNode(state, id)) seen.set(job.id, job);
    return [...seen.values()];
  }, [state, targets]);
  const title =
    targets.length === 1
      ? `Drain ${targets[0]}?`
      : `Drain ${targets.length} nodes?`;

  const confirm = () => {
    for (const id of targets)
      actions.drain(id, reason.trim() || "Manual drain");
    const label = listNames(targets);
    const toast = addToast({
      variant: "loading",
      content: jobs.length
        ? `Draining ${label}: evicting ${plural(jobs.length, "job")}…`
        : `Draining ${label}…`,
    });
    when(
      (s) =>
        targets.every(
          (id) => s.nodes.find((n) => n.id === id)?.sched !== "draining",
        ),
      () =>
        toast.update({
          variant: "success",
          timeout: 6000,
          content: `${label} drained. Safe to take down for maintenance.`,
        }),
    );
    onClose();
  };

  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && onClose()}
      width={520}
      title={title}
      description="Draining cordons the node and evicts its jobs so the scheduler can place them elsewhere. Training resumes from its last checkpoint."
    >
      <form
        className="flex flex-col gap-vesper-5"
        onSubmit={(e) => {
          e.preventDefault();
          confirm();
        }}
      >
        {targets.length > 1 && (
          <Typography
            variant="copy-xs-mono"
            translate="no"
            className="text-vesper-text-secondary"
          >
            {targets.join(", ")}
          </Typography>
        )}
        {jobs.length > 0 ? (
          <div className="flex flex-col gap-vesper-2">
            <Typography variant="label-sm-bold">
              {plural(jobs.length, "job")} will be evicted
            </Typography>
            <JobList jobs={jobs} />
          </div>
        ) : (
          <Admonition variant="secondary" subtle size="sm">
            No jobs are running here, so draining completes immediately.
          </Admonition>
        )}
        <div className="flex flex-col gap-vesper-2">
          <Typography as="label" htmlFor={reasonId} variant="copy-sm">
            Reason (shown on the node and in its event log)
          </Typography>
          <TextInput
            id={reasonId}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            name="reason"
            autoComplete="off"
            placeholder="e.g. Replace card 3…"
          />
        </div>
        <div className="flex justify-end gap-vesper-3">
          <Button type="button" variant="tertiary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="warning">
            {targets.length === 1
              ? "Drain node"
              : `Drain ${targets.length} nodes`}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function RebootModal({
  id,
  onClose,
  onDrainInstead,
}: {
  id: string | null;
  onClose: () => void;
  onDrainInstead: (id: string) => void;
}) {
  const state = useFleet();
  const [typed, setTyped] = useState("");
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  // The dialog focuses its close button when it opens, so move focus to the confirmation field.
  useEffect(() => {
    if (!id) return undefined;
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [id]);
  const node = id ? state.nodes.find((n) => n.id === id) : undefined;
  const jobs = id
    ? jobsOnNode(state, id).filter((j) => j.status === "running")
    : [];
  const matches = typed.trim() === id;
  const [mismatch, setMismatch] = useState(false);
  const errorId = useId();

  const close = () => {
    setTyped("");
    setMismatch(false);
    onClose();
  };

  const confirm = () => {
    if (!id) return;
    if (!matches) {
      setMismatch(true);
      inputRef.current?.focus();
      return;
    }
    actions.reboot(id);
    const toast = addToast({
      variant: "loading",
      content: `Rebooting ${id} via BMC…`,
    });
    when(
      (s) => s.nodes.find((n) => n.id === id)?.rebootingUntil === null,
      (s) => {
        const after = s.nodes.find((n) => n.id === id);
        const ok = after && nodeHealth(after) !== "offline";
        toast.update(
          ok
            ? {
                variant: "success",
                timeout: 6000,
                content: `${id} is back online and passed its health check.`,
              }
            : {
                variant: "danger",
                timeout: false,
                content: `${id} did not come back after reboot. Check its event log.`,
              },
        );
      },
    );
    close();
  };

  return (
    <Modal
      open={id !== null}
      onOpenChange={(next) => !next && close()}
      width={520}
      title={`Reboot ${id ?? ""}?`}
      description="Power-cycles the node through its BMC. It drops out of the cluster until it boots and passes a health check."
    >
      <form
        className="flex flex-col gap-vesper-5"
        onSubmit={(e) => {
          e.preventDefault();
          confirm();
        }}
      >
        {jobs.length > 0 && node?.sched !== "drained" && (
          <Admonition
            variant="danger"
            subtle
            cta={{
              children: "Drain instead",
              type: "button",
              onClick: () => id && onDrainInstead(id),
            }}
          >
            {plural(jobs.length, "job")} running here will be interrupted.
            Draining first lets them move gracefully.
          </Admonition>
        )}
        <JobList jobs={jobs} />
        <div className="flex flex-col gap-vesper-2">
          <Typography as="label" htmlFor={inputId} variant="copy-sm">
            Type{" "}
            <span className="font-vesper-mono font-medium" translate="no">
              {id}
            </span>{" "}
            to confirm
          </Typography>
          <TextInput
            id={inputId}
            name="confirm-hostname"
            value={typed}
            onChange={(e) => {
              setTyped(e.target.value);
              setMismatch(false);
            }}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            variant={mismatch ? "error" : "default"}
            aria-invalid={mismatch}
            aria-describedby={errorId}
            ref={inputRef}
          />
          <FormInputMessage id={errorId} variant="error">
            {mismatch
              ? `That doesn’t match. Type ${id} exactly to reboot it.`
              : ""}
          </FormInputMessage>
        </div>
        <div className="flex justify-end gap-vesper-3">
          <Button type="button" variant="tertiary" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" variant="danger">
            Reboot node
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function CancelJobModal({
  id,
  onClose,
}: {
  id: string | null;
  onClose: () => void;
}) {
  const state = useFleet();
  const job = id ? state.jobs.find((j) => j.id === id) : undefined;
  const confirm = () => {
    if (!job) return;
    actions.cancelJob(job.id);
    addToast({
      variant: "success",
      timeout: 5000,
      content: `Cancelled ${job.name}. Its cards are free.`,
    });
    onClose();
  };
  const lost =
    job?.kind === "training" && job.status === "running"
      ? `Progress since the last checkpoint (step ${fmtInt(Math.floor(job.step / 500) * 500)}) will be lost.`
      : job?.kind === "inference"
        ? "The endpoint stops serving immediately; in-flight requests fail."
        : "The job leaves the queue.";
  return (
    <Modal
      open={id !== null && !!job}
      onOpenChange={(next) => !next && onClose()}
      title={`Cancel ${job?.name ?? "job"}?`}
      description={`Stops the job and releases its cards. ${lost}`}
    >
      <div className="flex justify-end gap-vesper-3">
        <Button type="button" variant="tertiary" onClick={onClose}>
          Keep running
        </Button>
        <Button type="button" variant="danger" onClick={confirm}>
          Cancel job
        </Button>
      </div>
    </Modal>
  );
}
