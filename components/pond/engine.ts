// Adapted from ascii-sharks (MIT, see LICENSE-ascii-sharks.txt).
//
// Changes for this site: a theme palette that can be swapped live, an explicit
// pause (an overlay covering the page stops the loop), page content measured
// from data attributes so sharks steer around it and fade beneath it, a click
// on open water throws food (never one on a link or button), a live count of
// sharks and food for the page, and `surge` for the arc's scroll steps.
import { AsciiRenderer, type PondPalette } from "./renderer";
import { World, type Box, type Roster } from "./world";

const STEP = 1 / 60;
/** A pond smaller than this (px², either orientation) is a phone's: calmer. */
const PHONE_AREA = 0.5e6;
/** A phone pond's cruising speed and its surge on each arc step, against desktop's. */
const PHONE_PACE = 0.78;
const PHONE_SURGE = 0.6;
/** Seconds of pond time before the once-a-visit feeding demonstration. */
const DEMO_AT = 4.5;
const MAX_STEPS = 4;
/** Re-measure page content this often, in frames: often enough to follow the arc's springs. */
const MEASURE_EVERY = 6;
/** Content boxes closer than this merge into one, so sharks aren't threaded through narrow gaps. */
const MERGE_GAP = 96;
/** Elements sharks swim around and fade beneath. */
export const AVOID_ATTR = "data-pond-avoid";
/** Elements sharks swim straight under, fading out while they do. */
export const DIM_ATTR = "data-pond-dim";
// Clicks on these never throw food.
const INTERACTIVE = "a, button, input, textarea, select, label, [role='button'], [data-pond-ignore]";

/** What the page's counter shows: sharks in the water, and food still floating. */
export type PondStats = { sharks: number; food: number };

function mergeClose(boxes: Box[]) {
  const out = boxes.map((b) => ({ ...b }));
  let merged = true;
  while (merged) {
    merged = false;
    for (let i = 0; i < out.length && !merged; i++) {
      for (let j = i + 1; j < out.length; j++) {
        const a = out[i];
        const b = out[j];
        const apart = Math.max(a.left - b.right, b.left - a.right, a.top - b.bottom, b.top - a.bottom);
        if (apart > MERGE_GAP) continue;
        a.left = Math.min(a.left, b.left);
        a.top = Math.min(a.top, b.top);
        a.right = Math.max(a.right, b.right);
        a.bottom = Math.max(a.bottom, b.bottom);
        out.splice(j, 1);
        merged = true;
        break;
      }
    }
  }
  return out;
}

/** Each line of text inside these elements, as rects; an element with no text (an icon) gives its own rect. */
function textLines(elements: Iterable<Element>): DOMRect[] {
  const range = document.createRange();
  const rects: DOMRect[] = [];
  for (const el of elements) {
    const before = rects.length;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.textContent?.trim()) continue;
      range.selectNodeContents(node);
      rects.push(...Array.from(range.getClientRects()));
    }
    if (rects.length === before) rects.push(el.getBoundingClientRect());
  }
  return rects;
}

/**
 * Wires World + AsciiRenderer to a canvas: fixed-timestep loop, resize,
 * pointer input, pausing off-screen or on request, and prefers-reduced-motion.
 */
export class OceanEngine {
  private world: World;
  private renderer: AsciiRenderer;
  private raf = 0;
  private last = 0;
  private acc = 0;
  private frames = 0;
  private visible = true;
  private paused = false;
  private reducedMotion: MediaQueryList;
  private resizeObserver: ResizeObserver;
  private intersectionObserver: IntersectionObserver;
  private disposed = false;
  private reported: PondStats = { sharks: -1, food: -1 };
  private lastPointerAt = 0;
  private demoDone = false;

  constructor(
    private canvas: HTMLCanvasElement,
    palette: PondPalette,
    roster?: Roster,
    private onStats?: (stats: PondStats) => void,
  ) {
    this.world = new World(roster);
    this.renderer = new AsciiRenderer(canvas, palette);
    this.renderer.setFontFamily(getComputedStyle(canvas).fontFamily);
    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.intersectionObserver = new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting;
      this.schedule();
    });
    this.intersectionObserver.observe(canvas);

    this.reducedMotion.addEventListener("change", this.onMotionPreference);
    window.addEventListener("pointermove", this.onPointerMove, { passive: true });
    window.addEventListener("click", this.onClick);
    document.documentElement.addEventListener("pointerleave", this.onPointerLeave);
    window.addEventListener("blur", this.onPointerLeave);

    this.resize();
    // Canvas text can't trigger a webfont load; once the mono face is in, redraw.
    document.fonts?.load(`600 16px ${getComputedStyle(canvas).fontFamily}`).then(() => {
      if (!this.disposed && this.reducedMotion.matches) this.drawStill();
    });
    this.schedule();
  }

  destroy() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.resizeObserver.disconnect();
    this.intersectionObserver.disconnect();
    this.reducedMotion.removeEventListener("change", this.onMotionPreference);
    window.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("click", this.onClick);
    document.documentElement.removeEventListener("pointerleave", this.onPointerLeave);
    window.removeEventListener("blur", this.onPointerLeave);
  }

  setPalette(palette: PondPalette) {
    this.renderer.setPalette(palette);
    // Paused or still, the loop won't repaint on its own.
    if (this.paused || this.reducedMotion.matches) this.renderer.render(this.world, 0);
  }

  setPaused(paused: boolean) {
    if (this.paused === paused) return;
    this.paused = paused;
    this.schedule();
  }

  /** Shove the water up (-1) or down (+1); the arc calls this on every scroll step. */
  surge(dir: number, strength = 1) {
    if (this.paused || this.reducedMotion.matches) return;
    this.world.surge(dir, strength * (this.world.pace < 1 ? PHONE_SURGE : 1));
  }

  private resize() {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.resize(rect.width, rect.height, dpr);
    this.world.resize(rect.width, rect.height, this.renderer.cellWidth, this.renderer.cellHeight);
    this.world.pace = rect.width * rect.height < PHONE_AREA ? PHONE_PACE : 1;
    this.measureContent();
    if (this.reducedMotion.matches || this.paused) this.drawStill();
  }

  private schedule = () => {
    cancelAnimationFrame(this.raf);
    if (this.disposed || !this.visible || this.paused || this.reducedMotion.matches) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  };

  private measureContent() {
    const origin = this.canvas.getBoundingClientRect();
    const toBox = (b: DOMRect): Box | null =>
      b.width < 1 || b.height < 1
        ? null
        : { left: b.left - origin.left, top: b.top - origin.top, right: b.right - origin.left, bottom: b.bottom - origin.top };
    const boxes = (rects: Iterable<DOMRect>) => Array.from(rects, toBox).filter((b): b is Box => b !== null);
    // Sharks steer around whole elements; the water only clears around their
    // letters, one box per line of text, so no element's rectangle ever shows.
    const rects = (selector: string) => boxes(Array.from(document.querySelectorAll(selector), (el) => el.getBoundingClientRect()));
    this.world.avoid = mergeClose(rects(`[${AVOID_ATTR}]`));
    this.world.clearOf = this.world.avoid.concat(rects(`[${DIM_ATTR}]`));
    this.renderer.setDimBoxes(textLines(document.querySelectorAll(`[${AVOID_ATTR}], [${DIM_ATTR}]`)).flatMap((r) => boxes([r])));
  }

  private frame = (now: number) => {
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.acc += dt;
    let steps = 0;
    while (this.acc >= STEP && steps < MAX_STEPS) {
      this.world.step(STEP);
      this.acc -= STEP;
      steps++;
    }
    if (steps === MAX_STEPS) this.acc = 0;
    if (++this.frames % MEASURE_EVERY === 0) this.measureContent();
    if (!this.demoDone && this.world.time > DEMO_AT) this.demoFeed();
    this.renderer.render(this.world, dt);
    this.report();
    this.raf = requestAnimationFrame(this.frame);
  };

  /** Only call back when a count changes, so the page doesn't re-render every frame. */
  private report() {
    if (!this.onStats) return;
    // Sharks on their way out after a resize no longer count: the number is what the pond keeps.
    const sharks = this.world.sharks.filter((sh) => !sh.leaving).length;
    const food = this.world.food;
    if (sharks === this.reported.sharks && food === this.reported.food) return;
    this.reported = { sharks, food };
    this.onStats(this.reported);
  }

  /** Reduced motion (or paused before the first frame): let the ecosystem settle, then hold one frame. */
  private drawStill() {
    if (this.world.time < 4) {
      for (let i = 0; i < 240; i++) this.world.step(STEP);
    }
    this.measureContent();
    this.renderer.render(this.world, STEP);
    this.report();
  }

  /**
   * Once a visit, a few seconds in, one pellet drops in open water just ahead
   * of a shark and it takes it: the only hint that the water can be fed. A
   * visitor who feeds first never sees it.
   */
  private demoFeed() {
    this.demoDone = true;
    const { width, height, clearOf } = this.world;
    const pad = 24;
    const clear = (x: number, y: number) =>
      x > pad && y > pad && x < width - pad && y < height - pad &&
      !clearOf.some((b) => x > b.left - pad && x < b.right + pad && y > b.top - pad && y < b.bottom + pad);
    const sharks = this.world.sharks.filter((sh) => !sh.leaving && sh.kind !== "orca");
    for (const sh of sharks.sort((a, b) => Number(a.young) - Number(b.young))) {
      for (const ahead of [0.9, 0.7, 1.2]) {
        const x = sh.nodes[0] + Math.cos(sh.heading) * sh.length * ahead;
        const y = sh.nodes[1] + Math.sin(sh.heading) * sh.length * ahead;
        if (clear(x, y)) return this.world.drop(x, y);
      }
    }
  }

  private onMotionPreference = () => {
    if (this.reducedMotion.matches) {
      cancelAnimationFrame(this.raf);
      this.drawStill();
    } else {
      this.schedule();
    }
  };

  private toLocal(e: MouseEvent) {
    const rect = this.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const inside = x >= 0 && y >= 0 && x <= rect.width && y <= rect.height;
    return { x, y, inside };
  }

  private onPointerMove = (e: PointerEvent) => {
    const { x, y, inside } = this.toLocal(e);
    const p = this.world.pointer;
    // Smoothed cursor speed in px/s: a shark comes to look at a slow cursor and bolts from a fast swipe.
    const dt = Math.max(1, e.timeStamp - this.lastPointerAt) / 1000;
    const speed = Math.min(5000, Math.hypot(x - p.x, y - p.y) / dt);
    p.speed += (speed - p.speed) * 0.5;
    this.lastPointerAt = e.timeStamp;
    p.x = x;
    p.y = y;
    p.active = inside && e.pointerType !== "touch";
  };

  // A click on open water throws a handful of food. A click, not a pointerdown:
  // a drag that steps the arc on touch never fires one.
  private onClick = (e: MouseEvent) => {
    if (this.paused || this.reducedMotion.matches) return;
    // The path recorded at dispatch: a control that re-renders as it's clicked can leave the target detached.
    if (e.composedPath().some((n) => n instanceof Element && n.matches(INTERACTIVE))) return;
    if (window.getSelection()?.toString()) return;
    const { x, y, inside } = this.toLocal(e);
    if (!inside) return;
    this.world.feed(x, y);
    this.demoDone = true;
    this.report();
  };

  private onPointerLeave = () => {
    this.world.pointer.active = false;
    this.world.pointer.speed = 0;
  };
}
