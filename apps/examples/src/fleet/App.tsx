import { useEffect, useRef } from "react";

import { TextButton } from "@tenstorrent/vesper/text-button";
import { Toasts } from "@tenstorrent/vesper/toast";

import { AlertsPage } from "./pages/Alerts";
import { JobsPage } from "./pages/Jobs";
import { NodeDetailPage } from "./pages/NodeDetail";
import { NodesPage } from "./pages/Nodes";
import { OverviewPage } from "./pages/Overview";
import { useRoute } from "./router";
import { AppShell } from "./ui/AppShell";
import { EmptyState } from "./ui/layout";
import { NodeActionsProvider } from "./ui/NodeActions";

const TITLES: Record<string, string> = {
  "": "Overview",
  nodes: "Nodes",
  jobs: "Jobs",
  alerts: "Alerts",
};

export function App() {
  const route = useRoute();
  const [section = "", id] = route.segments;

  useEffect(() => {
    const title = id ?? TITLES[section] ?? "Not found";
    document.title = `${title} · Fleet`;
  }, [section, id]);

  // Move to the top when changing screens (not when filters change). A node's
  // page is a screen of its own, and a job opens in a sheet over the list.
  const screen = section === "nodes" && id ? `nodes/${id}` : section;
  const scrolledFor = useRef<string | null>(null);
  useEffect(() => {
    if (scrolledFor.current === screen) return;
    scrolledFor.current = screen;
    window.scrollTo(0, 0);
  }, [screen]);

  let page;
  if (section === "") page = <OverviewPage />;
  else if (section === "nodes" && id)
    page = <NodeDetailPage key={id} nodeId={id} route={route} />;
  else if (section === "nodes") page = <NodesPage route={route} />;
  else if (section === "jobs") page = <JobsPage route={route} jobId={id} />;
  else if (section === "alerts") page = <AlertsPage route={route} />;
  else
    page = (
      <EmptyState
        title="Page not found"
        action={
          <TextButton as="a" href="#/">
            Back to overview
          </TextButton>
        }
      >
        There’s nothing at {route.path}.
      </EmptyState>
    );

  return (
    <NodeActionsProvider>
      <AppShell route={route}>{page}</AppShell>
      <Toasts />
    </NodeActionsProvider>
  );
}
