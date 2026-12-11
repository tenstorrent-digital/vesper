import { useEffect, useRef, useState, type FormEvent } from "react";

import { Button } from "@tenstorrent/vesper/button";
import { Checkbox } from "@tenstorrent/vesper/checkbox";
import { FormInputMessage } from "@tenstorrent/vesper/form-input-message";
import { IconButton } from "@tenstorrent/vesper/icon-button";
import {
  Add,
  Checkmark,
  Copy,
  Ellipses,
  Trash,
  WarningSolid,
} from "@tenstorrent/vesper/icons";
import { Menu } from "@tenstorrent/vesper/menu";
import { Modal } from "@tenstorrent/vesper/modal";
import { Select } from "@tenstorrent/vesper/select";
import { Sheet } from "@tenstorrent/vesper/sheet";
import { Skeleton } from "@tenstorrent/vesper/skeleton";
import { Snippet } from "@tenstorrent/vesper/snippet";
import { Table } from "@tenstorrent/vesper/table";
import { TextButton } from "@tenstorrent/vesper/text-button";
import { TextInput } from "@tenstorrent/vesper/text-input";
import { addToast } from "@tenstorrent/vesper/toast";
import { Toggle } from "@tenstorrent/vesper/toggle";
import { Tooltip } from "@tenstorrent/vesper/tooltip";
import { Typography } from "@tenstorrent/vesper/typography";

import { Activity } from "../components/drawings";
import { Facts, Field, PageHeader, Panel, Section } from "../components/ui";
import {
  DAY,
  MINUTE,
  makeKeySecret,
  SCOPES,
  type ApiKey,
  type KeyEnv,
  type Scope,
} from "../lib/data";
import { ago, date, fullDate, int, money0, short, until } from "../lib/format";
import { replaceParams, type Route } from "../lib/router";
import { useNow, useStore } from "../lib/store";
import { computeUsage, spendByKey } from "../lib/usage";

const EXPIRY = [
  { value: "30", label: "30 days" },
  { value: "90", label: "90 days" },
  { value: "365", label: "1 year" },
  { value: "never", label: "No expiry" },
];

const STALE_DAYS = 90;
const SOON_DAYS = 14;

function keyFlags(key: ApiKey, now: number) {
  const expiringSoon =
    key.expiresAt !== null && key.expiresAt - now < SOON_DAYS * DAY;
  const stale =
    key.lastUsedAt !== null && now - key.lastUsedAt > STALE_DAYS * DAY;
  const live = key.lastUsedAt !== null && now - key.lastUsedAt < 5 * MINUTE;
  return { expiringSoon, stale, live };
}

type Created = {
  id: string;
  name: string;
  env: KeyEnv;
  secret: string;
  scopes: Scope[];
  expiresAt: number | null;
};

const copyPrefix = (key: ApiKey) => {
  void navigator.clipboard?.writeText(key.prefix).catch(() => undefined);
  addToast({ content: `${key.prefix} copied`, timeout: 4000 });
};

export function ApiKeysPage({ route }: { route: Route }) {
  const { state, update } = useStore();
  const now = useNow();
  const demo = route.params.get("state");
  const [createOpen, setCreateOpen] = useState(route.params.has("create"));
  const [revoking, setRevoking] = useState<ApiKey | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const [showRevoked, setShowRevoked] = useState(false);

  useEffect(() => {
    // the hash is outside React: a link to `#/keys?create` opens the sheet
    // oxlint-disable-next-line react/set-state-in-effect
    if (route.params.has("create")) setCreateOpen(true);
  }, [route.params]);

  const all = demo === "empty" ? [] : state.keys;
  // most recently active first; a key that has never been used sorts by when it was made
  const active = all
    .filter((k) => k.revokedAt === null)
    .toSorted(
      (a, b) => (b.lastUsedAt ?? b.createdAt) - (a.lastUsedAt ?? a.createdAt),
    );
  const revoked = all.filter((k) => k.revokedAt !== null);
  const expiring = active.filter((k) => keyFlags(k, now).expiringSoon).length;
  const stale = active.filter((k) => keyFlags(k, now).stale).length;
  const spend = spendByKey(state, computeUsage(state, now));
  const maxActivity = Math.max(1, ...active.flatMap((k) => k.activity));

  const facts = [
    `${active.length} active ${active.length === 1 ? "key" : "keys"}`,
    expiring ? `${expiring} expiring within ${SOON_DAYS} days` : null,
    stale ? `${stale} unused for ${STALE_DAYS}+ days` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const closeCreate = (createdId?: string) => {
    setCreateOpen(false);
    if (createdId) {
      setFresh(createdId);
      window.setTimeout(() => setFresh(null), 1800);
    }
    if (route.params.has("create")) {
      const p = new URLSearchParams(route.params);
      p.delete("create");
      replaceParams("keys", p);
    }
  };

  const loading = demo === "loading";
  const empty = !loading && active.length === 0;

  return (
    <div className="flex flex-col gap-vesper-8">
      <PageHeader
        title="API keys"
        facts={loading ? "Loading keys…" : facts}
        actions={
          empty ? null : (
            <Button
              iconLeft={<Add width={16} height={16} />}
              onClick={() => setCreateOpen(true)}
            >
              Create key
            </Button>
          )
        }
      />

      {loading ? (
        <KeysSkeleton />
      ) : empty ? (
        <EmptyKeys onCreate={() => setCreateOpen(true)} />
      ) : (
        <Panel>
          {/* wide screens: a table, because people compare keys by use and expiry */}
          <Table
            aria-label="Active API keys"
            className="table-plain hidden md:table"
          >
            <KeysHead peak={maxActivity} />
            <tbody>
              {active.map((key) => (
                <KeyRow
                  key={key.id}
                  apiKey={key}
                  now={now}
                  maxActivity={maxActivity}
                  spend={spend.get(key.id)}
                  fresh={fresh === key.id}
                  onCopy={() => copyPrefix(key)}
                  onRevoke={() => setRevoking(key)}
                />
              ))}
            </tbody>
          </Table>

          {/* phones: list rows, every value labeled */}
          <ul
            className="flex flex-col px-vesper-4 md:hidden"
            aria-label="Active API keys"
          >
            {active.map((key) => (
              <KeyListItem
                key={key.id}
                apiKey={key}
                now={now}
                maxActivity={maxActivity}
                spend={spend.get(key.id)}
                fresh={fresh === key.id}
                onCopy={() => copyPrefix(key)}
                onRevoke={() => setRevoking(key)}
              />
            ))}
          </ul>
        </Panel>
      )}

      {!loading && revoked.length > 0 && (
        <Section
          title="Revoked keys"
          facts={`${revoked.length} revoked. Requests that use ${revoked.length === 1 ? "it" : "them"} fail with 401.`}
          actions={
            <TextButton
              variant="subtle"
              size="sm"
              className="hit-area"
              onClick={() => setShowRevoked((v) => !v)}
              aria-expanded={showRevoked}
            >
              {showRevoked ? "Hide" : "Show"}
            </TextButton>
          }
        >
          {showRevoked && (
            <ul className="flex flex-col">
              {revoked.map((k) => (
                <li
                  key={k.id}
                  className="flex flex-wrap items-center gap-x-vesper-4 gap-y-vesper-1 border-b border-vesper-border-tertiary py-vesper-3 last:border-0"
                >
                  <Typography
                    as="span"
                    variant="label-md"
                    className="text-vesper-text-secondary line-through"
                    translate="no"
                  >
                    {k.name}
                  </Typography>
                  <Typography
                    as="span"
                    variant="label-sm-mono"
                    className="text-vesper-text-tertiary"
                    translate="no"
                  >
                    {k.prefix}
                  </Typography>
                  <Typography
                    as="span"
                    variant="label-sm"
                    className="text-vesper-text-tertiary sm:ml-auto"
                  >
                    Revoked {date(k.revokedAt!)}
                  </Typography>
                </li>
              ))}
            </ul>
          )}
        </Section>
      )}

      <CreateKeySheet open={createOpen} now={now} onClose={closeCreate} />
      <RevokeModal
        apiKey={revoking}
        now={now}
        spend={revoking ? spend.get(revoking.id) : undefined}
        onClose={() => setRevoking(null)}
        onRevoke={(key) => {
          update((s) => ({
            ...s,
            keys: s.keys.map((k) =>
              k.id === key.id ? { ...k, revokedAt: Date.now() } : k,
            ),
          }));
          setRevoking(null);
          addToast({
            content: `${key.name} revoked`,
            variant: "success",
            timeout: 5000,
          });
        }}
      />
    </div>
  );
}

function TestMarker() {
  return (
    <Typography
      as="span"
      variant="label-xxs-mono"
      className="rounded-vesper-half border border-vesper-border-secondary px-vesper-1 py-vesper-half uppercase text-vesper-text-secondary"
    >
      Test
    </Typography>
  );
}

function ExpiresText({
  apiKey,
  now,
  labeled = false,
}: {
  apiKey: ApiKey;
  now: number;
  labeled?: boolean;
}) {
  if (apiKey.expiresAt === null) {
    return (
      <Typography
        as="span"
        variant="label-sm"
        className="whitespace-nowrap text-vesper-text-tertiary"
      >
        {labeled ? "No expiry" : "Never"}
      </Typography>
    );
  }
  if (keyFlags(apiKey, now).expiringSoon) {
    const text = `Expires ${until(apiKey.expiresAt, now)}`;
    return (
      <Tooltip
        content={fullDate(apiKey.expiresAt)}
        wrapWithButton
        aria-label={`${text}, ${fullDate(apiKey.expiresAt)}`}
        className="hit-area"
      >
        <Typography
          as="span"
          variant="label-sm"
          className="inline-flex items-center gap-vesper-1 whitespace-nowrap text-vesper-text-warning"
        >
          <WarningSolid width={14} height={14} aria-hidden="true" />
          {labeled ? text : text.replace(/^Expires in/, "In")}
        </Typography>
      </Tooltip>
    );
  }
  return (
    <Typography
      as="span"
      variant="label-sm"
      className="whitespace-nowrap text-vesper-text-secondary"
    >
      {labeled ? `Expires ${date(apiKey.expiresAt)}` : date(apiKey.expiresAt)}
    </Typography>
  );
}

function LastUsedText({
  apiKey,
  now,
  labeled = false,
}: {
  apiKey: ApiKey;
  now: number;
  labeled?: boolean;
}) {
  const { stale, live } = keyFlags(apiKey, now);
  if (stale) {
    const days = Math.floor((now - apiKey.lastUsedAt!) / DAY);
    return (
      <Tooltip
        content="Unused keys are worth revoking"
        wrapWithButton
        aria-label={`Unused for ${days} days`}
        className="hit-area"
      >
        <Typography
          as="span"
          variant="label-sm"
          className="inline-flex items-center gap-vesper-1 whitespace-nowrap text-vesper-text-warning"
        >
          <WarningSolid width={14} height={14} aria-hidden="true" />
          {labeled ? "Used " : ""}
          {days}&nbsp;days ago
        </Typography>
      </Tooltip>
    );
  }
  if (apiKey.lastUsedAt === null) {
    return (
      <Typography
        as="span"
        variant="label-sm"
        className="whitespace-nowrap text-vesper-text-tertiary"
      >
        Never used
      </Typography>
    );
  }
  const text = `${labeled ? "Used " : ""}${ago(apiKey.lastUsedAt, now).replace(/^(\D)/, (c) => (labeled ? c.toLowerCase() : c))}`;
  if (live) {
    return (
      <Typography
        as="span"
        variant="label-sm"
        className="inline-flex items-center gap-vesper-2 whitespace-nowrap"
      >
        <span
          className="live-dot relative inline-block size-vesper-2 rounded-full bg-vesper-icon-success"
          style={{
            ["--live-color" as string]: "var(--vesper-color-icon-success)",
          }}
          aria-hidden="true"
        />
        {text}
      </Typography>
    );
  }
  return (
    <Typography as="span" variant="label-sm" className="whitespace-nowrap">
      {text}
    </Typography>
  );
}

function scopeText(scopes: Scope[]) {
  return scopes
    .map((s) => SCOPES.find((x) => x.value === s)?.label ?? s)
    .join(", ");
}

function KeyMenu({
  apiKey,
  onCopy,
  onRevoke,
}: {
  apiKey: ApiKey;
  onCopy: () => void;
  onRevoke: () => void;
}) {
  return (
    <Menu
      as={IconButton}
      variant="ghost"
      size="sm"
      icon={<Ellipses width={16} height={16} />}
      aria-label={`Actions for ${apiKey.name}`}
      align="end"
      items={[
        {
          text: "Copy prefix",
          icon: <Copy width={16} height={16} />,
          onSelect: onCopy,
        },
        {
          text: "Revoke key…",
          icon: <Trash width={16} height={16} />,
          style: "danger",
          onSelect: onRevoke,
        },
      ]}
    />
  );
}

function KeyRow({
  apiKey,
  now,
  maxActivity,
  spend,
  fresh,
  onCopy,
  onRevoke,
}: {
  apiKey: ApiKey;
  now: number;
  maxActivity: number;
  spend: number | undefined;
  fresh: boolean;
  onCopy: () => void;
  onRevoke: () => void;
}) {
  const total = apiKey.activity.reduce((a, b) => a + b, 0);
  return (
    <tr className={`row-hover ${fresh ? "row-settle" : ""}`}>
      {/* a table cell isn't a control, and its text sits deeper than the rule looks */}
      {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label */}
      <th scope="row" className="text-left font-normal">
        <div className="flex flex-col gap-vesper-2">
          <span className="flex items-center gap-vesper-2">
            <Typography
              as="span"
              variant="label-md-bold"
              className="whitespace-nowrap"
              translate="no"
            >
              {apiKey.name}
            </Typography>
            {apiKey.env === "test" && <TestMarker />}
          </span>
          <Typography
            as="span"
            variant="label-xs-mono"
            className="whitespace-nowrap text-vesper-text-tertiary"
            translate="no"
          >
            {apiKey.prefix}
          </Typography>
        </div>
      </th>
      <td className="hidden lg:table-cell">
        <Typography
          as="span"
          variant="label-sm"
          className="block max-w-[13rem] truncate text-vesper-text-secondary"
          title={scopeText(apiKey.scopes)}
        >
          {scopeText(apiKey.scopes)}
        </Typography>
      </td>
      <td>
        <div className="flex items-center gap-vesper-3">
          <Activity
            values={apiKey.activity}
            max={maxActivity}
            now={now}
            label={`${int(total)} requests in the last 14 days`}
          />
          <LastUsedText apiKey={apiKey} now={now} />
        </div>
      </td>
      <td className="text-right">
        <Typography
          as="span"
          variant="label-sm"
          className={`whitespace-nowrap tabular-nums ${spend ? "text-vesper-text-primary" : "text-vesper-text-tertiary"}`}
        >
          {apiKey.env === "test" ? "Free" : spend ? money0(spend) : "—"}
        </Typography>
      </td>
      {/* a table cell isn't a control, and its text sits deeper than the rule looks */}
      {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label */}
      <td className="hidden xl:table-cell">
        <div className="flex flex-col gap-vesper-2">
          <Typography
            as="span"
            variant="label-sm"
            className="whitespace-nowrap"
          >
            {date(apiKey.createdAt)}
          </Typography>
          <Typography
            as="span"
            variant="label-xs"
            className="whitespace-nowrap text-vesper-text-tertiary"
          >
            {apiKey.createdBy}
          </Typography>
        </div>
      </td>
      <td>
        <ExpiresText apiKey={apiKey} now={now} />
      </td>
      <td className="w-vesper-10 text-right">
        <KeyMenu apiKey={apiKey} onCopy={onCopy} onRevoke={onRevoke} />
      </td>
    </tr>
  );
}

function KeyListItem({
  apiKey,
  now,
  maxActivity,
  spend,
  fresh,
  onCopy,
  onRevoke,
}: {
  apiKey: ApiKey;
  now: number;
  maxActivity: number;
  spend: number | undefined;
  fresh: boolean;
  onCopy: () => void;
  onRevoke: () => void;
}) {
  return (
    <li
      className={`flex items-start gap-vesper-3 border-b border-vesper-border-tertiary py-vesper-4 last:border-0 ${fresh ? "row-settle-li" : ""}`}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-vesper-2">
        <span className="flex items-center gap-vesper-2">
          <Typography
            as="span"
            variant="label-md-bold"
            className="truncate"
            translate="no"
          >
            {apiKey.name}
          </Typography>
          {apiKey.env === "test" && <TestMarker />}
        </span>
        <Typography
          as="span"
          variant="label-xs-mono"
          className="text-vesper-text-tertiary"
          translate="no"
        >
          {apiKey.prefix}
        </Typography>
        <span className="mt-vesper-1 flex items-center gap-vesper-3">
          <Activity
            values={apiKey.activity}
            max={maxActivity}
            now={now}
            label="Requests in the last 14 days"
          />
          <LastUsedText apiKey={apiKey} now={now} labeled />
        </span>
        <span className="flex flex-wrap items-center gap-x-vesper-2 gap-y-vesper-1">
          {apiKey.env === "live" && spend ? (
            <>
              <Typography
                as="span"
                variant="label-sm"
                className="whitespace-nowrap tabular-nums"
              >
                {money0(spend)} this cycle
              </Typography>
              <Typography
                as="span"
                variant="label-sm"
                className="text-vesper-text-tertiary"
                aria-hidden="true"
              >
                ·
              </Typography>
            </>
          ) : null}
          <ExpiresText apiKey={apiKey} now={now} labeled />
        </span>
      </div>
      <KeyMenu apiKey={apiKey} onCopy={onCopy} onRevoke={onRevoke} />
    </li>
  );
}

const th = (text: string, className = "") => (
  <th scope="col" className={className}>
    <Typography
      as="span"
      variant="label-sm"
      className="text-vesper-text-secondary"
    >
      {text}
    </Typography>
  </th>
);

function KeysHead({ peak }: { peak?: number }) {
  return (
    <thead>
      <tr>
        {th("Name")}
        {th("Scopes", "hidden lg:table-cell")}
        <th scope="col">
          <Typography
            as="span"
            variant="label-sm"
            className="whitespace-nowrap text-vesper-text-secondary"
          >
            Requests, 14 days
          </Typography>
          {peak ? (
            <Typography
              as="span"
              variant="label-xs"
              className="ml-vesper-2 whitespace-nowrap tabular-nums text-vesper-text-tertiary"
            >
              peak {short(peak)}/day
            </Typography>
          ) : null}
        </th>
        {th("This cycle", "text-right")}
        {th("Created", "hidden xl:table-cell")}
        {th("Expires")}
        <th scope="col">
          <span className="sr-only">Actions</span>
        </th>
      </tr>
    </thead>
  );
}

/** the same table, with placeholders in every cell, so nothing moves when keys arrive */
function KeysSkeleton() {
  return (
    <Panel>
      <Table
        aria-label="Loading keys"
        aria-busy="true"
        className="table-plain hidden md:table"
      >
        <KeysHead />
        <tbody>
          {Array.from({ length: 5 }, (_, i) => (
            <tr key={i}>
              <td>
                <div className="flex flex-col gap-vesper-2">
                  <Skeleton height={14} width={120} />
                  <Skeleton height={10} width={84} />
                </div>
              </td>
              <td className="hidden lg:table-cell">
                <Skeleton height={12} width={140} />
              </td>
              <td>
                <div className="flex items-center gap-vesper-3">
                  <Skeleton height={18} width={82} />
                  <Skeleton height={12} width={72} />
                </div>
              </td>
              <td className="text-right">
                <Skeleton height={12} width={44} className="ml-auto" />
              </td>
              <td className="hidden xl:table-cell">
                <div className="flex flex-col gap-vesper-2">
                  <Skeleton height={12} width={56} />
                  <Skeleton height={10} width={80} />
                </div>
              </td>
              <td>
                <Skeleton height={12} width={72} />
              </td>
              <td className="w-vesper-10">
                <Skeleton height={20} width={20} />
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
      <ul
        className="flex flex-col px-vesper-4 md:hidden"
        aria-busy="true"
        aria-label="Loading keys"
      >
        {Array.from({ length: 4 }, (_, i) => (
          <li
            key={i}
            className="flex flex-col gap-vesper-2 border-b border-vesper-border-tertiary py-vesper-4 last:border-0"
          >
            <Skeleton height={14} width={140} />
            <Skeleton height={10} width={90} />
            <Skeleton height={18} width={180} />
            <Skeleton height={12} width={160} />
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function EmptyKeys({ onCreate }: { onCreate: () => void }) {
  return (
    <Panel className="grid gap-vesper-8 p-vesper-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:p-vesper-8">
      <div className="flex flex-col items-start gap-vesper-4">
        <Typography as="h2" variant="heading-sm">
          Create your first key
        </Typography>
        <Typography
          variant="copy-sm"
          className="max-w-[36ch] text-vesper-text-secondary"
        >
          Keys authenticate requests to the inference API. Make one per service,
          so you can revoke it without touching the others.
        </Typography>
        <Button iconLeft={<Add width={16} height={16} />} onClick={onCreate}>
          Create key
        </Button>
      </div>
      <div className="flex min-w-0 flex-col gap-vesper-3">
        <Typography variant="label-sm" className="text-vesper-text-tertiary">
          Then call any model with it
        </Typography>
        <Snippet className="w-full">{`curl https://api.tenstorrent.cloud/v1/chat/completions \\
  -H "Authorization: Bearer $TT_API_KEY" \\
  -d '{"model": "llama-3.3-70b", "messages": [...]}'`}</Snippet>
      </div>
    </Panel>
  );
}

/* create */

function CreateKeySheet({
  open,
  now,
  onClose,
}: {
  open: boolean;
  now: number;
  onClose: (createdId?: string) => void;
}) {
  const { state, update } = useStore();
  const [name, setName] = useState("");
  const [env, setEnv] = useState<KeyEnv>("live");
  const [scopes, setScopes] = useState<Scope[]>(["inference"]);
  const [expiry, setExpiry] = useState("90");
  const [touched, setTouched] = useState(false);
  const [created, setCreated] = useState<Created | null>(null);
  const [copied, setCopied] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const copyRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return undefined;
    // start a fresh form each time the sheet opens
    // oxlint-disable-next-line react/set-state-in-effect
    setName("");
    setEnv("live");
    setScopes(["inference"]);
    setExpiry("90");
    setTouched(false);
    setCreated(null);
    setCopied(false);
    const id = window.setTimeout(() => nameRef.current?.focus(), 60);
    return () => window.clearTimeout(id);
  }, [open]);

  useEffect(() => {
    if (!created) return undefined;
    const id = window.setTimeout(() => copyRef.current?.focus(), 60);
    return () => window.clearTimeout(id);
  }, [created]);

  const trimmed = name.trim();
  const nameError = !trimmed
    ? "Give the key a name."
    : !/^[a-z0-9][a-z0-9-_.]*$/i.test(trimmed)
      ? "Use letters, numbers, dashes, dots or underscores."
      : state.keys.some((k) => k.revokedAt === null && k.name === trimmed)
        ? `A key called ${trimmed} already exists.`
        : null;
  const scopeError = scopes.length === 0 ? "Pick at least one scope." : null;

  const expiresAt = expiry === "never" ? null : now + Number(expiry) * DAY;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (nameError || scopeError) {
      if (nameError) nameRef.current?.focus();
      return;
    }
    const secret = makeKeySecret(env);
    const id = `key_${Date.now().toString(36)}`;
    const key: ApiKey = {
      id,
      name: trimmed,
      env,
      prefix: secret.slice(0, 12),
      scopes,
      createdAt: Date.now(),
      createdBy: state.profile.name,
      lastUsedAt: null,
      expiresAt,
      activity: Array(14).fill(0),
      revokedAt: null,
    };
    update((s) => ({ ...s, keys: [key, ...s.keys] }));
    setCreated({ id, name: trimmed, env, secret, scopes, expiresAt });
  };

  const copy = async () => {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(created.secret);
    } catch {
      // clipboard blocked: the key is still selectable on screen
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const close = () => onClose(created?.id);

  return (
    <Sheet
      open={open}
      onOpenChange={(o) => !o && close()}
      title={created ? "Copy your new key" : "Create API key"}
      description={
        created
          ? "Created just now"
          : "Name it after the service that will use it."
      }
    >
      {created ? (
        <div className="flex min-h-full flex-col gap-vesper-6">
          {/* the key previewed in the form, now real */}
          <div className="flex flex-col gap-vesper-3">
            <span className="flex items-center gap-vesper-2">
              <Typography as="span" variant="label-md-bold" translate="no">
                {created.name}
              </Typography>
              {created.env === "test" && <TestMarker />}
            </span>
            <div className="relative overflow-hidden rounded-vesper-1 border border-vesper-border-tertiary bg-vesper-background-secondary px-vesper-4 py-vesper-3">
              <Typography
                as="code"
                variant="label-md-mono"
                className="secret-text block break-all leading-vesper-normal"
                translate="no"
                aria-label="Your new API key"
              >
                {created.secret}
              </Typography>
              <span
                aria-hidden="true"
                className="secret-mask pointer-events-none absolute inset-0 border-l-2 border-vesper-border-focus bg-vesper-background-tertiary"
              />
            </div>
            <Typography
              variant="copy-sm"
              className="inline-flex items-start gap-vesper-2 text-vesper-text-warning"
            >
              <WarningSolid
                width={14}
                height={14}
                className="mt-[3px] shrink-0"
                aria-hidden="true"
              />
              This is the only time the full key is shown. Store it somewhere
              safe.
            </Typography>
          </div>

          <div className="flex min-w-0 flex-col gap-vesper-2">
            <Typography
              variant="label-sm"
              className="text-vesper-text-secondary"
            >
              Make your first request
            </Typography>
            <Snippet className="w-full">{`export TT_API_KEY="${created.secret}"
curl https://api.tenstorrent.cloud/v1/models \\
  -H "Authorization: Bearer $TT_API_KEY"`}</Snippet>
          </div>

          <div className="border-t border-vesper-border-tertiary pt-vesper-6">
            <Facts
              items={[
                [
                  "Environment",
                  created.env === "live"
                    ? "Live, billed to Acme Robotics"
                    : "Test, free and rate-limited",
                ],
                ["Scopes", scopeText(created.scopes)],
                [
                  "Expires",
                  created.expiresAt ? fullDate(created.expiresAt) : "Never",
                ],
                ["Created by", state.profile.name],
              ]}
            />
          </div>

          <div className="sticky bottom-0 mt-auto -mb-vesper-6 flex justify-end gap-vesper-2 border-t border-vesper-border-tertiary bg-vesper-background-primary py-vesper-4">
            <Button variant="tertiary" onClick={close}>
              Done
            </Button>
            <Button
              ref={copyRef}
              onClick={copy}
              className="min-w-[9.5rem]"
              iconLeft={
                copied ? (
                  <Checkmark
                    key="check"
                    width={16}
                    height={16}
                    className="icon-swap"
                  />
                ) : (
                  <Copy
                    key="copy"
                    width={16}
                    height={16}
                    className="icon-swap"
                  />
                )
              }
            >
              {copied ? "Copied" : "Copy key"}
            </Button>
          </div>
        </div>
      ) : (
        <form
          className="flex min-h-full flex-col gap-vesper-6"
          onSubmit={submit}
          noValidate
        >
          <Field id="key-name" label="Name">
            <TextInput
              id="key-name"
              ref={nameRef}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. prod-inference"
              autoComplete="off"
              spellCheck={false}
              variant={touched && nameError ? "error" : "default"}
              aria-invalid={touched && !!nameError}
              aria-describedby={
                touched && nameError ? "key-name-error" : undefined
              }
            />
            {touched && nameError && (
              <FormInputMessage id="key-name-error" variant="error" size="lg">
                {nameError}
              </FormInputMessage>
            )}
          </Field>

          <div className="flex flex-col gap-vesper-2">
            <Typography as="span" id="key-env-label" variant="label-sm">
              Environment
            </Typography>
            <Toggle
              aria-labelledby="key-env-label"
              aria-describedby="key-env-help"
              className="self-start"
              options={[
                { value: "live", text: "Live" },
                { value: "test", text: "Test" },
              ]}
              value={env}
              onValueChange={(v) => (v === "live" || v === "test") && setEnv(v)}
            />
            <Typography
              id="key-env-help"
              variant="copy-xs"
              className="text-vesper-text-secondary"
            >
              {env === "live"
                ? "Bills usage to Acme Robotics."
                : "Free, and limited to 10 requests a minute."}
            </Typography>
          </div>

          {/* what you're making: the key's shape before it exists */}
          <div
            className="flex flex-col gap-vesper-2 rounded-vesper-1 border border-dashed border-vesper-border-secondary px-vesper-4 py-vesper-3"
            aria-hidden="true"
          >
            <span className="flex items-center gap-vesper-2">
              <Typography
                as="span"
                variant="label-md-bold"
                className={trimmed ? "" : "text-vesper-text-tertiary"}
                translate="no"
              >
                {trimmed || "your-key"}
              </Typography>
              {env === "test" && <TestMarker />}
            </span>
            <Typography
              as="span"
              variant="label-md-mono"
              className="text-vesper-text-tertiary"
              translate="no"
            >
              tt_{env}_••••••••••••••••••••••••
            </Typography>
          </div>

          <fieldset
            className="m-0 flex flex-col gap-vesper-3 border-0 p-0"
            aria-describedby={
              touched && scopeError ? "key-scopes-error" : undefined
            }
          >
            <Typography as="legend" variant="label-sm" className="mb-vesper-3">
              Scopes
            </Typography>
            {SCOPES.map((s) => (
              <div key={s.value} className="flex flex-col gap-vesper-1">
                <Checkbox
                  size="sm"
                  text={s.label}
                  checked={scopes.includes(s.value)}
                  onChange={(e) =>
                    setScopes((prev) =>
                      e.target.checked
                        ? [...prev, s.value]
                        : prev.filter((x) => x !== s.value),
                    )
                  }
                  aria-describedby={`scope-${s.value}-help`}
                />
                <Typography
                  id={`scope-${s.value}-help`}
                  variant="copy-xs"
                  className="pl-vesper-6 text-vesper-text-tertiary"
                >
                  {s.description}
                </Typography>
              </div>
            ))}
            {touched && scopeError && (
              <FormInputMessage id="key-scopes-error" variant="error" size="lg">
                {scopeError}
              </FormInputMessage>
            )}
          </fieldset>

          <Field
            id="key-expiry"
            label="Expiry"
            help={
              expiresAt
                ? `Stops working on ${fullDate(expiresAt)}.`
                : "Stays valid until someone revokes it."
            }
          >
            <Select
              id="key-expiry"
              className="max-w-[14rem]"
              options={EXPIRY}
              value={expiry}
              onValueChange={(v) => v && setExpiry(v)}
              aria-describedby="key-expiry-help"
            />
          </Field>

          <div className="sticky bottom-0 mt-auto -mb-vesper-6 flex justify-end gap-vesper-2 border-t border-vesper-border-tertiary bg-vesper-background-primary py-vesper-4">
            <Button type="button" variant="tertiary" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" className="min-w-[9.5rem]">
              Create key
            </Button>
          </div>
        </form>
      )}
    </Sheet>
  );
}

/* revoke */

function RevokeModal({
  apiKey,
  now,
  spend,
  onClose,
  onRevoke,
}: {
  apiKey: ApiKey | null;
  now: number;
  spend: number | undefined;
  onClose: () => void;
  onRevoke: (key: ApiKey) => void;
}) {
  const [typed, setTyped] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const recentlyUsed =
    apiKey?.lastUsedAt != null && now - apiKey.lastUsedAt < DAY;

  useEffect(() => {
    if (!apiKey) return undefined;
    // clear the confirmation each time a key is picked
    // oxlint-disable-next-line react/set-state-in-effect
    setTyped("");
    const id = window.setTimeout(
      () => (recentlyUsed ? inputRef.current : cancelRef.current)?.focus(),
      60,
    );
    return () => window.clearTimeout(id);
  }, [apiKey, recentlyUsed]);

  const last = apiKey ? ago(apiKey.lastUsedAt, now).toLowerCase() : "";
  const ok = !recentlyUsed || typed === apiKey?.name;

  return (
    <Modal
      open={apiKey !== null}
      onOpenChange={(o) => !o && onClose()}
      title={apiKey ? `Revoke ${apiKey.name}?` : "Revoke key?"}
      description="Requests that use this key start failing with 401 at once. You can't undo this."
    >
      {apiKey && (
        <form
          className="flex flex-col gap-vesper-6"
          onSubmit={(e) => {
            e.preventDefault();
            if (ok) onRevoke(apiKey);
          }}
        >
          {recentlyUsed ? (
            <div className="flex flex-col gap-vesper-2">
              <Typography
                variant="label-md"
                className="inline-flex flex-wrap items-center gap-x-vesper-2 gap-y-vesper-1 text-vesper-text-warning"
              >
                <WarningSolid width={14} height={14} aria-hidden="true" />
                <span>Used {last}</span>
                {spend ? (
                  <span className="tabular-nums">
                    · {money0(spend)} this cycle
                  </span>
                ) : null}
              </Typography>
              <Typography
                variant="copy-sm"
                className="mb-vesper-2 text-vesper-text-secondary"
              >
                Anything still using it breaks the moment you revoke it.
              </Typography>
              <Typography
                as="label"
                htmlFor="revoke-confirm"
                variant="label-sm"
              >
                Type{" "}
                <span className="font-vesper-mono" translate="no">
                  {apiKey.name}
                </span>{" "}
                to confirm
              </Typography>
              <TextInput
                id="revoke-confirm"
                ref={inputRef}
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                autoComplete="off"
                spellCheck={false}
              />
            </div>
          ) : (
            <Typography
              variant="copy-sm"
              className="text-vesper-text-secondary"
            >
              {apiKey.lastUsedAt === null
                ? "It has never been used."
                : `It was last used ${last}.`}
            </Typography>
          )}
          <div className="flex justify-end gap-vesper-2">
            <Button
              ref={cancelRef}
              type="button"
              variant="tertiary"
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button type="submit" variant="danger" disabled={!ok}>
              Revoke key
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
