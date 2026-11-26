"use client";
// A project's ASCII cover (see ascii-covers.ts): a still composition that
// plays its small animation on its own when it's the one you're looking at.
// Only one cover plays at a time: whichever shows the most screen area, and
// of two showing the same, the lower one. The rest hold their still. The text
// scales with the card's width, so the grid always fills it edge to edge.
import { useEffect, useMemo, useRef, useState } from "react";
import type { ProjectEntry } from "@/lib/content";
import { COLS, drawCover, type Tone } from "./ascii-covers";

const TONES: Record<Tone, string> = {
  0: "",
  1: "text-ink/15",
  2: "text-ink/30",
  3: "text-ink/55",
  4: "text-ink/85",
  5: "text-accent",
};
/** Frames per second while playing: enough to read as motion, calm enough to stay a picture. */
const FPS = 12;
/** Below this share of itself on screen, even the most visible cover stays still. */
const MIN_SHOWN = 0.25;

// ── one cover plays at a time ─────────────────────────────────────

type Cover = { el: HTMLElement; area: number; shown: number; play: (on: boolean) => void };
const covers = new Set<Cover>();
let nowPlaying: Cover | null = null;

/** Pick the cover to play: the most screen area; a tie (within 2%) goes to the one lower on the page. */
function elect() {
  let best: Cover | null = null;
  for (const c of covers) {
    if (c.area <= 0) continue;
    if (!best) {
      best = c;
      continue;
    }
    const tie = Math.abs(c.area - best.area) <= Math.max(c.area, best.area) * 0.02;
    const below = (best.el.compareDocumentPosition(c.el) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    if (tie ? below : c.area > best.area) best = c;
  }
  if (best && best.shown < MIN_SHOWN) best = null;
  if (best === nowPlaying) return;
  nowPlaying?.play(false);
  best?.play(true);
  nowPlaying = best;
}

// Fine-grained thresholds, so the choice follows the scroll smoothly.
const THRESHOLDS = Array.from({ length: 21 }, (_, i) => i / 20);

export default function AsciiCover({ project }: { project: ProjectEntry }) {
  const [t, setT] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const [isPlaying, setPlaying] = useState(false);

  // Report how much of this cover is on screen, and let the covers elect the one that plays.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const me: Cover = { el, area: 0, shown: 0, play: setPlaying };
    covers.add(me);
    const io = new IntersectionObserver(
      ([e]) => {
        me.area = e.intersectionRect.width * e.intersectionRect.height;
        me.shown = e.intersectionRatio;
        elect();
      },
      { threshold: THRESHOLDS },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      covers.delete(me);
      if (nowPlaying === me) nowPlaying = null;
      elect();
    };
  }, []);

  useEffect(() => {
    if (!isPlaying || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let last = 0;
    const start = performance.now();
    const tick = (now: number) => {
      if (now - last > 1000 / FPS) {
        last = now;
        // A frame's timestamp can predate `start` by a hair; motifs index by time, so never go below 0.
        setT(Math.max(0, (now - start) / 1000));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying]);

  // Not playing: the still composition, whatever time the last play reached.
  const frame = isPlaying ? t : null;
  const rows = useMemo(() => drawCover(project, frame), [project, frame]);

  return (
    <div ref={box} className="relative w-full overflow-hidden rounded-xl bg-ink/[0.035]" style={{ containerType: "inline-size" }}>
      <pre
        aria-hidden
        className="select-none font-mono leading-[1.15]"
        // COLS glyphs at 0.6em each span the full width.
        // No ligatures: the font would fuse "|-" and "-|" into box-drawing glyphs.
        style={{ fontSize: `calc(100cqw / ${COLS * 0.6})`, letterSpacing: 0, fontVariantLigatures: "none" }}
      >
        {rows.map((row, y) => (
          <div key={y}>
            {row.map((r, i) =>
              r.tone === 0 ? r.text : <span key={i} className={TONES[r.tone]}>{r.text}</span>,
            )}
          </div>
        ))}
      </pre>
    </div>
  );
}
