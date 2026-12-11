import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { seed, STATE_VERSION, type State } from "./data";

const STORAGE_KEY = "tt-settings-v2";

function load(): State {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (isCurrent(parsed)) return parsed;
    }
  } catch {
    // corrupt or unavailable storage: start from the seed
  }
  return seed();
}

/** saved state is reused only when it was saved by this version of the app */
function isCurrent(value: unknown): value is State {
  return (
    typeof value === "object" &&
    value !== null &&
    "version" in value &&
    value.version === STATE_VERSION
  );
}

type Store = {
  state: State;
  update: (fn: (s: State) => State) => void;
  reset: () => void;
};

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(load);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // storage full or blocked: changes stay in memory
    }
  }, [state]);

  const update = useCallback((fn: (s: State) => State) => setState(fn), []);
  const reset = useCallback(() => setState(seed()), []);
  const store = useMemo(
    () => ({ state, update, reset }),
    [state, update, reset],
  );

  return <StoreContext value={store}>{children}</StoreContext>;
}

export function useStore() {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useStore needs a StoreProvider");
  return store;
}

/** re-render every `ms` so relative times ("2 min ago") keep up with the clock */
export function useNow(ms = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}
