"use client";
// The arc's scroll: one position along the arc (arc-motion.ts) that every
// input moves, and that the arc draws itself from.
//
//  • Touch: the arc follows the finger. On release it springs to the
//    nearest item, or on to the next with a flick (further for a hard one).
//  • Trackpad (and Magic Mouse): the same while the fingers move. When they
//    lift, the system keeps sending a fading inertia of scroll; the arc
//    springs to an item there and ignores the rest of it, so a swipe never
//    runs on after the hand has stopped.
//  • Mouse wheel: each notch is one item, however small the notch's delta
//    (a slow notch on a Mac is 4px).
//  • Keys: arrows, Page Up/Down, Home, End.
//
// A notch, a key or a flick against either end bumps the arc past it and
// back, so the end is felt rather than silently swallowed. A wheel or trackpad
// drag that keeps pushing past an end springs back to it as soon as it's
// clearly past, and the rest of that push is ignored.
//
// Every per-gesture value lives in the listeners' closure: they're bound once
// for the life of the page, so nothing resets mid-gesture.
import { animate, useMotionValue, type AnimationPlaybackControls, type MotionValue } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import { rubberBand } from "./arc-motion";

/** The spring that carries the arc to an item: a touch of overshoot, so it lands with a small bounce. */
const SPRING = { type: "spring", stiffness: 280, damping: 23, mass: 1 } as const;
/** With reduced motion: a short glide that never overshoots, and no bumps at the ends. */
const CALM = { type: "spring", stiffness: 400, damping: 40, mass: 1 } as const;
/** The fastest (items/s) a release hands on to that spring, so a hard flick doesn't fling the landing. */
const MAX_HANDOFF = 5;
/** How hard (items/s) a step against an end bumps the arc past it. */
const BUMP = 1.6;
/** How far past either end the arc can be pulled, in items. */
const STRETCH = 0.6;
/** A finger drags at least this share of the screen's height per item: on a phone the arc's own spacing is tighter than a casual swipe, which would skip items. */
const MIN_TOUCH = 0.17;

// Touch
/** A finger has to move this far (px) before it drags the arc: less is a tap. */
const SLOP = 6;
/** The release speed is measured over this last stretch of a drag (ms). */
const SPEED_WINDOW = 100;
/** A finger held still this long (ms) before lifting has no flick left in it. */
const STILL = 70;
/** A release at least this fast (px/s) is a flick: it never lands back where the drag began. */
const FLICK = 320;
/** How far a release carries on past the finger (or the fingers on a trackpad): its speed times this (s). */
const CARRY = 0.06;

// Wheel and trackpad
/** Silence (ms) after which the next wheel event starts a new gesture. */
const GESTURE_GAP = 120;
/** A gesture's first event, alone this long (ms), was a mouse notch: a trackpad's next event comes within ~16ms. */
const NOTCH_WAIT = 45;
/** A trackpad drag gone quiet this long (ms) with no inertia following has ended. */
const SETTLE_GAP = 100;
/** One event moves the arc at most this far (px), so a burst can't throw it. */
const MAX_DELTA = 40;
/** A trackpad release at least this fast (px/s) is a flick… */
const WHEEL_FLICK = 250;
/** …once the drag has moved this far (px): a graze of the trackpad goes nowhere. */
const WHEEL_FLICK_MIN = 14;
/** A drag pushed this far (items, before the rubber band) past either end springs back to it at once, rather than holding the arc stretched while a wheel spins on. */
const PUSH_PAST = 0.4;
/** After that, scrolling on the same way is ignored until it pauses this long (ms): a free-spinning wheel winds down over seconds, in ever sparser events. */
const WALL_GAP = 400;

export interface ArcScroll {
  /** Where the arc is: 0 = the first item active, fractions while it moves between items. */
  pos: MotionValue<number>;
  /** The item the arc rests on, or is heading to. */
  index: number;
  /** Spring the arc to item `i`. */
  goTo: (i: number) => void;
  /** The visible arc reports how far (px) its items move for one item: a drag that far moves it one item. */
  setTravel: (px: number) => void;
}

type Sample = { t: number; v: number };

/**
 * Where a release lands: the item nearest to where its speed (`v`, items/s)
 * carries the arc, at most `reach` items from the nearest one now. A flick
 * that would land back on the item the drag began from goes on to the next.
 */
function landing(p: number, v: number, from: number, flick: boolean, reach = Infinity) {
  const near = Math.round(p);
  const to = Math.max(near - reach, Math.min(near + reach, Math.round(p + v * CARRY)));
  return flick && to === from && v !== 0 ? from + Math.sign(v) : to;
}

/** Speed (per s) over the last SPEED_WINDOW of samples, where each `v` is a position (or, `summed`, a step). */
function speedOf(samples: Sample[], summed: boolean) {
  if (samples.length < 2) return 0;
  const end = samples[samples.length - 1];
  let i = samples.length - 1;
  while (i > 0 && end.t - samples[i - 1].t <= SPEED_WINDOW) i--;
  const start = samples[i];
  if (end.t <= start.t) return 0;
  const moved = summed ? samples.slice(i + 1).reduce((s, x) => s + x.v, 0) : end.v - start.v;
  return (moved / (end.t - start.t)) * 1000;
}

export function useArcScroll({
  count,
  enabled,
  onStep,
}: {
  count: number;
  /** False while a page covers the arc: inputs pass it by. */
  enabled: boolean;
  /** The arc crossed onto another item: `dir` +1 forward, −1 back; `speed` in items/s. */
  onStep?: (dir: number, speed: number) => void;
}): ArcScroll {
  const pos = useMotionValue(0);
  const [index, setIndex] = useState(0);
  const travel = useRef(160);
  const target = useRef(0);
  const anim = useRef<AnimationPlaybackControls | null>(null);

  const live = useRef({ count, enabled, onStep });
  useEffect(() => { live.current = { count, enabled, onStep }; });

  /** Spring to item `to`, setting off at `velocity` items/s. A step against an end bumps past it and back. */
  const settle = useCallback((to: number, velocity = pos.getVelocity(), dir = 0) => {
    const last = Math.max(0, live.current.count - 1);
    const i = Math.max(0, Math.min(last, Math.round(to)));
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const blocked = !calm && dir !== 0 && Math.round(to) !== i && i === target.current && Math.abs(pos.get() - i) < 0.05;
    const v = blocked ? dir * BUMP : calm ? 0 : Math.max(-MAX_HANDOFF, Math.min(MAX_HANDOFF, velocity));
    target.current = i;
    setIndex(i);
    anim.current?.stop();
    anim.current = animate(pos, i, { ...(calm ? CALM : SPRING), velocity: v });
  }, [pos]);

  const goTo = useCallback((i: number) => settle(i), [settle]);
  const setTravel = useCallback((px: number) => { travel.current = px; }, []);

  // The water surges whenever the arc crosses onto another item.
  useEffect(() => {
    let shown = Math.round(pos.get());
    return pos.on("change", (p) => {
      const i = Math.max(0, Math.min(live.current.count - 1, Math.round(p)));
      if (i === shown) return;
      const dir = Math.sign(i - shown);
      shown = i;
      live.current.onStep?.(dir, Math.abs(pos.getVelocity()));
    });
  }, [pos]);

  // A page opening over a half-finished gesture would leave the arc between items: put it on one.
  useEffect(() => {
    if (!enabled && !Number.isInteger(pos.get())) settle(target.current, 0);
  }, [enabled, pos, settle]);

  useEffect(() => {
    const last = () => Math.max(0, live.current.count - 1);
    /** Px of finger travel for one item, and of trackpad travel (which moves the arc 1:1, as a page would scroll). */
    const touchUnit = () => Math.max(travel.current, MIN_TOUCH * window.innerHeight);
    const wheelUnit = () => Math.max(travel.current, 60);
    /** Stop wherever the arc is (a finger caught it mid-glide). */
    const hold = () => { anim.current?.stop(); anim.current = null; };

    /** A raw position, stretched like a rubber band past either end. */
    const stretch = (p: number) => {
      const end = last();
      if (p < 0) return -rubberBand(-p, STRETCH);
      if (p > end) return end + rubberBand(p - end, STRETCH);
      return p;
    };
    /** The raw position a stretched one came from (so a drag caught mid-stretch carries on smoothly). */
    const unstretch = (p: number) => {
      const end = last();
      const undo = (s: number) => {
        const r = Math.min(s / STRETCH, 0.95);
        return (STRETCH * r) / (0.55 * (1 - r));
      };
      if (p < 0) return -undo(-p);
      if (p > end) return end + undo(p - end);
      return p;
    };

    // ── Touch ──
    // The finger being followed, or null. Any number is a valid identifier: Safari on iOS hands out large ones, often negative.
    const touch = { id: null as number | null, startY: 0, startPos: 0, dragging: false, samples: [] as Sample[] };

    const endTouch = (now: number, fling: boolean) => {
      if (touch.id === null) return;
      touch.id = null;
      const p = unstretch(pos.get());
      if (!touch.dragging) {
        // A tap. If it caught the arc mid-glide, finish the glide to the nearest item.
        if (!Number.isInteger(pos.get())) settle(p, 0);
        return;
      }
      const s = touch.samples;
      const lastMove = s[s.length - 1];
      const speed = fling && now - lastMove.t < STILL ? speedOf(s, false) : 0; // px/s, finger up positive
      const v = speed / touchUnit(); // items/s
      settle(landing(p, v, Math.round(touch.startPos), Math.abs(speed) >= FLICK), v);
    };

    const onTouchStart = (e: TouchEvent) => {
      if (!live.current.enabled) return;
      if (e.touches.length > 1) { endTouch(e.timeStamp, false); return; } // a second finger: a pinch, not a drag
      const t = e.changedTouches[0];
      hold();
      touch.id = t.identifier;
      touch.startY = t.clientY;
      touch.startPos = unstretch(pos.get());
      touch.dragging = false;
      touch.samples = [];
    };

    const onTouchMove = (e: TouchEvent) => {
      if (touch.id === null) return;
      if (!live.current.enabled) { touch.id = null; return; }
      const t = Array.from(e.changedTouches).find((c) => c.identifier === touch.id);
      if (!t) return;
      const dy = touch.startY - t.clientY; // finger up → positive → the arc moves on
      if (!touch.dragging && Math.abs(dy) < SLOP) return;
      touch.dragging = true;
      touch.samples.push({ t: e.timeStamp, v: -t.clientY });
      if (touch.samples.length > 24) touch.samples.shift();
      pos.set(stretch(touch.startPos + dy / touchUnit()));
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (Array.from(e.changedTouches).some((c) => c.identifier === touch.id)) endTouch(e.timeStamp, true);
    };
    const onTouchCancel = (e: TouchEvent) => {
      if (Array.from(e.changedTouches).some((c) => c.identifier === touch.id)) endTouch(e.timeStamp, false);
    };

    // ── Wheel and trackpad ──
    // A gesture goes: "wait" (its first event: a notch, or a trackpad starting?)
    // → "drag" (a trackpad's fingers moving: the arc follows) → "coast" (the
    // fingers lifted: the arc has sprung to an item, and the system's inertia
    // is ignored) → "idle".
    const wheel = {
      mode: "idle" as "idle" | "wait" | "drag" | "coast",
      lastAt: -Infinity,
      first: { t: 0, d: 0 },
      startPos: 0,
      sum: 0,
      samples: [] as Sample[],
      /** The drag's events as the browser sent them, unclamped: what a fade or a spike is read from. */
      sizes: [] as number[],
      coastDir: 0,
      coastLast: 0,
      rising: 0,
      /** The browser has marked an event as inertia (Chrome 151+), so its marks can be trusted. */
      marks: false,
      /** The coast began at an end the gesture pushed past (see WALL_GAP). */
      pinned: false,
      timer: 0 as ReturnType<typeof setTimeout> | 0,
    };
    const clearTimer = () => { if (wheel.timer) clearTimeout(wheel.timer); wheel.timer = 0; };

    const notch = (dir: number) => {
      clearTimer();
      wheel.mode = "idle";
      settle(target.current + dir, pos.getVelocity(), dir);
    };

    const dragBy = (t: number, d: number) => {
      const step = Math.max(-MAX_DELTA, Math.min(MAX_DELTA, d));
      wheel.sum += step;
      wheel.samples.push({ t, v: step });
      wheel.sizes.push(Math.abs(d));
      if (wheel.samples.length > 24) { wheel.samples.shift(); wheel.sizes.shift(); }
      const raw = wheel.startPos + wheel.sum / wheelUnit();
      pos.set(stretch(raw));
      clearTimer();
      const end = Math.max(0, Math.min(last(), raw));
      if (Math.abs(raw - end) > PUSH_PAST) { atWall(end, Math.sign(raw - end)); return; }
      wheel.timer = setTimeout(() => release(false), SETTLE_GAP);
    };

    /** Pushed well past an end (a wheel still spinning, a hand that keeps going): spring back now, and ignore the rest of the push. */
    const atWall = (end: number, dir: number) => {
      wheel.mode = "coast";
      wheel.pinned = true;
      wheel.coastDir = dir;
      settle(end, 0);
    };

    /** The fingers have lifted (`coast`: inertia follows) or stopped: spring to an item. */
    const release = (coast: boolean) => {
      clearTimer();
      const p = unstretch(pos.get());
      const speed = speedOf(wheel.samples, true); // px/s
      const v = speed / wheelUnit();
      // A swipe moves the arc on at most one item past where its fingers left it.
      const flick = Math.abs(speed) >= WHEEL_FLICK && Math.abs(wheel.sum) >= WHEEL_FLICK_MIN;
      const to = landing(p, flick ? v : 0, Math.round(wheel.startPos), flick, 1);
      wheel.mode = coast ? "coast" : "idle";
      wheel.pinned = false;
      wheel.coastDir = Math.sign(wheel.sum);
      wheel.coastLast = Infinity;
      wheel.rising = 0;
      settle(to, v, Math.sign(to - p));
    };

    // Inertia, where the browser doesn't mark it (Safari, Firefox, older Chrome).
    /**
     * It starts with a spike: one event far bigger than the fingers' last few, more than twice
     * after the brief pause the system takes before it, or three times however the events
     * arrived (a busy page can bunch them up and hide that pause).
     */
    const spike = (gap: number, d: number) => {
      const s = wheel.sizes;
      if (s.length < 3 || Math.abs(d) < 12) return false;
      const ratio = Math.abs(d) / Math.max(...s.slice(-3));
      return ratio > 3 || (gap >= 20 && ratio > 2);
    };
    /** And runs on as a steady fade: three falling deltas in a row, a fling's tail rather than a hand. */
    const fading = () => {
      const s = wheel.sizes;
      if (s.length < 5) return false;
      const [a, b, c, d] = s.slice(-4);
      return a >= 6 && b < a && c < b && d < c && d / a > 0.6;
    };

    const onWheel = (e: WheelEvent) => {
      if (!live.current.enabled || e.ctrlKey) return; // ctrl+wheel is a pinch-zoom
      // Firefox reports a mouse wheel in lines only if deltaMode is read before deltaY.
      const mode = e.deltaMode;
      const raw = e.deltaY;
      if (raw === 0 || Math.abs(e.deltaX) > Math.abs(raw)) return; // a sideways swipe isn't for the arc
      const d = mode === 1 ? raw * 16 : mode === 2 ? raw * window.innerHeight : raw;
      const dir = Math.sign(d);
      const t = e.timeStamp;
      const gap = t - wheel.lastAt;
      wheel.lastAt = t;

      // A notch the browser marks as one: lines (Firefox), or the legacy wheelDeltaY in whole
      // notches of 120 (Chrome, Edge). A trackpad's legacy value is −3 × deltaY cut to a whole
      // number (Safari's deltas can be fractional, so 40.3px reads 120): near that, it's a
      // trackpad, and an event in the middle of a trackpad drag is never a notch.
      const legacy = (e as WheelEvent & { wheelDeltaY?: number }).wheelDeltaY;
      const trackpadLike = !!legacy && Math.abs(Math.abs(legacy) - Math.abs(raw) * 3) < 3;
      const isNotch =
        mode !== 0 || (!!legacy && legacy % 120 === 0 && !trackpadLike && wheel.mode !== "drag");
      if (isNotch) { notch(dir); return; }

      // Chrome 151+ marks inertia. The property can exist on a platform that never sets it,
      // so the marks count only once one has been seen.
      const momentum = (e as WheelEvent & { momentum?: boolean }).momentum === true;
      if (momentum) wheel.marks = true;

      if (wheel.mode === "coast") {
        // Inertia only ever fades: deltas that turn back or grow again are a hand on the trackpad.
        // Against an end, only turning back or a pause counts: anything else just pushes into it.
        const size = Math.abs(d);
        wheel.rising = size > wheel.coastLast ? wheel.rising + 1 : 0;
        const fresh = wheel.pinned
          ? gap > WALL_GAP || dir !== wheel.coastDir
          : gap > GESTURE_GAP ||
            (wheel.marks ? !momentum : dir !== wheel.coastDir || size >= wheel.coastLast + 3 || wheel.rising >= 2);
        wheel.coastLast = size;
        if (!fresh) return;
        wheel.mode = "idle";
      }

      if (wheel.mode === "idle") {
        // Inertia from a gesture that wasn't ours (scrolling a page that has since closed) moves nothing.
        if (momentum) return;
        // A gesture's first event: a notch if nothing follows, a trackpad if something does.
        wheel.mode = "wait";
        wheel.first = { t, d };
        clearTimer();
        wheel.timer = setTimeout(() => { if (wheel.mode === "wait") notch(dir); }, NOTCH_WAIT);
        return;
      }

      if (wheel.mode === "wait") {
        clearTimer();
        hold();
        wheel.mode = "drag";
        wheel.startPos = unstretch(pos.get());
        wheel.sum = 0;
        wheel.samples = [];
        wheel.sizes = [];
        dragBy(wheel.first.t, wheel.first.d);
        if (wheel.mode !== "drag") return; // that alone pushed it against an end
      }

      // Dragging. The fingers lifted if the browser says inertia has begun, or it looks like it has.
      if (momentum || (!wheel.marks && spike(gap, d))) { release(true); return; }
      dragBy(t, d);
      if (wheel.mode === "drag" && !wheel.marks && fading()) release(true);
    };

    // ── Keys ──
    const onKey = (e: KeyboardEvent) => {
      if (!live.current.enabled || e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key;
      const step =
        key === "ArrowDown" || key === "ArrowRight" || key === "PageDown" ? 1
        : key === "ArrowUp" || key === "ArrowLeft" || key === "PageUp" ? -1
        : 0;
      if (step) { e.preventDefault(); settle(target.current + step, pos.getVelocity(), step); }
      else if (key === "Home") { e.preventDefault(); settle(0, pos.getVelocity(), -1); }
      else if (key === "End") { e.preventDefault(); settle(last(), pos.getVelocity(), 1); }
    };

    window.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("touchcancel", onTouchCancel, { passive: true });
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimer();
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchCancel);
      window.removeEventListener("keydown", onKey);
    };
  }, [pos, settle]);

  return { pos, index, goTo, setTravel };
}
