import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { Sheet } from "@tenstorrent/vesper/sheet";
import { Toasts } from "@tenstorrent/vesper/toast";

import { LogoRow } from "../shared/app-logo";
import { ConversationList } from "./components/ConversationList";
import {
  ConversationSkeleton,
  ConversationView,
  NoConversation,
} from "./components/ConversationView";
import {
  CustomerPanel,
  CustomerPanelSkeleton,
} from "./components/CustomerPanel";
import {
  ConfirmCloseModal,
  SavedRepliesModal,
  ShortcutsModal,
} from "./components/Modals";
import { QueueClear } from "./components/QueueClear";
import { Sidebar, TriageLogo } from "./components/Sidebar";
import { getPresence, leave } from "./data/presence";
import { customerById, ME } from "./data/seed";
import {
  arrive,
  assign,
  teammateReply,
  TOMAS_REPLY,
  useStore,
  wakeSnoozed,
} from "./data/store";
import { filterRows, useViewRows, VIEW_LABEL } from "./data/views";
import {
  closeConversation,
  lingerAfterReply,
  undoLast,
  type TriageContext,
} from "./lib/actions";
import { useNow } from "./lib/clock";
import { useFavicon } from "./lib/favicon";
import { targetLabel } from "./lib/format";
import { useMedia } from "./lib/media";
import { LIVE, START_STATE } from "./lib/params";
import {
  HEALTH_PATH,
  inboxPath,
  isHome,
  navigate,
  useRoute,
  type ViewId,
} from "./lib/router";
import { PLAN_LABEL, TARGET } from "./lib/sla";
import { focusComposer, getUI, setUI, useUI } from "./lib/ui";
import { HealthPage } from "./pages/HealthPage";

const GO: Record<string, ViewId | "health"> = {
  q: "queue",
  m: "mine",
  u: "unassigned",
  w: "waiting",
  s: "snoozed",
  c: "closed",
  h: "health",
};

const LOADING = START_STATE === "loading";

export function App() {
  const route = useRoute();
  const now = useNow();
  const phone = useMedia("(max-width: 767px)");
  const hasSidebar = useMedia("(min-width: 1024px)");
  const wide = useMedia("(min-width: 90rem)");
  const huge = useMedia("(min-width: 105rem)");
  const conversations = useStore((state) => state.conversations);
  const query = useUI((ui) => ui.query);
  const plan = useUI((ui) => ui.plan);
  const linger = useUI((ui) => ui.linger);
  const customerSheet = useUI((ui) => ui.customerSheet);
  const navSheet = useUI((ui) => ui.navSheet);
  const [announcement, setAnnouncement] = useState("");

  const view: ViewId = route.page === "inbox" ? route.view : "queue";
  const allRows = useViewRows(view, now, linger);
  const openRows = useViewRows("queue", now);
  const snoozedRows = useViewRows("snoozed", now);
  const rows = filterRows(allRows, query, plan);

  // on a desktop the most urgent conversation you can act on is already open (yours, or
  // nobody's). A teammate's is one J away. On a phone the list comes first.
  const routeId = route.page === "inbox" ? route.id : null;
  const actionable =
    rows.find((row) => {
      const { assignee, id } = row.conversation;
      const writer = getPresence(id);
      const someoneWriting = writer?.replying && writer.agent !== ME;
      return (assignee === null || assignee === ME) && !someoneWriting;
    }) ?? rows[0];
  const selectedId =
    routeId ?? (phone ? null : (actionable?.conversation.id ?? null));
  const selected = conversations.find((c) => c.id === selectedId) ?? null;
  const customer = selected ? customerById[selected.customerId] : null;

  // nothing assigned to me: preview what "Take the next one" would give
  const nextUp =
    view === "mine" && !allRows.length && !phone
      ? (openRows.find((row) => !row.conversation.assignee) ?? null)
      : null;

  const context: TriageContext = { view, rows, phone };
  const contextRef = useRef(context);
  const selectedRef = useRef(selectedId);

  // remember where the selection sat, so J/K continue from there after it leaves the list
  const lastIndex = useRef(0);
  const index = rows.findIndex((row) => row.conversation.id === selectedId);

  // the keyboard and the timers read what this render shows
  useLayoutEffect(() => {
    contextRef.current = context;
    selectedRef.current = selectedId;
    if (index !== -1) lastIndex.current = index;
  });

  useEffect(() => {
    if (isHome(window.location.pathname))
      navigate(inboxPath("queue"), { replace: true });
  }, []);

  // keep the URL on the open conversation
  useEffect(() => {
    if (route.page === "inbox" && !route.id && selectedId && !phone)
      navigate(inboxPath(route.view, selectedId), { replace: true });
  }, [route, selectedId, phone]);

  // "?state=collision": Tomás just replied in the conversation you were writing in
  useEffect(() => {
    if (START_STATE === "collision") lingerAfterReply("c-1042");
  }, []);

  // a just-replied row leaves once you move on
  useEffect(() => {
    if (linger && selectedId !== linger.id) setUI({ linger: null });
  }, [linger, selectedId]);

  // time passing: snoozes wake up, customers write in
  useEffect(() => {
    wakeSnoozed();
    const wake = window.setInterval(wakeSnoozed, 15_000);
    let timer: number | undefined;
    if (LIVE) {
      const schedule = (delay: number) => {
        timer = window.setTimeout(() => {
          const text = arrive();
          if (text) {
            setAnnouncement(text);
            schedule(90_000);
          }
        }, delay);
      };
      schedule(45_000);
    }
    // Tomás has been writing to Dana all along; his reply lands while you work
    const tomas = LIVE
      ? window.setTimeout(() => {
          teammateReply("c-1042", "tomas", TOMAS_REPLY);
          leave("c-1042");
          if (selectedRef.current === "c-1042") lingerAfterReply("c-1042");
          setAnnouncement("Tomás replied to Halcyon Health");
        }, 70_000)
      : undefined;
    return () => {
      window.clearInterval(wake);
      window.clearTimeout(timer);
      window.clearTimeout(tomas);
    };
  }, []);

  // the phone's toast stack rises above the composer only when there is one
  const composerShown = phone && Boolean(routeId && selected);
  useEffect(() => {
    document.documentElement.toggleAttribute("data-composer", composerShown);
  }, [composerShown]);

  // the pinned tab: its title counts what's over, its icon is the most urgent clock
  const overdue = openRows.filter((row) => row.clock?.state === "over").length;
  const dueSoon = openRows.filter((row) => row.clock?.state === "soon").length;
  useFavicon(openRows[0] ?? null);
  useEffect(() => {
    const where = route.page === "health" ? "Queue health" : VIEW_LABEL[view];
    const lead = overdue
      ? `${overdue} over · `
      : dueSoon
        ? `${dueSoon} due soon · `
        : "";
    document.title = `${lead}${where} · Triage`;
  }, [overdue, dueSoon, route.page, view]);

  // the keyboard
  useEffect(() => {
    // G, then a letter within 1.2 seconds, picks a view
    const go: { pending: boolean; timer?: number } = { pending: false };

    const move = (delta: number) => {
      const { rows: list, view: current } = contextRef.current;
      if (!list.length) return;
      const at = list.findIndex(
        (row) => row.conversation.id === selectedRef.current,
      );
      const from =
        at === -1
          ? Math.min(lastIndex.current, list.length) - (delta > 0 ? 1 : 0)
          : at;
      const next = list[Math.max(0, Math.min(list.length - 1, from + delta))];
      navigate(inboxPath(current, next.conversation.id), { replace: true });
    };

    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      const target = event.target instanceof Element ? event.target : null;
      if (
        target?.closest(
          'input, textarea, select, [contenteditable="true"], [role="menu"], [role="listbox"], dialog[open]',
        )
      )
        return;
      if (getUI().modal) return;
      // Z (or ⌘Z outside a text field) takes back the last action while its toast is up
      if (event.key.toLowerCase() === "z" && !event.altKey && !event.shiftKey) {
        if (undoLast()) event.preventDefault();
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      const key = event.key;
      if (go.pending) {
        go.pending = false;
        window.clearTimeout(go.timer);
        const to = GO[key.toLowerCase()];
        if (to) {
          event.preventDefault();
          setUI({ menu: null });
          navigate(to === "health" ? HEALTH_PATH : inboxPath(to));
        }
        return;
      }

      const id = selectedRef.current;
      const inInbox = window.location.pathname !== HEALTH_PATH;
      const needsConversation = (run: () => void) => {
        if (inInbox && id) {
          event.preventDefault();
          run();
        }
      };

      switch (key) {
        case "j":
        case "ArrowDown":
          if (inInbox) {
            event.preventDefault();
            move(1);
          }
          break;
        case "k":
        case "ArrowUp":
          if (inInbox) {
            event.preventDefault();
            move(-1);
          }
          break;
        case "g":
          go.pending = true;
          go.timer = window.setTimeout(() => (go.pending = false), 1200);
          break;
        case "r":
          needsConversation(() => focusComposer("reply"));
          break;
        case "n":
          needsConversation(() => focusComposer("note"));
          break;
        case "R":
          needsConversation(() => setUI({ modal: "replies" }));
          break;
        case "a":
          needsConversation(() => setUI({ menu: "assign" }));
          break;
        case "i":
          needsConversation(() => id && assign(id, ME));
          break;
        case "p":
          needsConversation(() => setUI({ menu: "priority" }));
          break;
        case "t":
          needsConversation(() => setUI({ menu: "tags" }));
          break;
        case "s":
          needsConversation(() => setUI({ menu: "snooze" }));
          break;
        case "e":
          needsConversation(
            () => id && closeConversation(id, contextRef.current),
          );
          break;
        case "/":
          if (inInbox) {
            event.preventDefault();
            setUI((ui) => ({ searchFocus: ui.searchFocus + 1 }));
          }
          break;
        case "?":
          event.preventDefault();
          setUI({ modal: "shortcuts" });
          break;
        case "Escape":
          if (contextRef.current.phone && inInbox && id)
            navigate(inboxPath(contextRef.current.view));
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(go.timer);
    };
    // refs never change, so this runs once
  }, [contextRef]);

  // layout
  const list = (
    <ConversationList
      view={view}
      rows={rows}
      allRows={allRows}
      openRows={openRows}
      snoozedRows={snoozedRows}
      now={now}
      selectedId={selectedId}
      loading={LOADING}
      phone={!hasSidebar}
      paneVisible={!phone}
    />
  );

  const nextUpCustomer = nextUp ? nextUp.customer : null;
  let pane;
  if (LOADING) pane = <ConversationSkeleton />;
  else if (selected && customer)
    pane = (
      <ConversationView
        key={selected.id}
        conversation={selected}
        customer={customer}
        context={context}
        now={now}
        phone={phone}
        panelVisible={wide}
      />
    );
  else if (nextUp && nextUpCustomer)
    pane = (
      <ConversationView
        key={`preview-${nextUp.conversation.id}`}
        conversation={nextUp.conversation}
        customer={nextUpCustomer}
        context={context}
        now={now}
        phone={phone}
        panelVisible={wide}
        preview
      />
    );
  else if (view === "queue" && !allRows.length)
    pane = <QueueClear snoozed={snoozedRows} now={now} />;
  // nothing to open: a calm, empty pane (the list already says why)
  else pane = <NoConversation />;

  const panelCustomer = customer ?? nextUpCustomer;
  const panelConversation = selected ?? nextUp?.conversation ?? null;
  const customerPanel = LOADING ? (
    <CustomerPanelSkeleton />
  ) : panelCustomer && panelConversation ? (
    <CustomerPanel
      customer={panelCustomer}
      currentId={panelConversation.id}
      now={now}
    />
  ) : null;

  let main;
  if (route.page === "health") {
    main = <HealthPage now={now} phone={!hasSidebar} />;
  } else if (phone) {
    main = routeId && selected ? pane : list;
  } else {
    main = (
      <div
        className={`grid h-full min-h-0 ${
          huge
            ? customerPanel
              ? "grid-cols-[32.5rem_minmax(0,1fr)_22.5rem]"
              : "grid-cols-[32.5rem_minmax(0,1fr)]"
            : wide
              ? customerPanel
                ? "grid-cols-[25rem_minmax(0,1fr)_19rem]"
                : "grid-cols-[25rem_minmax(0,1fr)]"
              : hasSidebar
                ? "grid-cols-[24rem_minmax(0,1fr)]"
                : "grid-cols-[21rem_minmax(0,1fr)]"
        }`}
      >
        <div className="min-h-0 border-r border-vesper-border-tertiary">
          {list}
        </div>
        <div className="min-h-0">{pane}</div>
        {wide && customerPanel && (
          <aside
            aria-label="Customer"
            className="pane-scroll min-h-0 overflow-y-auto border-l border-vesper-border-tertiary px-vesper-6 py-vesper-6"
          >
            {customerPanel}
          </aside>
        )}
      </div>
    );
  }

  return (
    <>
      <div
        className={`grid h-svh ${hasSidebar ? "grid-cols-[13.5rem_minmax(0,1fr)]" : "grid-cols-1 grid-rows-[auto_minmax(0,1fr)]"}`}
      >
        {hasSidebar ? (
          <div className="min-h-0 border-r border-vesper-border-tertiary">
            <Sidebar route={route} />
          </div>
        ) : (
          // no sidebar: its logo row tops the screen, and the views open in a sheet
          <header className="border-b border-vesper-border-tertiary">
            <LogoRow>
              <TriageLogo />
            </LogoRow>
          </header>
        )}
        <main className="min-h-0 min-w-0">{main}</main>
      </div>

      {!hasSidebar && (
        <Sheet
          side="left"
          open={navSheet}
          onOpenChange={(next) => setUI({ navSheet: next })}
          title="Triage"
          description="Kestrel support"
        >
          <Sidebar route={route} inSheet />
        </Sheet>
      )}
      {!wide && panelCustomer && panelConversation && (
        <Sheet
          open={customerSheet}
          onOpenChange={(next) => setUI({ customerSheet: next })}
          title={panelCustomer.name}
          description={`${PLAN_LABEL[panelCustomer.plan]} · ${targetLabel(TARGET[panelCustomer.plan])} reply target`}
        >
          <CustomerPanel
            customer={panelCustomer}
            currentId={panelConversation.id}
            now={now}
            hideIdentity
          />
        </Sheet>
      )}

      <ConfirmCloseModal context={context} />
      <SavedRepliesModal conversation={selected} customer={customer} />
      <ShortcutsModal />
      <Toasts />
      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>
    </>
  );
}
