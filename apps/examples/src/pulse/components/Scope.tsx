import { useEffect, useRef } from "react";

import type { DrumEngine } from "../audio/engine";

interface ScopeProps {
  engine: DrumEngine;
  playing: boolean;
  /** Draw a still line instead of the moving waveform */
  still: boolean;
}

/** An oscilloscope of the master output. It only animates while the loop is playing. */
export function Scope({ engine, playing, still }: ScopeProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const g = canvas?.getContext("2d");
    if (!canvas || !g) return undefined;

    let size = { w: 0, h: 0 };
    let colors = { line: "", grid: "" };
    let buffer: Float32Array<ArrayBuffer> | null = null;
    let frame = 0;

    const readColors = () => {
      const style = getComputedStyle(canvas);
      colors = {
        line: style.getPropertyValue("--vesper-color-icon-brand-mint").trim(),
        grid: style.getPropertyValue("--vesper-color-tint-neutral-300").trim(),
      };
    };

    const draw = (live: boolean) => {
      const { w, h } = size;
      if (!w || !h) return;
      const dpr = window.devicePixelRatio || 1;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);

      g.strokeStyle = colors.grid;
      g.lineWidth = 1;
      g.beginPath();
      for (let i = 0; i <= 8; i++) {
        const x = Math.round((i * w) / 8) + 0.5;
        g.moveTo(x, 0);
        g.lineTo(x, h);
      }
      g.moveTo(0, Math.round(h / 2) + 0.5);
      g.lineTo(w, Math.round(h / 2) + 0.5);
      g.stroke();

      g.strokeStyle = colors.line;
      g.lineWidth = 2;
      g.lineJoin = "round";
      g.beginPath();
      const analyser = engine.analyser;
      if (live && analyser) {
        if (!buffer || buffer.length !== analyser.fftSize)
          buffer = new Float32Array(analyser.fftSize);
        analyser.getFloatTimeDomainData(buffer);
        const n = buffer.length;
        for (let i = 0; i < n; i++) {
          const x = (i / (n - 1)) * w;
          const y = h / 2 - buffer[i] * (h / 2) * 0.9;
          if (i === 0) g.moveTo(x, y);
          else g.lineTo(x, y);
        }
      } else {
        g.moveTo(0, h / 2);
        g.lineTo(w, h / 2);
      }
      g.stroke();
    };

    const live = playing && !still;
    const redraw = () => {
      if (!live) draw(false);
    };

    const resize = new ResizeObserver(([entry]) => {
      const dpr = window.devicePixelRatio || 1;
      // `size` is declared inside this effect, so its observers can reassign it
      // oxlint-disable-next-line react/immutability
      size = { w: entry.contentRect.width, h: entry.contentRect.height };
      canvas.width = Math.round(size.w * dpr);
      canvas.height = Math.round(size.h * dpr);
      redraw();
    });
    resize.observe(canvas);

    // theme changes swap the token values
    const theme = new MutationObserver(() => {
      readColors();
      redraw();
    });
    theme.observe(document.documentElement, {
      attributeFilter: ["data-vesper-theme"],
    });
    const scheme = window.matchMedia("(prefers-color-scheme: dark)");
    const onScheme = () => {
      readColors();
      redraw();
    };
    scheme.addEventListener("change", onScheme);

    readColors();
    if (live) {
      const loop = () => {
        draw(true);
        frame = requestAnimationFrame(loop);
      };
      frame = requestAnimationFrame(loop);
    } else {
      redraw();
    }

    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      theme.disconnect();
      scheme.removeEventListener("change", onScheme);
    };
  }, [engine, playing, still]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 block h-full w-full"
      aria-hidden="true"
    />
  );
}
