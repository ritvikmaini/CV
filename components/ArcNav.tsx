"use client";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence, useTransform, type MotionValue } from "framer-motion";
import { placer, sizeCss, sizePx, travelPerItem, type ArcGeometry, type ArcPlace, type FontSize } from "./arc-motion";

// useLayoutEffect on the client, useEffect on the server (avoids the SSR
// warning while still measuring before paint in the browser).
const useIsoLayout = typeof window !== "undefined" ? useLayoutEffect : useEffect;

interface ArcItem {
  label: string;
  subtitle?: string;
  slug?: string;
}

export interface ArcNavProps {
  items: ArcItem[];
  /** Where the arc is (see useArcScroll): it follows a finger or a trackpad between items. */
  pos: MotionValue<number>;
  /** The item the arc rests on. */
  activeIndex: number;
  /** Told the px one item's move takes, while this arc is the one on screen (a finger's drag is measured against it). */
  onTravel: (px: number) => void;
  onSelect: (i: number) => void;
  /** Keyboard focus landed on item `i`: bring it to the front. */
  onFocusItem: (i: number) => void;
  arcKey: string;
  variant: "section" | "project" | "experience";
}

// Projects — larger; titles are 2–6 words, no subtitle
const PROJECT_FONT_SIZES: FontSize[] = [[1.75, 4, 5], [1.5, 3.5, 4], [1.25, 2.75, 3.5], [1, 2, 3], [0.875, 1.5, 2.5]];

// Top-level sections — single short words, so the headline can run bigger
// than the entry lists for a stronger "home" feel.
const SECTION_FONT_SIZES: FontSize[] = [[2.25, 5, 6], [1.75, 4, 4.75], [1.5, 3, 3.75], [1.25, 2.25, 3.25], [1, 1.75, 2.75]];

// Minimum breathing room (in vh) kept between an item's edge and its
// neighbour once height-aware spacing kicks in.
const GAP_VH = 2;

// On a window taller than it is wide (a portrait tablet), titles size by its
// height (see sizePx) and the cascade's step stops growing with it: never
// more than this many active-title heights, so a tall window doesn't strand
// small titles a third of a screen apart. On a landscape window the vh step
// is the smaller, so laptops and monitors keep their spacing exactly.
const TALL = 0.85;
const STEP_PER_TITLE = 3.3;

export default function ArcNav({ items, pos, activeIndex, onTravel, onSelect, onFocusItem, arcKey, variant }: ArcNavProps) {
  const sizes = variant === "section" ? SECTION_FONT_SIZES : PROJECT_FONT_SIZES;
  const baseStepVh = variant === "project" ? 24 : 26;

  // Every item is drawn at the active size and scaled down with its distance
  // from the active one, so it can grow and shrink smoothly as the arc moves.
  // Measuring each one at that size lets the cascade space by real rendered
  // height (multi-line titles + a company line) instead of a fixed step —
  // that's what stops a tall item from overlapping the one below it.
  const containerRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [box, setBox] = useState({ heights: [] as number[], vh: 0, vw: 0 });

  // State only changes when a value actually changes, so this is safe to call often.
  const measure = useCallback(() => {
    const heights = itemRefs.current.slice(0, items.length).map((el) => el?.offsetHeight ?? 0);
    const vh = containerRef.current?.clientHeight ?? 0;
    const vw = window.innerWidth;
    setBox((prev) =>
      prev.vh === vh && prev.vw === vw && prev.heights.length === heights.length && prev.heights.every((h, i) => h === heights[i])
        ? prev
        : { heights, vh, vw },
    );
  }, [items.length]);

  useIsoLayout(() => { measure(); }, [measure, arcKey]);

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

  const geometry = useMemo<ArcGeometry>(() => {
    const vh = box.vh || 800;
    const vw = box.vw || 1280;
    const n = items.length;
    const denom = Math.max(n - 1, 1);
    const px = sizes.map((s) => sizePx(s, vw, vh, TALL));
    const step = Math.min((baseStepVh / 100) * vh, STEP_PER_TITLE * px[0]);
    // Variable anchor: the active item's top edge drifts from above-centre
    // (first item) to below-centre (last), so the cascade always fills the
    // viewport instead of leaving one half empty at the ends. ±15vh at the
    // full step; it shrinks with the step on a tall window.
    const drift = (15 / baseStepVh) * step;
    return {
      heights: items.map((_, i) => box.heights[i] ?? 0),
      sizes: px,
      step,
      gap: (GAP_VH / 100) * vh,
      anchor: (k) => -drift + 2 * drift * (k / denom),
    };
  }, [box, items, sizes, baseStepVh]);

  // While this arc is the one on screen, a finger's drag is measured against its spacing.
  useEffect(() => {
    if (box.vh > 0) onTravel(travelPerItem(geometry));
  }, [box.vh, geometry, onTravel]);

  // One layout per frame, shared by every item.
  const place = useMemo(() => placer(geometry), [geometry]);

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
          {items.map((item, i) => (
            <Item
              key={item.slug ?? item.label}
              item={item}
              i={i}
              pos={pos}
              place={place}
              active={i === activeIndex}
              titleSize={sizeCss(sizes[0], TALL)}
              subtitleSize={sizeCss(sizes[2], TALL)}
              buttonRef={(el) => { itemRefs.current[i] = el; }}
              onSelect={onSelect}
              onFocusItem={onFocusItem}
            />
          ))}
        </motion.div>
      </AnimatePresence>
    </motion.div>
  );
}

function Item({
  item, i, pos, place, active, titleSize, subtitleSize, buttonRef, onSelect, onFocusItem,
}: {
  item: ArcItem;
  i: number;
  pos: MotionValue<number>;
  place: (p: number) => ArcPlace[];
  active: boolean;
  titleSize: string;
  subtitleSize: string;
  buttonRef: (el: HTMLButtonElement | null) => void;
  onSelect: (i: number) => void;
  onFocusItem: (i: number) => void;
}) {
  const y = useTransform(pos, (p) => place(p)[i]?.y ?? 0);
  const scale = useTransform(pos, (p) => place(p)[i]?.scale ?? 1);
  const dim = useTransform(pos, (p) => place(p)[i]?.dim ?? 1);

  return (
    <motion.button
      ref={buttonRef}
      className="arc-item group absolute cursor-pointer text-right pointer-events-auto"
      data-pond-dim
      aria-current={active ? "true" : undefined}
      style={{
        right: "clamp(2.5rem, 5vw, 8rem)",
        top: "50%",
        transformOrigin: "right center",
        maxWidth: "62vw",
        y,
        scale,
        "--arc-dim": dim,
      } as never}
      onClick={() => onSelect(i)}
      onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) onFocusItem(i); }}
    >
      {/* Title / role */}
      <span
        className="arc-title font-display font-black uppercase italic tracking-tighter leading-[0.85] block pr-[0.15em] break-words"
        style={{ fontSize: titleSize }}
      >
        {item.label}
      </span>

      {/* Company / subtitle */}
      {item.subtitle && (
        <span
          className="arc-subtitle font-display font-black uppercase italic tracking-tighter leading-[0.85] block pr-[0.15em] break-words"
          style={{ fontSize: subtitleSize }}
        >
          {item.subtitle}
        </span>
      )}

      {/* The orange rule drawn under a hovered item. */}
      <span aria-hidden className="arc-rule block h-[3px] bg-accent mt-1" />
    </motion.button>
  );
}
