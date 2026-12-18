import { useEffect, useRef, useState, type FormEvent } from "react";

import { Button } from "@tenstorrent/vesper/button";
import { Choicebox } from "@tenstorrent/vesper/choicebox";
import { FormInputMessage } from "@tenstorrent/vesper/form-input-message";
import { IconButton } from "@tenstorrent/vesper/icon-button";
import { Add, Ellipses, WarningSolid } from "@tenstorrent/vesper/icons";
import { Menu } from "@tenstorrent/vesper/menu";
import { Modal } from "@tenstorrent/vesper/modal";
import { Table } from "@tenstorrent/vesper/table";
import { TextInput } from "@tenstorrent/vesper/text-input";
import { addToast } from "@tenstorrent/vesper/toast";
import { Tooltip } from "@tenstorrent/vesper/tooltip";
import { Typography } from "@tenstorrent/vesper/typography";

import { Field, Initials, PageHeader, Panel } from "../components/ui";
import { DAY, ROLES, type Invite, type Member, type Role } from "../lib/data";
import { ago, date, money0, until } from "../lib/format";
import { replaceParams, type Route } from "../lib/router";
import { useNow, useStore } from "../lib/store";
import { computeUsage, spendByKey } from "../lib/usage";

const ORG_DOMAIN = "acmerobotics.ai";
const INACTIVE_DAYS = 30;
const roleLabel = (r: Role) => ROLES.find((x) => x.value === r)!.label;
const isRole = (value: string): value is Role =>
  ROLES.some((r) => r.value === value);
const ASSIGNABLE = ROLES.filter((r) => r.value !== "owner");
const isExternal = (email: string) => !email.endsWith(`@${ORG_DOMAIN}`);

function External({ email }: { email: string }) {
  if (!isExternal(email)) return null;
  return (
    <Typography
      as="span"
      variant="label-xxs-mono"
      className="shrink-0 rounded-vesper-half border border-vesper-border-secondary px-vesper-1 py-vesper-half uppercase text-vesper-text-secondary"
      title={`Not an @${ORG_DOMAIN} address`}
    >
      External
    </Typography>
  );
}

function LastActive({
  member,
  isMe,
  now,
}: {
  member: Member;
  isMe: boolean;
  now: number;
}) {
  if (isMe) {
    return (
      <Typography
        as="span"
        variant="label-sm"
        className="whitespace-nowrap text-vesper-text-secondary"
      >
        Now
      </Typography>
    );
  }
  const days = Math.floor((now - member.lastActiveAt) / DAY);
  if (days >= INACTIVE_DAYS) {
    return (
      <Tooltip
        content="Unused access is worth removing"
        wrapWithButton
        aria-label={`Inactive for ${days} days`}
        className="hit-area"
      >
        <Typography
          as="span"
          variant="label-sm"
          className="inline-flex items-center gap-vesper-1 whitespace-nowrap text-vesper-text-warning"
        >
          <WarningSolid width={14} height={14} aria-hidden="true" />
          {days}&nbsp;days ago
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
      {ago(member.lastActiveAt, now)}
    </Typography>
  );
}

/** a pending invite's avatar: the first letter in a dashed ring */
function InviteMark({ email }: { email: string }) {
  return (
    <span
      aria-hidden="true"
      className="inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-dashed border-vesper-border-strong"
    >
      <Typography
        as="span"
        variant="label-xs-bold"
        className="text-vesper-text-secondary"
      >
        {email[0].toUpperCase()}
      </Typography>
    </span>
  );
}

export function TeamPage({ route }: { route: Route }) {
  const { state, update } = useStore();
  const now = useNow();
  const demo = route.params.get("state");
  const [inviteRole, setInviteRole] = useState<Role | null>(
    route.params.has("invite") ? "developer" : null,
  );
  const [removing, setRemoving] = useState<Member | null>(null);

  const members =
    demo === "empty"
      ? state.members.filter((m) => m.role === "owner")
      : state.members;
  const invites = demo === "empty" ? [] : state.invites;
  const me = state.members.find((m) => m.email === state.profile.email);
  const alone = members.length <= 1 && invites.length === 0;

  // each member's footprint: keys they made and what those keys spent this cycle
  const spend = spendByKey(state, computeUsage(state, now));
  const footprint = (m: Member) => {
    const keys = state.keys.filter(
      (k) => k.revokedAt === null && k.createdBy === m.name,
    );
    const dollars = keys.reduce((sum, k) => sum + (spend.get(k.id) ?? 0), 0);
    return { count: keys.length, dollars };
  };

  const changeRole = (member: Member, role: Role) => {
    if (role === member.role) return;
    const previous = member.role;
    update((s) => ({
      ...s,
      members: s.members.map((m) => (m.id === member.id ? { ...m, role } : m)),
    }));
    addToast({
      content: `${member.name} is now ${role === "admin" ? "an" : "a"} ${roleLabel(role)}`,
      timeout: 6000,
      action: {
        content: "Undo",
        altText: "Undo role change",
        handler: () =>
          update((s) => ({
            ...s,
            members: s.members.map((m) =>
              m.id === member.id ? { ...m, role: previous } : m,
            ),
          })),
      },
    });
  };

  const revokeInvite = (invite: Invite) => {
    update((s) => ({
      ...s,
      invites: s.invites.filter((i) => i.id !== invite.id),
    }));
    addToast({
      content: `Invite to ${invite.email} revoked`,
      timeout: 6000,
      action: {
        content: "Undo",
        altText: "Undo revoke",
        handler: () =>
          update((s) => ({
            ...s,
            invites: [...s.invites, invite].toSorted(
              (a, b) => b.sentAt - a.sentAt,
            ),
          })),
      },
    });
  };

  const resendInvite = (invite: Invite) => {
    update((s) => ({
      ...s,
      invites: s.invites.map((i) =>
        i.id === invite.id
          ? { ...i, sentAt: Date.now(), expiresAt: Date.now() + 7 * DAY }
          : i,
      ),
    }));
    addToast({
      content: `Invite resent to ${invite.email}`,
      variant: "success",
      timeout: 5000,
    });
  };

  const inactive = members.filter(
    (m) => m.id !== me?.id && now - m.lastActiveAt >= INACTIVE_DAYS * DAY,
  ).length;
  const facts = [
    `${members.length} ${members.length === 1 ? "member" : "members"}`,
    invites.length
      ? `${invites.length} pending ${invites.length === 1 ? "invite" : "invites"}`
      : null,
    inactive ? `${inactive} inactive for ${INACTIVE_DAYS}+ days` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const memberMenu = (m: Member) =>
    m.id === me?.id || m.role === "owner" ? (
      <span className="inline-block size-8" aria-hidden="true" />
    ) : (
      <Menu
        as={IconButton}
        variant="ghost"
        size="sm"
        align="end"
        width={240}
        icon={<Ellipses width={16} height={16} />}
        aria-label={`Actions for ${m.name}`}
        items={[
          ...ASSIGNABLE.map((r) => ({
            text: r.label,
            description: r.description,
            style:
              m.role === r.value ? ("selected" as const) : ("default" as const),
            onSelect: () => changeRole(m, r.value),
          })),
          {
            text: "Remove from team…",
            style: "danger" as const,
            onSelect: () => setRemoving(m),
          },
        ]}
      />
    );

  const inviteMenu = (inv: Invite) => (
    <Menu
      as={IconButton}
      variant="ghost"
      size="sm"
      align="end"
      icon={<Ellipses width={16} height={16} />}
      aria-label={`Actions for invite to ${inv.email}`}
      items={[
        { text: "Resend invite", onSelect: () => resendInvite(inv) },
        {
          text: "Revoke invite",
          style: "danger",
          onSelect: () => revokeInvite(inv),
        },
      ]}
    />
  );

  const keysText = (m: Member) => {
    const f = footprint(m);
    if (!f.count) return <span className="text-vesper-text-tertiary">—</span>;
    return (
      <>
        {f.count} {f.count === 1 ? "key" : "keys"}
        <span className="text-vesper-text-tertiary">
          {" "}
          · {money0(f.dollars)}
        </span>
      </>
    );
  };

  const expiresText = (inv: Invite) => {
    const soon = inv.expiresAt - now < DAY * 1.5;
    return (
      <Typography
        as="span"
        variant="label-sm"
        className={`inline-flex items-center gap-vesper-1 whitespace-nowrap ${soon ? "text-vesper-text-warning" : "text-vesper-text-tertiary"}`}
      >
        {soon && <WarningSolid width={14} height={14} aria-hidden="true" />}
        Expires {until(inv.expiresAt, now)}
      </Typography>
    );
  };

  return (
    <div className="flex flex-col gap-vesper-8">
      <PageHeader
        title="Team"
        facts={facts}
        actions={
          alone ? null : (
            <Button
              iconLeft={<Add width={16} height={16} />}
              onClick={() => setInviteRole("developer")}
            >
              Invite member
            </Button>
          )
        }
      />

      {/* members and pending invites: one list, because "who has access" is one question */}
      <Panel>
        <Table
          aria-label="Members and pending invites"
          className="table-plain hidden md:table"
        >
          <thead>
            <tr>
              {[
                "Member",
                "Role",
                "Keys, this cycle",
                "Last active",
                "Joined",
              ].map((h, i) => (
                <th
                  key={h}
                  scope="col"
                  className={
                    i === 2
                      ? "hidden lg:table-cell"
                      : i === 4
                        ? "hidden xl:table-cell"
                        : ""
                  }
                >
                  <Typography
                    as="span"
                    variant="label-sm"
                    className="text-vesper-text-secondary"
                  >
                    {h}
                  </Typography>
                </th>
              ))}
              <th scope="col">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.id} className="row-hover">
                <th scope="row" className="text-left font-normal">
                  <span className="flex items-center gap-vesper-3">
                    <Initials name={m.name} />
                    <span className="flex min-w-0 flex-col gap-vesper-2">
                      <span className="flex items-center gap-vesper-2">
                        <Typography
                          as="span"
                          variant="label-md-bold"
                          className="whitespace-nowrap"
                        >
                          {m.name}
                        </Typography>
                        {m.id === me?.id && (
                          <Typography
                            as="span"
                            variant="label-sm"
                            className="text-vesper-text-tertiary"
                          >
                            You
                          </Typography>
                        )}
                        <External email={m.email} />
                      </span>
                      <Typography
                        as="span"
                        variant="label-xs"
                        className="whitespace-nowrap text-vesper-text-tertiary"
                      >
                        {m.email}
                      </Typography>
                    </span>
                  </span>
                </th>
                <td>
                  <Typography
                    as="span"
                    variant="label-sm"
                    className="whitespace-nowrap"
                  >
                    {roleLabel(m.role)}
                  </Typography>
                </td>
                <td className="hidden lg:table-cell">
                  <Typography
                    as="span"
                    variant="label-sm"
                    className="whitespace-nowrap tabular-nums"
                  >
                    {keysText(m)}
                  </Typography>
                </td>
                <td>
                  <LastActive member={m} isMe={m.id === me?.id} now={now} />
                </td>
                <td className="hidden xl:table-cell">
                  <Typography
                    as="span"
                    variant="label-sm"
                    className="whitespace-nowrap text-vesper-text-secondary"
                  >
                    {date(m.joinedAt)}
                  </Typography>
                </td>
                <td className="w-vesper-10 text-right">{memberMenu(m)}</td>
              </tr>
            ))}
            {invites.map((inv) => (
              <tr key={inv.id} className="row-hover">
                <th scope="row" className="text-left font-normal">
                  <span className="flex items-center gap-vesper-3">
                    <InviteMark email={inv.email} />
                    <span className="flex min-w-0 flex-col gap-vesper-2">
                      <span className="flex items-center gap-vesper-2">
                        <Typography
                          as="span"
                          variant="label-md"
                          className="whitespace-nowrap"
                        >
                          {inv.email}
                        </Typography>
                        <External email={inv.email} />
                      </span>
                      <Typography
                        as="span"
                        variant="label-xs"
                        className="whitespace-nowrap text-vesper-text-tertiary"
                      >
                        Invited {ago(inv.sentAt, now).toLowerCase()}
                      </Typography>
                    </span>
                  </span>
                </th>
                <td>
                  <Typography
                    as="span"
                    variant="label-sm"
                    className="whitespace-nowrap text-vesper-text-secondary"
                  >
                    {roleLabel(inv.role)}
                  </Typography>
                </td>
                {/* an invite has no keys yet, and a table cell isn't a control */}
                {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label */}
                <td className="hidden lg:table-cell" />
                <td>{expiresText(inv)}</td>
                <td className="hidden xl:table-cell">
                  <Typography
                    as="span"
                    variant="label-sm"
                    className="text-vesper-text-tertiary"
                  >
                    Pending
                  </Typography>
                </td>
                <td className="w-vesper-10 text-right">{inviteMenu(inv)}</td>
              </tr>
            ))}
          </tbody>
        </Table>

        <ul
          className="flex flex-col px-vesper-4 md:hidden"
          aria-label="Members and pending invites"
        >
          {members.map((m) => (
            <li
              key={m.id}
              className="flex items-start gap-vesper-3 border-b border-vesper-border-tertiary py-vesper-4 last:border-0"
            >
              <Initials name={m.name} />
              <div className="flex min-w-0 flex-1 flex-col gap-vesper-2">
                <span className="flex items-center gap-vesper-2">
                  <Typography
                    as="span"
                    variant="label-md-bold"
                    className="truncate"
                  >
                    {m.name}
                  </Typography>
                  {m.id === me?.id && (
                    <Typography
                      as="span"
                      variant="label-sm"
                      className="text-vesper-text-tertiary"
                    >
                      You
                    </Typography>
                  )}
                  <External email={m.email} />
                </span>
                <Typography
                  as="span"
                  variant="label-xs"
                  className="truncate text-vesper-text-tertiary"
                >
                  {m.email}
                </Typography>
                <span className="flex flex-wrap items-center gap-x-vesper-2 gap-y-vesper-1">
                  <Typography as="span" variant="label-sm">
                    {roleLabel(m.role)}
                  </Typography>
                  <Typography
                    as="span"
                    variant="label-sm"
                    className="text-vesper-text-tertiary"
                    aria-hidden="true"
                  >
                    ·
                  </Typography>
                  <LastActive member={m} isMe={m.id === me?.id} now={now} />
                </span>
              </div>
              {memberMenu(m)}
            </li>
          ))}
          {invites.map((inv) => (
            <li
              key={inv.id}
              className="flex items-start gap-vesper-3 border-b border-vesper-border-tertiary py-vesper-4 last:border-0"
            >
              <InviteMark email={inv.email} />
              <div className="flex min-w-0 flex-1 flex-col gap-vesper-2">
                <span className="flex min-w-0 items-center gap-vesper-2">
                  <Typography
                    as="span"
                    variant="label-md"
                    className="min-w-0 break-all"
                  >
                    {inv.email}
                  </Typography>
                  <External email={inv.email} />
                </span>
                <Typography
                  as="span"
                  variant="label-xs"
                  className="text-vesper-text-tertiary"
                >
                  {roleLabel(inv.role)} · Invited{" "}
                  {ago(inv.sentAt, now).toLowerCase()}
                </Typography>
                <span className="flex">{expiresText(inv)}</span>
              </div>
              {inviteMenu(inv)}
            </li>
          ))}
        </ul>
      </Panel>

      {alone && (
        <Panel className="flex flex-col gap-vesper-4 p-vesper-6">
          <div className="flex flex-col gap-vesper-2">
            <Typography as="h2" variant="heading-sm">
              Invite your team
            </Typography>
            <Typography
              variant="copy-sm"
              className="max-w-[60ch] text-vesper-text-secondary"
            >
              Give each person their own access, so keys are never shared
              between people.
            </Typography>
          </div>
          <ul className="flex flex-col">
            {ASSIGNABLE.map((r, i) => (
              <li
                key={r.value}
                className="flex flex-wrap items-center gap-x-vesper-6 gap-y-vesper-2 border-t border-vesper-border-tertiary py-vesper-3"
              >
                <span className="flex min-w-[12rem] flex-1 flex-col gap-vesper-1">
                  <Typography as="span" variant="label-md-bold">
                    {r.label}
                  </Typography>
                  <Typography
                    as="span"
                    variant="copy-sm"
                    className="text-vesper-text-secondary"
                  >
                    {r.description}
                  </Typography>
                </span>
                <Button
                  size="sm"
                  variant={i === 1 ? "primary" : "tertiary"}
                  iconLeft={<Add width={16} height={16} />}
                  onClick={() => setInviteRole(r.value)}
                >
                  {`Invite as ${r.label.toLowerCase()}`}
                </Button>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <InviteModal
        role={inviteRole}
        onClose={() => {
          setInviteRole(null);
          if (route.params.has("invite")) {
            const p = new URLSearchParams(route.params);
            p.delete("invite");
            replaceParams("team", p);
          }
        }}
      />

      <Modal
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={removing ? `Remove ${removing.name}?` : "Remove member?"}
        description="They lose access to Acme Robotics at once."
      >
        {removing && (
          <RemoveBody member={removing} onClose={() => setRemoving(null)} />
        )}
      </Modal>
    </div>
  );
}

function RemoveBody({
  member,
  onClose,
}: {
  member: Member;
  onClose: () => void;
}) {
  const { state, update } = useStore();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const keys = state.keys.filter(
    (k) => k.revokedAt === null && k.createdBy === member.name,
  );

  useEffect(() => {
    const id = window.setTimeout(() => cancelRef.current?.focus(), 60);
    return () => window.clearTimeout(id);
  }, []);

  return (
    <div className="flex flex-col gap-vesper-6">
      <Typography variant="copy-sm" className="text-vesper-text-secondary">
        {keys.length === 0 ? (
          "They haven’t created any active keys."
        ) : (
          <>
            Keys they created keep working until you revoke them:{" "}
            <span
              className="font-vesper-mono text-vesper-text-primary"
              translate="no"
            >
              {keys.map((k) => k.name).join(", ")}
            </span>
            .
          </>
        )}
      </Typography>
      <div className="flex justify-end gap-vesper-2">
        <Button ref={cancelRef} variant="tertiary" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="danger"
          onClick={() => {
            update((s) => ({
              ...s,
              members: s.members.filter((m) => m.id !== member.id),
            }));
            addToast({
              content: `${member.name} removed`,
              variant: "success",
              timeout: 5000,
            });
            onClose();
          }}
        >
          Remove member
        </Button>
      </div>
    </div>
  );
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function InviteModal({
  role: initialRole,
  onClose,
}: {
  role: Role | null;
  onClose: () => void;
}) {
  const open = initialRole !== null;
  const { state, update } = useStore();
  const [emails, setEmails] = useState("");
  const [role, setRole] = useState<Role>("developer");
  const [touched, setTouched] = useState(false);
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return undefined;
    // start a fresh form each time the modal opens
    // oxlint-disable-next-line react/set-state-in-effect
    setEmails("");
    setRole(initialRole ?? "developer");
    setTouched(false);
    const id = window.setTimeout(() => ref.current?.focus(), 60);
    return () => window.clearTimeout(id);
    // reset each time the modal opens, with the role it was opened for
  }, [open, initialRole]);

  const list = emails
    .split(/[\s,;]+/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  const invalid = list.filter((e) => !EMAIL.test(e));
  const existing = list.filter(
    (e) =>
      state.members.some((m) => m.email === e) ||
      state.invites.some((i) => i.email === e),
  );
  const error = !list.length
    ? "Enter at least one email address."
    : invalid.length
      ? `${invalid[0]} isn’t an email address.`
      : existing.length
        ? `${existing[0]} is already a member or invited.`
        : null;
  const count = new Set(list).size;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (error) {
      ref.current?.focus();
      return;
    }
    const now = Date.now();
    const unique = [...new Set(list)];
    update((s) => ({
      ...s,
      invites: [
        ...unique.map((email, i) => ({
          id: `i_${now.toString(36)}_${i}`,
          email,
          role,
          sentAt: now,
          expiresAt: now + 7 * DAY,
        })),
        ...s.invites,
      ],
    }));
    addToast({
      content:
        unique.length === 1
          ? `Invite sent to ${unique[0]}`
          : `${unique.length} invites sent`,
      variant: "success",
      timeout: 5000,
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      width={520}
      title="Invite members"
      description="Each person gets an email with a link that works for 7 days."
    >
      <form className="flex flex-col gap-vesper-6" onSubmit={submit} noValidate>
        <Field
          id="invite-emails"
          label="Email addresses"
          help={touched && error ? undefined : "Separate several with commas."}
        >
          <TextInput
            id="invite-emails"
            ref={ref}
            type="text"
            inputMode="email"
            autoComplete="off"
            placeholder="e.g. ana@acmerobotics.ai, li@acmerobotics.ai"
            value={emails}
            onChange={(e) => setEmails(e.target.value)}
            variant={touched && error ? "error" : "default"}
            aria-describedby={
              touched && error ? "invite-emails-error" : "invite-emails-help"
            }
          />
          {touched && error && (
            <FormInputMessage
              id="invite-emails-error"
              variant="error"
              size="lg"
            >
              {error}
            </FormInputMessage>
          )}
        </Field>
        <div className="flex flex-col gap-vesper-2">
          <Typography as="span" id="invite-role-label" variant="label-sm">
            Role
          </Typography>
          <Choicebox
            name="role"
            aria-labelledby="invite-role-label"
            value={role}
            onChange={(v) => isRole(v) && setRole(v)}
            options={ASSIGNABLE.map((r) => ({
              value: r.value,
              label: r.label,
              description: r.description,
            }))}
          />
        </div>
        <div className="flex justify-end gap-vesper-2">
          <Button type="button" variant="tertiary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">
            {count > 1 ? `Send ${count} invites` : "Send invite"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
