"use client";
// PROTOTYPE — terminal skin of the desktop arc. Same positioning engine as
// components/ArcNav.tsx (variable anchor + height-aware spacing, copied
// verbatim); only the typography changes: monospace, lowercase, a prompt
// caret on the active item, and section names as paths — a trailing slash
// marks a section that drills in (experience/, projects/).
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

// useLayoutEffect on the client, useEffect on the server (avoids the SSR
// warning while still measuring before paint in the browser).
const useIsoLayout = typeof window !== "undefined" ? useLayoutEffect : useEffect;

import type { ArcNavProps } from "@/components/ArcNav";

// Monospace runs ~30% wider than the italic display face, so every step of
// the cascade is scaled down to keep long titles inside the same column.
const PROJECT_FONT_SIZES = [
  "clamp(1.35rem, 2.9vw, 3.6rem)",
  "clamp(1.1rem, 2.3vw, 2.8rem)",
  "clamp(0.95rem, 1.8vw, 2.25rem)",
  "clamp(0.85rem, 1.4vw, 1.8rem)",
  "clamp(0.8rem, 1.1vw, 1.5rem)",
];

const SECTION_FONT_SIZES = [
  "clamp(1.9rem, 4.2vw, 5rem)",
  "clamp(1.45rem, 3.2vw, 3.8rem)",
  "clamp(1.2rem, 2.4vw, 2.9rem)",
  "clamp(1rem, 1.8vw, 2.4rem)",
  "clamp(0.9rem, 1.4vw, 2rem)",
];

const BRANCHES = new Set(["experience", "projects"]);

// Minimum breathing room (in vh) kept between an item's edge and its
// neighbour once height-aware spacing kicks in.
const GAP_VH = 2;

export default function TermArc({ items, activeIndex, onSelect, arcKey, variant }: ArcNavProps) {
  const sizes = variant === "section" ? SECTION_FONT_SIZES : PROJECT_FONT_SIZES;
  const baseStepVh = variant === "project" ? 24 : 26;

  // Measure each item so the cascade can space by real rendered height
  // (multi-line titles + a company line) instead of a fixed step — that's
  // what stops a tall item from overlapping the one below it.
  const containerRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [heights, setHeights] = useState<number[]>([]);
  const [vh, setVh] = useState(0);

  // Read every item's rendered height (multi-line title + subtitle) and the
  // container height. State only changes when a value actually changes, so
  // this is safe to call on every render without looping.
  const measure = useCallback(() => {
    const next = itemRefs.current.map((el) => el?.offsetHeight ?? 0);
    setHeights((prev) =>
      prev.length === next.length && prev.every((h, i) => h === next[i]) ? prev : next
    );
    const v = containerRef.current?.clientHeight ?? window.innerHeight;
    setVh((prev) => (prev === v ? prev : v));
  }, []);

  // Re-measure *before paint* whenever the active item changes — every item's
  // font size (and therefore height) changes with it, so the overlap walk
  // below always runs on current heights. This is what guarantees no item
  // ever overlaps its neighbour, at any title length, line count, or zoom.
  useIsoLayout(() => { measure(); }, [measure, activeIndex, arcKey, items.length]);

  // Track external size changes: viewport resize, browser zoom, late font load.
  useEffect(() => {
    const ro = new ResizeObserver(() => measure());
    itemRefs.current.forEach((el) => el && ro.observe(el));
    if (containerRef.current) ro.observe(containerRef.current);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [measure, arcKey]);

  // Variable anchor: the active item's top edge drifts from above-centre
  // (first item) to below-centre (last), so the cascade always fills the
  // viewport instead of leaving one half empty at the ends.
  const n = items.length;
  const denom = Math.max(n - 1, 1);
  const anchorVh = -15 + 30 * (activeIndex / denom);
  const heightVh = (i: number) => (vh > 0 ? ((heights[i] ?? 0) / vh) * 100 : 0);

  // Walk outward from the active item, expanding the step only where a
  // neighbour is tall enough that the base step would overlap it.
  const topEdges = new Array<number>(n);
  topEdges[activeIndex] = anchorVh;
  for (let i = activeIndex + 1; i < n; i++) {
    topEdges[i] = topEdges[i - 1] + Math.max(baseStepVh, heightVh(i - 1) + GAP_VH);
  }
  for (let i = activeIndex - 1; i >= 0; i--) {
    topEdges[i] = topEdges[i + 1] - Math.max(baseStepVh, heightVh(i) + GAP_VH);
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 1, delay: 0.5 }}
      className="fixed inset-0 z-30 hidden md:flex items-center overflow-hidden pointer-events-none"
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={arcKey}
          ref={containerRef}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.3, ease: "easeInOut" }}
          className="relative w-full h-full overflow-hidden"
        >
          {items.map((item, i) => {
            const dist         = i - activeIndex;
            const absDist      = Math.abs(dist);
            const titleSize    = sizes[Math.min(absDist, sizes.length - 1)];
            const subtitleSize = sizes[Math.min(absDist + 2, sizes.length - 1)];
            const yOffset      = topEdges[i];
            const opacity      = absDist > 5 ? 0 : 1;
            const isActive     = i === activeIndex;

            return (
              <motion.button
                key={item.slug ?? item.label}
                ref={(el) => { itemRefs.current[i] = el; }}
                className="arc-item group absolute text-right pointer-events-auto"
                data-pond-dim
                style={{
                  right: "clamp(2.5rem, 5vw, 8rem)",
                  top: "50%",
                  transformOrigin: "right center",
                  maxWidth: "62vw",
                }}
                initial={false}
                animate={{ opacity, y: `${yOffset}vh`, x: 0, rotate: 0 }}
                transition={{ type: "spring", stiffness: 220, damping: 18, mass: 1 }}
                onClick={() => onSelect(i)}
              >
                {/* Title — a path at the top level, the entry title inside a branch */}
                <span
                  className={`font-mono lowercase tracking-tight leading-[1.05] block transition-colors duration-300 break-words ${
                    isActive ? "text-ink font-semibold" : "text-ink/35 font-normal group-hover:text-ink/70"
                  }`}
                  style={{ fontSize: titleSize }}
                >
                  {isActive && <span className="text-accent" style={{ marginRight: "0.32em" }}>&gt;</span>}
                  {item.label.toLowerCase()}
                  {variant === "section" && item.slug && BRANCHES.has(item.slug) && (
                    <span className={isActive ? "text-accent" : ""}>/</span>
                  )}
                  {isActive && (
                    <span
                      aria-hidden
                      className="caret-blink ml-[0.12em] inline-block h-[0.82em] w-[0.5em] translate-y-[0.08em] bg-accent"
                    />
                  )}
                </span>

                {/* Company, as an @-handle */}
                {item.subtitle && (
                  <span
                    className={`font-mono lowercase leading-[1.1] block transition-colors duration-300 break-words ${
                      isActive ? "text-ink/55" : "text-ink/25 group-hover:text-ink/40"
                    }`}
                    style={{ fontSize: subtitleSize, marginTop: "0.15em" }}
                  >
                    @ {item.subtitle.toLowerCase()}
                  </span>
                )}

                <motion.div
                  className="h-[2px] bg-accent mt-1 origin-right"
                  initial={{ scaleX: 0 }}
                  whileHover={{ scaleX: 1 }}
                  transition={{ duration: 0.2 }}
                />
              </motion.button>
            );
          })}
        </motion.div>
      </AnimatePresence>
    </motion.div>
  );
}
