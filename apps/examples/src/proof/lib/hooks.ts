import { useEffect, useRef, useState } from "react";

/** Current time, re-rendered every `interval` ms */
export function useNow(interval = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), interval);
    const onVisible = () => setNow(Date.now());
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [interval]);
  return now;
}

/** Keeps the screen on while `enabled` (phone propped up in the kitchen) */
export function useWakeLock(enabled: boolean): boolean {
  const supported = typeof navigator !== "undefined" && "wakeLock" in navigator;
  const sentinel = useRef<WakeLockSentinel | null>(null);
  useEffect(() => {
    if (!enabled || !supported) return undefined;
    const controller = new AbortController();
    const request = async () => {
      try {
        const s = await navigator.wakeLock.request("screen");
        if (controller.signal.aborted) void s.release();
        else sentinel.current = s;
      } catch {
        // denied (e.g. low battery or not visible); try again when visible
      }
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") void request();
    };
    void request();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      controller.abort();
      document.removeEventListener("visibilitychange", onVisible);
      void sentinel.current?.release();
      sentinel.current = null;
    };
  }, [enabled, supported]);
  return supported;
}

let ctx: AudioContext | null = null;

/** A soft two-note chime, loud enough to hear across a kitchen */
export function chime() {
  try {
    ctx ??= new AudioContext();
    const t = ctx.currentTime;
    [659.25, 880].forEach((freq, i) => {
      const osc = ctx!.createOscillator();
      const gain = ctx!.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t + i * 0.22);
      gain.gain.exponentialRampToValueAtTime(0.25, t + i * 0.22 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.22 + 0.9);
      osc.connect(gain).connect(ctx!.destination);
      osc.start(t + i * 0.22);
      osc.stop(t + i * 0.22 + 1);
    });
  } catch {
    // audio unavailable
  }
}

/** True when focus is in a text field, so single-key shortcuts don't fire while typing */
export function isTyping(e: KeyboardEvent): boolean {
  const el = e.target;
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  return (
    el.isContentEditable ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    (el instanceof HTMLInputElement &&
      !["checkbox", "radio", "range", "button"].includes(el.type))
  );
}

/**
 * Vesper's Modal is a native <dialog>; showModal() moves focus to the header close button after
 * React's autoFocus has already run. Re-focus our own field once the dialog has opened.
 */
export function useFocusWhenOpen<T extends HTMLElement>(open: boolean) {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (!open) return undefined;
    // on touch screens this would pop the keyboard up over the dialog
    if (!window.matchMedia("(pointer: fine)").matches) return undefined;
    const id = window.requestAnimationFrame(() => {
      ref.current?.focus();
      if (ref.current instanceof HTMLInputElement) ref.current.select();
    });
    return () => window.cancelAnimationFrame(id);
  }, [open]);
  return ref;
}

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(
    () => window.matchMedia(query).matches,
  );
  useEffect(() => {
    const mql = window.matchMedia(query);
    const onChange = () => setMatches(mql.matches);
    onChange();
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, [query]);
  return matches;
}
