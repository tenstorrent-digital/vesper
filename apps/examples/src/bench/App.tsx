import { Toasts } from "@tenstorrent/vesper/toast";

import { Shell } from "./components/Shell";
import { useLocation } from "./lib/router";
import { Compare } from "./pages/Compare";
import { Leaderboard } from "./pages/Leaderboard";
import { ModelPage } from "./pages/ModelPage";
import { Tradeoff } from "./pages/Tradeoff";

export function App() {
  const { path } = useLocation();
  const model = path.match(/^\/models\/([^/]+)\/?$/);

  let page;
  if (model)
    page = <ModelPage key={model[1]} id={decodeURIComponent(model[1])} />;
  else if (path.startsWith("/frontier")) page = <Tradeoff />;
  else if (path.startsWith("/compare")) page = <Compare />;
  else page = <Leaderboard />;

  return (
    <>
      <Shell>{page}</Shell>
      <Toasts />
    </>
  );
}
