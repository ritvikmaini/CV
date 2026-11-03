"use client";
// The ASCII shark pond: a full-bleed canvas behind the page. Its colours come
// from the theme tokens in globals.css (--bg, --ink, --accent, --accent-deep,
// --pond-food), so the pond and the page can never disagree.
//
// Mark page content with `data-pond-avoid` (sharks swim around it and fade
// beneath it) or `data-pond-dim` (they swim straight under, faded). A click on
// open water throws food; clicks on links/buttons never do, and
// `data-pond-ignore` exempts anything else.
import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import { OceanEngine, type PondStats } from "./engine";
import type { PondPalette, Rgb } from "./renderer";
import type { SharkKind, SharkSpec } from "./world";

export type { PondStats };
export type PondHandle = { surge: (dir: number, strength?: number) => void };

function parseColor(value: string): Rgb {
  const v = value.trim();
  if (v.startsWith("#")) {
    const hex = v.length === 4 ? v.slice(1).replace(/./g, (c) => c + c) : v.slice(1, 7);
    const n = parseInt(hex, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const m = v.match(/[\d.]+/g);
  return m ? [Number(m[0]), Number(m[1]), Number(m[2])] : [0, 0, 0];
}

/**
 * Read the live theme tokens off <html>. The light flag comes from the same
 * attribute as the colours, never from props, so the two can't disagree for a
 * frame during hydration.
 */
function readPalette(): PondPalette {
  const css = getComputedStyle(document.documentElement);
  const token = (name: string) => css.getPropertyValue(name);
  return {
    light: document.documentElement.dataset.theme === "light",
    bg: parseColor(token("--bg")),
    ink: parseColor(token("--ink")),
    accent: [parseColor(token("--accent")), parseColor(token("--accent-deep"))],
    food: parseColor(token("--pond-food") || token("--accent")),
  };
}

const ADULTS: SharkKind[] = ["classic", "hammerhead", "tiger", "mako", "classic", "greathammer"];

/**
 * How many sharks a pond of this size holds, by its area in either
 * orientation (so a phone turned sideways keeps a phone's count):
 *
 *   phone       (< 0.5 MP)  a classic, a hammerhead, a young classic + the orca = 4
 *   tablet      (< 1 MP)    3 sharks + 1 young + the orca       = 5
 *   laptop      (< 1.6 MP)  4 sharks + 1 young + the orca       = 6
 *   large       (< 2.2 MP)  5 sharks + 1 young + the orca       = 7
 *   very large              5 sharks + 2 young + the orca       = 8
 *
 * Grown sharks run close to full length (the first is the biggest); young
 * ones keep to the deep, dim water. Called again on every resize: the pond
 * sends extras off the screen and brings newcomers in to match.
 */
export function defaultSharks(width: number, height: number): SharkSpec[] {
  const mp = (width * height) / 1e6;
  // A phone's pond is a small, calm family.
  if (mp < 0.5) {
    return [
      { kind: "classic", size: 1 },
      { kind: "hammerhead", size: 0.88 },
      { kind: "orca", size: 0.96 },
      { kind: "classic", size: 0.46, young: true },
    ];
  }
  const grown = mp < 1.6 ? (mp < 1 ? 3 : 4) : 5;
  const young = mp < 2.2 ? 1 : 2;
  return [
    ...ADULTS.slice(0, grown).map((kind, i) => ({ kind, size: i === 0 ? 1 : 0.86 + ((i * 0.37) % 1) * 0.14 })),
    { kind: "orca" as const, size: 0.96 },
    ...(["classic", "hammerhead"] as const).slice(0, young).map((kind, i) => ({ kind, size: 0.46 - i * 0.04, young: true })),
  ];
}

/** `?sharks=thresher,hammerhead` overrides the roster: first is biggest, the rest step down. */
function sharksFromUrl(): SharkSpec[] | undefined {
  const kinds = new URLSearchParams(window.location.search).get("sharks")?.split(",").filter(Boolean);
  return kinds?.length ? kinds.map((kind, i) => ({ kind: kind as SharkKind, size: 1 - i * 0.1 })) : undefined;
}

type SharkPondProps = {
  theme: "dark" | "light";
  /** Stop the loop (e.g. while an overlay covers the page); the last frame stays. */
  paused?: boolean;
  sharks?: SharkSpec[];
  className?: string;
  onStats?: (stats: PondStats) => void;
  ref?: Ref<PondHandle>;
};

export default function SharkPond({ theme, paused = false, sharks, className, onStats, ref }: SharkPondProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<OceanEngine | null>(null);
  // Read through refs so a new callback or a re-render never tears the pond down.
  const onStatsRef = useRef(onStats);
  const pausedRef = useRef(paused);
  useEffect(() => {
    onStatsRef.current = onStats;
    pausedRef.current = paused;
  });

  useImperativeHandle(ref, () => ({ surge: (dir, strength) => engineRef.current?.surge(dir, strength) }), []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // A roster given (a prop, or ?sharks=) stays fixed; otherwise it follows the window's size.
    const roster = sharks ?? sharksFromUrl() ?? defaultSharks;
    const engine = new OceanEngine(canvas, readPalette(), roster, (s) => onStatsRef.current?.(s));
    engine.setPaused(pausedRef.current);
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
    // The roster is fixed for the life of the canvas.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    engineRef.current?.setPalette(readPalette());
  }, [theme]);

  useEffect(() => {
    engineRef.current?.setPaused(paused);
  }, [paused]);

  return <canvas ref={canvasRef} aria-hidden="true" className={`pointer-events-none font-mono ${className ?? ""}`} />;
}
