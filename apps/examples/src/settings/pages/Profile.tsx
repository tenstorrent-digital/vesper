import { useEffect, useRef, useState, type FormEvent } from "react";

import { Button } from "@tenstorrent/vesper/button";
import { FormInputMessage } from "@tenstorrent/vesper/form-input-message";
import { IconButton } from "@tenstorrent/vesper/icon-button";
import {
  Close,
  Ellipses,
  SuccessSolid,
  Upload,
  WarningSolid,
} from "@tenstorrent/vesper/icons";
import { Menu } from "@tenstorrent/vesper/menu";
import { Modal } from "@tenstorrent/vesper/modal";
import { TextButton } from "@tenstorrent/vesper/text-button";
import { TextInput } from "@tenstorrent/vesper/text-input";
import { addToast } from "@tenstorrent/vesper/toast";
import { Tooltip } from "@tenstorrent/vesper/tooltip";
import { Typography } from "@tenstorrent/vesper/typography";

import { Field, Initials, PageHeader, SplitSection } from "../components/ui";
import { DAY, seeded } from "../lib/data";
import { ago, fullDate } from "../lib/format";
import { useNow, useStore } from "../lib/store";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Session = {
  id: string;
  device: string;
  place: string;
  ip: string;
  lastAt: number;
  current?: boolean;
};

function Sessions({ now }: { now: number }) {
  const [sessions, setSessions] = useState<Session[]>(() => {
    const t = Date.now();
    return [
      {
        id: "s1",
        device: "Chrome on macOS",
        place: "Toronto, Canada",
        ip: "142.112.48.20",
        lastAt: t,
        current: true,
      },
      {
        id: "s2",
        device: "Safari on iPhone",
        place: "Toronto, Canada",
        ip: "142.112.48.77",
        lastAt: t - 2 * 3_600_000,
      },
      {
        id: "s3",
        device: "Firefox on Ubuntu",
        place: "Montréal, Canada",
        ip: "24.48.112.9",
        lastAt: t - 12 * DAY,
      },
    ];
  });
  const others = sessions.filter((s) => !s.current);
  const signOut = (ids: string[]) => {
    setSessions((prev) => prev.filter((s) => !ids.includes(s.id)));
    addToast({
      content:
        ids.length === 1
          ? "Session signed out"
          : `${ids.length} sessions signed out`,
      variant: "success",
      timeout: 5000,
    });
  };
  return (
    <div className="flex flex-col gap-vesper-4">
      <ul className="flex flex-col">
        {sessions.map((s) => (
          <li
            key={s.id}
            className="flex items-center gap-vesper-4 border-b border-vesper-border-tertiary py-vesper-3 first:pt-0 last:border-0"
          >
            <span className="flex min-w-0 flex-1 flex-col gap-vesper-2">
              <Typography as="span" variant="label-md">
                {s.device}
              </Typography>
              <Typography
                as="span"
                variant="label-xs"
                className="text-vesper-text-tertiary"
              >
                {s.place} · <span className="font-vesper-mono">{s.ip}</span>
              </Typography>
            </span>
            {s.current ? (
              <>
                <Typography
                  as="span"
                  variant="label-sm"
                  className="text-vesper-text-secondary"
                >
                  This device
                </Typography>
                <span className="inline-block size-8" aria-hidden="true" />
              </>
            ) : (
              <>
                <Typography
                  as="span"
                  variant="label-sm"
                  className="hidden whitespace-nowrap text-vesper-text-tertiary sm:inline"
                >
                  {ago(s.lastAt, now)}
                </Typography>
                <Tooltip content="Sign out" delayDuration={300}>
                  <IconButton
                    variant="ghost"
                    size="sm"
                    icon={<Close width={16} height={16} />}
                    aria-label={`Sign out ${s.device}`}
                    onClick={() => signOut([s.id])}
                  />
                </Tooltip>
              </>
            )}
          </li>
        ))}
      </ul>
      {others.length > 1 && (
        <div>
          <TextButton
            size="sm"
            variant="subtle"
            className="hit-area"
            onClick={() => signOut(others.map((s) => s.id))}
          >
            Sign out all other sessions
          </TextButton>
        </div>
      )}
    </div>
  );
}

export function ProfilePage() {
  const { state, update } = useStore();
  const now = useNow(60_000);
  const { profile } = state;
  const me = state.members.find((m) => m.email === profile.email);

  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email);
  const [touched, setTouched] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [twoFactorOpen, setTwoFactorOpen] = useState<"on" | "off" | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const errors = {
    name: !name.trim() ? "Enter your name." : null,
    email: !EMAIL.test(email.trim())
      ? "Enter an email address, like you@company.com."
      : null,
  };
  const dirty = name.trim() !== profile.name || email.trim() !== profile.email;

  const save = (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (errors.name || errors.email) return;
    const emailChanged = email.trim() !== profile.email;
    update((s) => ({
      ...s,
      profile: { ...s.profile, name: name.trim(), email: email.trim() },
      members: s.members.map((m) =>
        m.email === s.profile.email
          ? { ...m, name: name.trim(), email: email.trim() }
          : m,
      ),
    }));
    setTouched(false);
    addToast({
      content: emailChanged
        ? `Profile saved. Confirm ${email.trim()} from the link we sent.`
        : "Profile saved",
      variant: "success",
      timeout: 5000,
    });
  };

  const onFile = (file: File | undefined) => {
    if (!file) return;
    if (file.size > 2_000_000) {
      addToast({
        content: "That image is over 2 MB. Pick a smaller one.",
        variant: "danger",
        timeout: 8000,
      });
      return;
    }
    const reader = new FileReader();
    reader.addEventListener("load", () => {
      const avatar = reader.result;
      if (typeof avatar !== "string") return;
      update((s) => ({
        ...s,
        profile: { ...s.profile, avatar },
      }));
      addToast({ content: "Photo updated", variant: "success", timeout: 4000 });
    });
    reader.readAsDataURL(file);
  };

  const passwordDays = Math.floor((now - profile.passwordChangedAt) / DAY);
  const tf = profile.twoFactor;

  return (
    <div className="flex flex-col gap-vesper-8">
      <PageHeader
        title="Profile"
        facts={`${me ? `${me.role === "owner" ? "Owner" : "Member"} of Acme Robotics` : "Acme Robotics"} · Member since ${fullDate(profile.createdAt)}`}
      />

      <div>
        <SplitSection
          id="details"
          title="Personal details"
          facts="Shown to your team and on audit logs."
        >
          <form
            className="flex max-w-[32rem] flex-col gap-vesper-6"
            onSubmit={save}
            noValidate
          >
            <div className="flex items-center gap-vesper-4">
              {profile.avatar ? (
                <img
                  src={profile.avatar}
                  alt={profile.name}
                  className="size-16 rounded-full object-cover"
                />
              ) : (
                <Initials name={profile.name} size="lg" />
              )}
              <div className="flex flex-col items-start gap-vesper-2">
                <div className="flex items-center gap-vesper-3">
                  <Button
                    type="button"
                    variant="tertiary"
                    size="sm"
                    iconLeft={<Upload width={16} height={16} />}
                    onClick={() => fileRef.current?.click()}
                  >
                    Upload photo
                  </Button>
                  {profile.avatar && (
                    <TextButton
                      type="button"
                      variant="subtle"
                      size="sm"
                      onClick={() =>
                        update((s) => ({
                          ...s,
                          profile: { ...s.profile, avatar: null },
                        }))
                      }
                    >
                      Remove
                    </TextButton>
                  )}
                </div>
                <Typography
                  variant="copy-xs"
                  className="text-vesper-text-secondary"
                >
                  PNG or JPG, up to 2 MB.
                </Typography>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/png,image/jpeg"
                  className="sr-only"
                  tabIndex={-1}
                  aria-hidden="true"
                  onChange={(e) => {
                    onFile(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </div>
            </div>

            <Field id="profile-name" label="Name">
              <TextInput
                id="profile-name"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                variant={touched && errors.name ? "error" : "default"}
                aria-describedby={
                  touched && errors.name ? "profile-name-error" : undefined
                }
              />
              {touched && errors.name && (
                <FormInputMessage
                  id="profile-name-error"
                  variant="error"
                  size="lg"
                >
                  {errors.name}
                </FormInputMessage>
              )}
            </Field>

            <Field
              id="profile-email"
              label="Email"
              help={
                touched && errors.email
                  ? undefined
                  : email.trim() !== profile.email
                    ? "We’ll send a confirmation link to the new address."
                    : "Sign-in, invoices and alerts go here."
              }
            >
              <TextInput
                id="profile-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                variant={touched && errors.email ? "error" : "default"}
                aria-describedby={
                  touched && errors.email
                    ? "profile-email-error"
                    : "profile-email-help"
                }
              />
              {touched && errors.email && (
                <FormInputMessage
                  id="profile-email-error"
                  variant="error"
                  size="lg"
                >
                  {errors.email}
                </FormInputMessage>
              )}
            </Field>

            <div className="flex items-center gap-vesper-3">
              <Button type="submit" disabled={!dirty}>
                Save changes
              </Button>
              {dirty && (
                <TextButton
                  type="button"
                  variant="subtle"
                  size="sm"
                  onClick={() => {
                    setName(profile.name);
                    setEmail(profile.email);
                    setTouched(false);
                  }}
                >
                  Discard
                </TextButton>
              )}
            </div>
          </form>
        </SplitSection>

        <SplitSection id="password" title="Password">
          <div className="flex flex-wrap items-center justify-between gap-vesper-4">
            <div className="flex flex-col gap-vesper-2">
              <Typography
                variant="label-md"
                className={
                  passwordDays > 180 ? "text-vesper-text-warning" : undefined
                }
              >
                Last changed {passwordDays} days ago
              </Typography>
              <Typography
                variant="copy-sm"
                className="text-vesper-text-secondary"
              >
                Changing it signs out your other sessions.
              </Typography>
            </div>
            <Button
              variant="tertiary"
              size="sm"
              onClick={() => setPasswordOpen(true)}
            >
              Change password
            </Button>
          </div>
        </SplitSection>

        <SplitSection id="two-factor" title="Two-factor authentication">
          <div className="flex flex-wrap items-center justify-between gap-vesper-4">
            <div className="flex flex-col gap-vesper-2">
              {tf.enabled ? (
                <Typography
                  variant="label-md"
                  className="inline-flex items-center gap-vesper-2"
                >
                  <SuccessSolid
                    width={16}
                    height={16}
                    className="text-vesper-icon-success"
                    aria-hidden="true"
                  />
                  On, with an authenticator app
                </Typography>
              ) : (
                <Typography
                  variant="label-md"
                  className="inline-flex items-center gap-vesper-2 text-vesper-text-warning"
                >
                  <WarningSolid width={16} height={16} aria-hidden="true" />
                  Off
                </Typography>
              )}
              <Typography
                variant="copy-sm"
                className="text-vesper-text-secondary"
              >
                {tf.enabled
                  ? `${tf.recoveryCodesLeft} of 10 recovery codes left`
                  : "Owners can delete the organization, so anyone with your password could too."}
              </Typography>
            </div>
            {tf.enabled ? (
              <div className="flex items-center gap-vesper-2">
                <Button
                  variant="tertiary"
                  size="sm"
                  onClick={() => {
                    update((s) => ({
                      ...s,
                      profile: {
                        ...s.profile,
                        twoFactor: {
                          ...s.profile.twoFactor,
                          recoveryCodesLeft: 10,
                        },
                      },
                    }));
                    addToast({
                      content:
                        "New recovery codes downloaded. The old ones no longer work.",
                      variant: "success",
                      timeout: 6000,
                    });
                  }}
                >
                  New recovery codes
                </Button>
                <Menu
                  as={IconButton}
                  variant="ghost"
                  size="sm"
                  align="end"
                  icon={<Ellipses width={16} height={16} />}
                  aria-label="More two-factor actions"
                  items={[
                    {
                      text: "Turn off two-factor…",
                      style: "danger",
                      onSelect: () => setTwoFactorOpen("off"),
                    },
                  ]}
                />
              </div>
            ) : (
              <Button size="sm" onClick={() => setTwoFactorOpen("on")}>
                Turn on
              </Button>
            )}
          </div>
        </SplitSection>

        <SplitSection
          id="sessions"
          title="Sessions"
          facts="Where you’re signed in."
        >
          <Sessions now={now} />
        </SplitSection>
      </div>

      <PasswordModal
        open={passwordOpen}
        onClose={() => setPasswordOpen(false)}
      />
      <TwoFactorModal
        mode={twoFactorOpen}
        onClose={() => setTwoFactorOpen(null)}
      />
    </div>
  );
}

function PasswordModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { update } = useStore();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [touched, setTouched] = useState(false);
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return undefined;
    // start a fresh form each time the modal opens
    // oxlint-disable-next-line react/set-state-in-effect
    setCurrent("");
    setNext("");
    setTouched(false);
    const id = window.setTimeout(() => ref.current?.focus(), 60);
    return () => window.clearTimeout(id);
  }, [open]);

  const errors = {
    current: !current ? "Enter your current password." : null,
    next:
      next.length < 12
        ? `Use at least 12 characters (${next.length} so far).`
        : next === current
          ? "Pick a password you haven’t used here."
          : null,
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (errors.current || errors.next) return;
    update((s) => ({
      ...s,
      profile: { ...s.profile, passwordChangedAt: Date.now() },
    }));
    addToast({
      content: "Password changed. Other sessions were signed out.",
      variant: "success",
      timeout: 5000,
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title="Change password"
      description="Other sessions are signed out when you save."
    >
      <form className="flex flex-col gap-vesper-4" onSubmit={submit} noValidate>
        <Field id="pw-current" label="Current password">
          <TextInput
            id="pw-current"
            ref={ref}
            type="password"
            autoComplete="current-password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            variant={touched && errors.current ? "error" : "default"}
            aria-describedby={
              touched && errors.current ? "pw-current-error" : undefined
            }
          />
          {touched && errors.current && (
            <FormInputMessage id="pw-current-error" variant="error" size="lg">
              {errors.current}
            </FormInputMessage>
          )}
        </Field>
        <Field
          id="pw-next"
          label="New password"
          help={touched && errors.next ? undefined : "At least 12 characters."}
        >
          <TextInput
            id="pw-next"
            type="password"
            autoComplete="new-password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
            variant={touched && errors.next ? "error" : "default"}
            aria-describedby={
              touched && errors.next ? "pw-next-error" : "pw-next-help"
            }
          />
          {touched && errors.next && (
            <FormInputMessage id="pw-next-error" variant="error" size="lg">
              {errors.next}
            </FormInputMessage>
          )}
        </Field>
        <div className="flex justify-end gap-vesper-2 pt-vesper-2">
          <Button type="button" variant="tertiary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Change password</Button>
        </div>
      </form>
    </Modal>
  );
}

/** one of the three finder squares in a QR code's corners */
function Finder({ x, y }: { x: number; y: number }) {
  return (
    <>
      <rect
        x={x + 0.5}
        y={y + 0.5}
        width={6}
        height={6}
        style={{ fill: "none", stroke: "currentColor", strokeWidth: 1 }}
      />
      <rect
        x={x + 2}
        y={y + 2}
        width={3}
        height={3}
        style={{ fill: "currentColor" }}
      />
    </>
  );
}

/** a stand-in QR code: deterministic modules with the three finder squares */
function FakeQr() {
  const n = 25;
  const rand = seeded(42);
  const cells: [number, number][] = [];
  const finder = (x: number, y: number) =>
    (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++)
      if (!finder(x, y) && rand() > 0.52) cells.push([x, y]);
  return (
    <svg
      viewBox={`-2 -2 ${n + 4} ${n + 4}`}
      className="size-40 rounded-vesper-1 bg-vesper-static-white text-vesper-static-black"
      // an inline drawing can't be an <img>: role="img" names it as one image
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="img"
      aria-label="QR code for your authenticator app"
    >
      {cells.map(([x, y]) => (
        <rect
          key={`${x}-${y}`}
          x={x}
          y={y}
          width={1}
          height={1}
          style={{ fill: "currentColor" }}
        />
      ))}
      <Finder x={0} y={0} />
      <Finder x={n - 7} y={0} />
      <Finder x={0} y={n - 7} />
    </svg>
  );
}

function TwoFactorModal({
  mode,
  onClose,
}: {
  mode: "on" | "off" | null;
  onClose: () => void;
}) {
  const { update } = useStore();
  const [code, setCode] = useState("");
  const [touched, setTouched] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!mode) return undefined;
    // start a fresh form each time the modal opens
    // oxlint-disable-next-line react/set-state-in-effect
    setCode("");
    setTouched(false);
    const id = window.setTimeout(
      () => (mode === "on" ? ref.current : cancelRef.current)?.focus(),
      60,
    );
    return () => window.clearTimeout(id);
  }, [mode]);

  const error = !/^\d{6}$/.test(code)
    ? "Enter the 6-digit code from your app."
    : null;

  return (
    <Modal
      open={mode !== null}
      onOpenChange={(o) => !o && onClose()}
      title={mode === "off" ? "Turn off two-factor?" : "Turn on two-factor"}
      description={
        mode === "off"
          ? "Signing in will only need your password."
          : "Scan the code with an authenticator app, then enter the 6 digits it shows."
      }
    >
      {mode === "off" ? (
        <div className="flex justify-end gap-vesper-2">
          <Button ref={cancelRef} variant="tertiary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              update((s) => ({
                ...s,
                profile: {
                  ...s.profile,
                  twoFactor: {
                    enabled: false,
                    method: null,
                    recoveryCodesLeft: 0,
                  },
                },
              }));
              addToast({ content: "Two-factor turned off", timeout: 5000 });
              onClose();
            }}
          >
            Turn off
          </Button>
        </div>
      ) : (
        <form
          className="flex flex-col gap-vesper-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            setTouched(true);
            if (error) return;
            update((s) => ({
              ...s,
              profile: {
                ...s.profile,
                twoFactor: {
                  enabled: true,
                  method: "app",
                  recoveryCodesLeft: 10,
                },
              },
            }));
            addToast({
              content: "Two-factor turned on",
              variant: "success",
              timeout: 5000,
            });
            onClose();
          }}
        >
          <div className="flex justify-center py-vesper-2">
            <FakeQr />
          </div>
          <Field id="tf-code" label="Code">
            <TextInput
              id="tf-code"
              ref={ref}
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="123456"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              variant={touched && error ? "error" : "default"}
              aria-describedby={touched && error ? "tf-code-error" : undefined}
            />
            {touched && error && (
              <FormInputMessage id="tf-code-error" variant="error" size="lg">
                {error}
              </FormInputMessage>
            )}
          </Field>
          <div className="flex justify-end gap-vesper-2 pt-vesper-2">
            <Button type="button" variant="tertiary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit">Turn on</Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
