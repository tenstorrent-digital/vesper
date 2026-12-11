import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import type { TrackId } from "./patterns";

import { DrumEngine, type EngineSnapshot } from "./audio/engine";

/**
 * Creates the audio engine and exposes transport controls plus the step under
 * the playhead, kept in sync with the audio clock via requestAnimationFrame.
 */
export function useSequencer(snapshot: EngineSnapshot) {
  const snapshotRef = useRef(snapshot);
  useLayoutEffect(() => {
    snapshotRef.current = snapshot;
  }, [snapshot]);

  // the engine calls this reader from its scheduler and triggers, never during
  // a render
  // oxlint-disable-next-line react/refs
  const [engine] = useState(() => new DrumEngine(() => snapshotRef.current));

  const [playing, setPlaying] = useState(false);
  const [playStep, setPlayStep] = useState<number | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);

  useEffect(() => () => engine.dispose(), [engine]);

  useEffect(() => {
    engine.setMasterVolume(snapshot.master);
  }, [engine, snapshot.master]);

  // follow the audio clock and move the playhead when a scheduled step starts sounding
  useEffect(() => {
    if (!playing) return undefined;
    let frame = 0;
    const loop = () => {
      const now = engine.currentTime;
      let latest: number | null = null;
      while (engine.queue.length && engine.queue[0].time <= now) {
        latest = engine.queue.shift()!.step;
      }
      if (latest !== null) setPlayStep(latest);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [engine, playing]);

  const start = useCallback(async () => {
    try {
      setPlaying(true);
      await engine.start();
      setAudioError(null);
    } catch (error) {
      engine.stop();
      setPlaying(false);
      setPlayStep(null);
      setAudioError(error instanceof Error ? error.message : String(error));
    }
  }, [engine]);

  // the playhead leaves the grid when the loop stops
  const stop = useCallback(() => {
    engine.stop();
    setPlaying(false);
    setPlayStep(null);
  }, [engine]);

  const toggle = useCallback(() => {
    if (engine.playing || playing) stop();
    else void start();
  }, [engine, playing, start, stop]);

  const trigger = useCallback(
    (id: TrackId, accent = true) => {
      engine.trigger(id, accent).catch((error: unknown) => {
        setAudioError(error instanceof Error ? error.message : String(error));
      });
    },
    [engine],
  );

  return {
    engine,
    playing,
    playStep,
    audioError,
    start,
    stop,
    toggle,
    trigger,
  };
}
