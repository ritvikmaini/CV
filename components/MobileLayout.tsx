"use client";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence, useTransform, type MotionValue } from "framer-motion";
import { profile } from "@/lib/content";
import LinkRow from "./LinkRow";
import { placer, sizeCss, sizePx, travelPerItem, type ArcGeometry, type ArcPlace, type FontSize } from "./arc-motion";

// useLayoutEffect on the client, useEffect on the server (avoids the SSR
// warning while still measuring before paint in the browser).
const useIsoLayout = typeof window !== "undefined" ? useLayoutEffect : useEffect;

type ArcView = "sections" | "experience" | "projects";

interface ArcItem {
  label: string;
  subtitle?: string;
  slug?: string;
}

export interface MobileLayoutProps {
  items: ArcItem[];
  /** Where the arc is (see useArcScroll): it follows the finger between items. */
  pos: MotionValue<number>;
  /** The item the arc rests on. */
  activeIndex: number;
  /** Told the px one item's move takes, while this arc is the one on screen (a finger's drag is measured against it). */
  onTravel: (px: number) => void;
  arcView: ArcView;
  arcKey: string;
  showNav: boolean;
  onSelect: (i: number) => void;
  onFocusItem: (i: number) => void;
  onHome: () => void;
  onAbout: () => void;
  onNavigate: (section: string) => void;
}

// Role and location live on the About page, as on desktop.
const NAME     = profile.name;

// Mobile favours a strong active item over a long cascade: the focused
// entry is display-sized, the rest collapse to one calm, legible menu size
// (entry titles can be long, so the non-active step is kept compact to stay
// readable and avoid edge-to-edge bleed on a narrow screen).
const FONT_SIZES: FontSize[] = [[1.75, 8.5, 2.4], [1.15, 5, 1.45], [1.05, 4.5, 1.35], [1, 4, 1.25], [0.95, 3.8, 1.2]];

// Top-level sections are single words, so the active one can run larger.
const SECTION_FONT_SIZES: FontSize[] = [[2.25, 11, 3], [1.3, 6, 1.7], [1.2, 5.2, 1.55], [1.1, 4.6, 1.4], [1.05, 4.2, 1.3]];

// The cascade, as fractions of the zone between the name and the links bar:
// the resting step between items, the least gap between neighbours, and where
// the active item's middle sits: above the zone's middle on the first item,
// below it on the last. That drift is smaller than the step, so a drag moves
// the whole list with the finger, as on desktop, while the list stays in the
// zone, the far ends fading at its edges.
const STEP = 0.19;
const GAP = 0.02;
const FIRST_AT = -0.22;
const LAST_AT = 0.12;
/** A finger drag never takes less than this (px) per item, however tight the cascade. */
const MIN_TRAVEL = 48;

// Moving between sections is the page nav's job (SiteChrome, across the top);
// while it shows (drilled into a branch) the name block steps down to clear it.
export default function MobileLayout({
  items, pos, activeIndex, onTravel, arcView, arcKey, showNav,
  onSelect, onFocusItem, onHome,
}: MobileLayoutProps) {
  const isSections = arcView === "sections";
  const scale      = isSections ? SECTION_FONT_SIZES : FONT_SIZES;

  // Every item is drawn at the active size and scaled down with its distance
  // from the active one, so it grows and shrinks smoothly under the finger.
  // Measuring each at that size spaces the cascade by real rendered height
  // (multi-line title + company) instead of a fixed step, preventing overlap.
  const zoneRef  = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [box, setBox] = useState({ heights: [] as number[], zone: 0, vw: 0 });

  // State only changes when a value actually changes, so this is safe to call often.
  const measure = useCallback(() => {
    const heights = itemRefs.current.slice(0, items.length).map((el) => el?.offsetHeight ?? 0);
    const zone = zoneRef.current?.clientHeight ?? 0;
    const vw = window.innerWidth;
    setBox((prev) =>
      prev.zone === zone && prev.vw === vw && prev.heights.length === heights.length && prev.heights.every((h, i) => h === heights[i])
        ? prev
        : { heights, zone, vw },
    );
  }, [items.length]);

  useIsoLayout(() => { measure(); }, [measure, arcKey]);

  // Track external size changes: viewport resize, browser zoom, late font load.
  useEffect(() => {
    const ro = new ResizeObserver(() => measure());
    itemRefs.current.forEach((el) => el && ro.observe(el));
    if (zoneRef.current) ro.observe(zoneRef.current);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [measure, arcKey]);

  const geometry = useMemo<ArcGeometry>(() => {
    const zone = box.zone || 560;
    const vw = box.vw || 390;
    const n = items.length;
    const denom = Math.max(n - 1, 1);
    const heights = items.map((_, i) => box.heights[i] ?? 0);
    return {
      heights,
      sizes: scale.map((s) => sizePx(s, vw, zone)),
      step: STEP * zone,
      gap: GAP * zone,
      // Variable anchor: the active item's middle drifts from above the zone's
      // middle (first item) to below it (last), keeping the zone filled.
      anchor: (k) => (FIRST_AT + (LAST_AT - FIRST_AT) * (k / denom)) * zone - heights[k] / 2,
    };
  }, [box, items, scale]);

  // While this arc is the one on screen, a finger's drag is measured against its spacing.
  useEffect(() => {
    if (box.zone > 0) onTravel(Math.max(MIN_TRAVEL, travelPerItem(geometry)));
  }, [box.zone, geometry, onTravel]);

  // One layout per frame, shared by every item.
  const place = useMemo(() => placer(geometry), [geometry]);

  return (
    <div
      className="fixed inset-0 md:hidden flex flex-col z-20 overflow-hidden"
      // Let our touchmove handler fully own the gesture (no browser
      // pan/overscroll fighting the live drag); taps still fire.
      style={{ touchAction: "none" }}
    >

      {/* ── Top info section ── */}
      <motion.div
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, delay: 0.3, ease: [0.25, 0.46, 0.45, 0.94] }}
        className="flex flex-col items-center text-center shrink-0"
        data-pond-avoid
        style={{
          // Respect notch / Dynamic Island on iOS, and clear the page nav when it shows
          paddingTop: showNav
            ? "max(4.25rem, calc(env(safe-area-inset-top) + 2.75rem))"
            : "max(2.75rem, calc(env(safe-area-inset-top) + 1rem))",
          transition: "padding-top 0.3s ease",
          paddingLeft: "clamp(1.25rem, 6vw, 2rem)",
          paddingRight: "clamp(1.25rem, 6vw, 2rem)",
          paddingBottom: "1.25rem",
        }}
      >
        {/* ── Identity block: the name, which is the home button ── */}
        <h1
          data-pond-ignore
          onClick={onHome}
          className="font-display font-black text-ink leading-[0.85] tracking-tighter uppercase cursor-pointer active:opacity-80 transition-opacity"
          style={{ fontSize: "clamp(2.5rem, 11vw, 3.75rem)" }}
        >
          {NAME.split(" ").map((word, i) => (
            <div key={i}>{word}</div>
          ))}
        </h1>

      </motion.div>

      {/* ── Arc items ── */}
      <AnimatePresence mode="wait">
        <motion.div
          key={arcKey}
          ref={zoneRef}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.3 }}
          className="flex-1 relative overflow-hidden"
          style={{
            // Faded titles drop to 55% (the company line from 50% to 35%).
            "--arc-fade": "45%",
            "--arc-sub-fade": "15%",
            // Soft fade at the top/bottom so items entering & leaving the zone
            // read as intentional rather than abruptly clipped.
            maskImage:
              "linear-gradient(to bottom, transparent 0%, black 12%, black 86%, transparent 100%)",
            WebkitMaskImage:
              "linear-gradient(to bottom, transparent 0%, black 12%, black 86%, transparent 100%)",
          } as never}
        >
          {items.map((item, i) => (
            <Item
              key={item.slug ?? item.label}
              item={item}
              i={i}
              pos={pos}
              place={place}
              active={i === activeIndex}
              titleSize={sizeCss(scale[0])}
              subtitleSize={sizeCss(scale[2])}
              buttonRef={(el) => { itemRefs.current[i] = el; }}
              onSelect={onSelect}
              onFocusItem={onFocusItem}
            />
          ))}
        </motion.div>
      </AnimatePresence>

      {/* ── Links bar — pinned to the bottom, divided from the arc ── */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, delay: 0.4, ease: [0.25, 0.46, 0.45, 0.94] }}
        className="shrink-0 flex items-center flex-wrap justify-center border-t border-ink/10"
        data-pond-avoid
        style={{
          gap: "0.625rem",
          paddingTop: "1rem",
          paddingLeft: "clamp(1.25rem, 6vw, 2rem)",
          paddingRight: "clamp(1.25rem, 6vw, 2rem)",
          // Respect the iOS home indicator
          paddingBottom: "max(1rem, calc(env(safe-area-inset-bottom) + 0.5rem))",
        }}
      >
        <LinkRow compact />
      </motion.div>
    </div>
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
      className="arc-item absolute group cursor-pointer text-center"
      data-pond-dim
      aria-current={active ? "true" : undefined}
      style={{ top: "50%", left: "6vw", right: "6vw", paddingTop: "0.45rem", paddingBottom: "0.45rem", y, scale, "--arc-dim": dim } as never}
      onClick={() => onSelect(i)}
      onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) onFocusItem(i); }}
    >
      <span
        className="arc-title font-display font-black uppercase italic tracking-tighter leading-[0.85] block break-words"
        style={{ fontSize: titleSize }}
      >
        {item.label}
      </span>
      {/* Company line — always shown, slightly lighter than the
          title. Its height is measured, so the overlap-prevention
          walk accounts for it on every item. */}
      {item.subtitle && (
        <span
          className="arc-subtitle font-display font-black uppercase italic tracking-tighter leading-[0.85] block break-words"
          style={{ fontSize: subtitleSize, marginTop: "0.1rem" }}
        >
          {item.subtitle}
        </span>
      )}
    </motion.button>
  );
}
