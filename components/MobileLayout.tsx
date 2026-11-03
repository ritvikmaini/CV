"use client";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence, useTransform, type MotionValue } from "framer-motion";
import { profile } from "@/lib/content";
import CurveSwitch, { useCurvePreset } from "./CurveSwitch";
import LinkRow from "./LinkRow";
import { CURVES, placer, sizeCss, sizePx, travelPerItem, type ArcGeometry, type ArcPlace, type CurvePreset, type FontSize } from "./arc-motion";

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
/** The name as a screen reader should say it (content stores it in capitals). */
const SPOKEN_NAME = NAME.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
/** The ease of every fade on the phone home screen: quick to start, long to settle. */
const CALM = [0.16, 1, 0.3, 1] as const;

// Mobile favours a strong active item over a long cascade: the focused
// entry is display-sized, the rest collapse to one calm, legible menu size
// (entry titles can be long, so the non-active step is kept compact to stay
// readable and avoid edge-to-edge bleed on a narrow screen).
const FONT_SIZES: FontSize[] = [[1.75, 8.5, 2.4], [1.15, 5, 1.45], [1.05, 4.5, 1.35], [1, 4, 1.25], [0.95, 3.8, 1.2]];

// Top-level sections are single words; the active one is large but leaves the
// curve room to bend.
const SECTION_FONT_SIZES: FontSize[] = [[2, 9.5, 2.6], [1.3, 6, 1.7], [1.2, 5.2, 1.55], [1.1, 4.6, 1.4], [1.05, 4.2, 1.3]];

// The cascade, as fractions of the zone between the name and the links bar:
// the resting step between items, the least gap between neighbours, and where
// the active item's middle sits: above the zone's middle on the first item,
// below it on the last. That drift is smaller than the step, so a drag moves
// the whole list with the finger, as on desktop, while the list stays in the
// zone, the far ends fading at its edges.
const STEP = 0.19;
const GAP = 0.02;
const FIRST_AT = -0.26;
const LAST_AT = 0.12;
/** A finger drag never takes less than this (px) per item, however tight the cascade. */
const MIN_TRAVEL = 48;

// The arc rides a curve whose hub sits off the right edge. Items keep their
// right edge on the rim: at the crest (where the active item rests) the rim
// reaches the preset's share of the screen's width into the screen; it bends
// back to the right margin RIM_SPAN of the zone's height above and below.
/** The curve the site ships with: change this one word to switch. */
const CURVE: CurvePreset = "softer";
const RIM_SPAN = 0.4;
/** The right margin the items' right edges keep, px. */
const MARGIN = 22;

/** How far the rim reaches in from the right margin, `dy` px above or below the crest. */
function rim(dy: number, bulge: number, span: number) {
  const r = (span * span + bulge * bulge) / (2 * bulge);
  return Math.max(0, Math.sqrt(Math.max(0, r * r - dy * dy)) - (r - bulge));
}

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
  const [box, setBox] = useState({ heights: [] as number[], widths: [] as number[], zone: 0, vw: 0 });
  const preset = useCurvePreset(CURVE);

  // State only changes when a value actually changes, so this is safe to call often.
  const measure = useCallback(() => {
    const els = itemRefs.current.slice(0, items.length);
    const heights = els.map((el) => el?.offsetHeight ?? 0);
    const widths = els.map((el) => el?.offsetWidth ?? 0);
    const zone = zoneRef.current?.clientHeight ?? 0;
    const vw = window.innerWidth;
    const same = (a: number[], b: number[]) => a.length === b.length && a.every((v, i) => v === b[i]);
    setBox((prev) =>
      prev.zone === zone && prev.vw === vw && same(prev.heights, heights) && same(prev.widths, widths)
        ? prev
        : { heights, widths, zone, vw },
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

  // Each item's pull in from the right margin, from where its middle sits
  // against the crest, which follows the active item's resting place.
  const curve = useMemo(() => {
    const zone = box.zone || 560;
    const vw = box.vw || 390;
    const last = Math.max(items.length - 1, 1);
    const bulge = CURVES[preset] * vw;
    const span = RIM_SPAN * zone;
    return (p: number, i: number, y: number, scale: number) => {
      const at = Math.max(0, Math.min(items.length - 1, p));
      const crest = (FIRST_AT + (LAST_AT - FIRST_AT) * (at / last)) * zone;
      const pull = rim(y + (box.heights[i] ?? 0) / 2 - crest, bulge, span);
      // Never push a wide word past the left margin.
      const room = vw - 2 * MARGIN - (box.widths[i] ?? 0) * scale;
      return -Math.max(0, Math.min(pull, room));
    };
  }, [box, items.length, preset]);

  return (
    <div
      className="fixed inset-0 md:hidden flex flex-col z-20 overflow-hidden"
      // Let our touchmove handler fully own the gesture (no browser
      // pan/overscroll fighting the live drag); taps still fire.
      style={{ touchAction: "none" }}
    >
      <CurveSwitch preset={preset} />

      {/* ── The arc: the zone above the name, open water to its left ── */}
      <AnimatePresence mode="wait">
        <motion.div
          key={arcKey}
          ref={zoneRef}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.6, ease: CALM }}
          className="flex-1 relative"
          style={{
            marginTop: showNav ? "max(3.5rem, calc(env(safe-area-inset-top) + 2.5rem))" : "max(1.5rem, env(safe-area-inset-top))",
            "--arc-fade": "50%",
            "--arc-sub-fade": "15%",
            // Items entering and leaving the zone fade at its edges rather than being clipped.
            maskImage: "linear-gradient(to bottom, transparent 0%, black 10%, black 90%, transparent 100%)",
            WebkitMaskImage: "linear-gradient(to bottom, transparent 0%, black 10%, black 90%, transparent 100%)",
          } as never}
        >
          {items.map((item, i) => (
            <Item
              key={item.slug ?? item.label}
              item={item}
              i={i}
              pos={pos}
              place={place}
              curve={curve}
              oneWord={isSections}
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

      {/* ── The name and the links: bottom-left, as on desktop ── */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1.2, delay: 0.2, ease: CALM }}
        className="shrink-0 flex flex-col items-start"
        style={{
          paddingLeft: "clamp(1.25rem, 6vw, 2rem)",
          paddingRight: "clamp(1.25rem, 6vw, 2rem)",
          paddingTop: "0.75rem",
          paddingBottom: "max(1.25rem, calc(env(safe-area-inset-bottom) + 0.75rem))",
        }}
      >
        <h1 className="font-display font-black text-ink leading-[0.85] tracking-tighter uppercase" style={{ fontSize: "clamp(2.25rem, 10vw, 3.25rem)" }}>
          <button
            type="button"
            data-pond-avoid
            data-pond-ignore
            onClick={onHome}
            aria-label={`${SPOKEN_NAME}, home`}
            className="text-left uppercase active:opacity-80 transition-opacity"
          >
            {NAME.split(" ").map((word, i) => (
              <span key={i} className="block">{word}</span>
            ))}
          </button>
        </h1>
        <div data-pond-avoid style={{ marginTop: "1rem" }}>
          <LinkRow compact />
        </div>
      </motion.div>
    </div>
  );
}

function Item({
  item, i, pos, place, curve, oneWord, active, titleSize, subtitleSize, buttonRef, onSelect, onFocusItem,
}: {
  item: ArcItem;
  i: number;
  pos: MotionValue<number>;
  place: (p: number) => ArcPlace[];
  curve: (p: number, i: number, y: number, scale: number) => number;
  /** The top-level sections are single words and never wrap; an entry's long title does. */
  oneWord: boolean;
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
  const x = useTransform(pos, (p) => {
    const at = place(p)[i];
    return at ? curve(p, i, at.y, at.scale) : 0;
  });
  // The tap padding is scaled down with the word, so divide it back out: ~44px tall on screen.
  const hitY = useTransform(scale, (s) => `${22 / Math.max(0.1, s)}px`);
  const hitX = useTransform(scale, (s) => `${12 / Math.max(0.1, s)}px`);

  return (
    <motion.button
      ref={buttonRef}
      // Hugs its word, so taps beside it reach the water; right edge on the rim, scaled from the right.
      className={`arc-item arc-hit absolute group cursor-pointer text-right ${oneWord ? "whitespace-nowrap" : ""}`}
      data-pond-avoid
      aria-current={active ? "true" : undefined}
      style={{
        top: "50%",
        right: MARGIN,
        maxWidth: `calc(100% - ${2 * MARGIN}px)`,
        paddingTop: "0.3rem",
        paddingBottom: "0.3rem",
        transformOrigin: "100% 50%",
        x,
        y,
        scale,
        "--arc-dim": dim,
        "--hit-y": hitY,
        "--hit-x": hitX,
      } as never}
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
