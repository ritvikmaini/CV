// Adapted from ascii-sharks (MIT, see LICENSE-ascii-sharks.txt).
//
// Changes for this site: every colour comes from a theme palette (a dark page
// and a paper-light one, with orange as the only accent) instead of the black
// grid and rainbow shimmer, and the cell grid itself is gone: the water is the
// plain page. Each shark carries orange markings painted on its back, shaded
// across a ramp of the accent; sharks deep in the water are dimmer and cast
// their shadow closer. The body only undulates while the tail beats; fins tuck
// in a burst and scull in a glide; the mouth opens as it closes on food. Cells
// are near-square mosaic tiles. Cells under page content fade toward the page,
// food is drawn as it falls, floats and sinks, splashes spread as rings of
// strokes, and the orca (black and white, orange saddle, horizontal flukes)
// sends up a blow of spray when it surfaces.
/**
 * Draws the World as a grid of ASCII cells:
 *   1. the page colour
 *   2. shadows on the floor, and a wake field that leaves dots and swirls
 *   3. ripple rings, food, the flash where a fish was taken
 *   4. fish as minimal ASCII dashes, one per cell
 *   5. sharks rasterised cell by cell with supersampled edges: a tile of skin
 *      colour with a dense glyph etched into it
 *   6. the flash of a bite, over everything
 */
import { clamp, hash3, smoothstep } from "./math";
import { inTriangle, KINDS, SHAPES } from "./shapes";
import {
  BITE_LIFE,
  PELLET_LIFE,
  PELLET_SINK,
  RIPPLE_SPEED,
  rippleLife,
  SHARK_NODES,
  SPOUT_LIFE,
  type Box,
  type Shark,
  type SharkKind,
  type World,
} from "./world";

export type Rgb = [number, number, number];

/** Everything the renderer needs to know about the page it sits on. */
export interface PondPalette {
  /** True for a light page: shark mass is drawn darker than the page, not brighter. */
  light: boolean;
  /** The page colour; every cell fades toward it. */
  bg: Rgb;
  /** The page's text colour. */
  ink: Rgb;
  /** The orange accent and its deep shade; the markings on the hide run a ramp between them. */
  accent: Rgb[];
  /** Food, and the flash when a shark takes it. */
  food: Rgb;
}

const WAKE_LEVELS = 6;
const FISH_LEVELS = 8;
/** How visible anything stays directly under page content. */
const DIM_UNDER_CONTENT = 0.03;
/** An orca's blow: how many droplets, and how far out each flies, as shares of the spray's reach. */
const SPOUT_DROPS = 36;
const SPOUT_REACH = [1, 0.78, 0.55, 0.32];
/**
 * How much of each species' skin tint to keep. At a third strength the sharks
 * stay told apart, but the grey sits back and lets the orange markings lead.
 */
const TINT_STRENGTH = 0.35;

const SOFT_TINTS = KINDS.map((kind): Rgb => {
  const t = SHAPES[kind].tint;
  return [1 + (t[0] - 1) * TINT_STRENGTH, 1 + (t[1] - 1) * TINT_STRENGTH, 1 + (t[2] - 1) * TINT_STRENGTH];
});

// Dense glyphs in shadow, sparser ones where the back catches the light, so
// the etching reinforces the shading instead of fighting it.
const SKIN_GLYPHS = "t%SX8@#";
const FIN_GLYPHS = "%;t:";

const FLAG_BODY = 1;
const FLAG_EDGE = 2;
const FLAG_FIN = 3;
const FLAG_RIDGE = 4;
const FLAG_EYE = 5;
/** Tiger bars and zebra-shark spots, which are drawn in the orange. */
const FLAG_MARK = 6;

/** How a cell of hide is painted: the usual grey, or the orca's black and white. */
const PAINT_GREY = 0;
const PAINT_BLACK = 1;
const PAINT_WHITE = 2;

// Sub-cell sample offsets for anti-aliased silhouettes.
const SUBSAMPLES = [0.25, 0.25, 0.75, 0.25, 0.25, 0.75, 0.75, 0.75];

/** The stroke that runs along a direction on screen: -, |, \ or /. */
function strokeAlong(dx: number, dy: number) {
  // Fold the direction onto a half-turn; screen y points down.
  let a = Math.atan2(dy, dx);
  if (a < 0) a += Math.PI;
  const eighth = Math.PI / 8;
  if (a < eighth || a >= 7 * eighth) return "-";
  if (a < 3 * eighth) return "\\";
  if (a < 5 * eighth) return "|";
  return "/";
}

const mix = (a: Rgb, b: Rgb, k: number): Rgb => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k,
];
const scale = (c: Rgb, k: number): Rgb => [Math.min(255, c[0] * k), Math.min(255, c[1] * k), Math.min(255, c[2] * k)];
const rgb = (c: Rgb) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;

/** Sample a colour ramp at t ∈ [0, 1]. */
function ramp(stops: Rgb[], t: number): Rgb {
  const x = clamp(t, 0, 1) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(x));
  return mix(stops[i], stops[i + 1], x - i);
}

/** Smooth 2D value noise in [0, 1), pinned to body coordinates so markings ride along with the skin. */
function noise2(x: number, y: number, seed: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = smoothstep(0, 1, x - xi);
  const fy = smoothstep(0, 1, y - yi);
  const top = hash3(xi, yi, seed) + (hash3(xi + 1, yi, seed) - hash3(xi, yi, seed)) * fx;
  const bottom = hash3(xi, yi + 1, seed) + (hash3(xi + 1, yi + 1, seed) - hash3(xi, yi + 1, seed)) * fx;
  return top + (bottom - top) * fy;
}

/** An orange marking, in body space: centred at `s` along the spine and `a` across it (−1 one flank, 1 the other). */
type Patch = { s: number; a: number; rs: number; ra: number };
interface Markings {
  patches: Patch[];
  /** The first dorsal fin is tipped in orange. */
  dorsal: boolean;
  /** This shark leans a little redder or a little more amber than the rest. */
  lean: number;
}

/** The orca's white eye patch: an oval on each side of the head, behind and above the eye. */
function inEyePatch(s: number, across: number) {
  return ((s - 0.165) / 0.07) ** 2 + ((Math.abs(across) - 0.68) / 0.3) ** 2 < 1;
}

/** Where along the body each species carries its saddles. */
const SADDLE_SPAN: Partial<Record<SharkKind, [number, number]>> = {
  thresher: [0.14, 0.44],
  nurse: [0.2, 0.62],
  hammerhead: [0.22, 0.62],
  greathammer: [0.22, 0.62],
};

/**
 * Every shark gets its own fixed pattern, seeded by its id: two or three
 * saddles across the back and often a cap on the head (a hammerhead's whole
 * cephalofoil). A mako wears one long stripe down the spine instead. Tiger and
 * zebra sharks already have bars and spots; those are what turn orange.
 */
function sharkMarkings(sh: Shark): Markings {
  const r = (j: number) => hash3(sh.id, j, 41);
  const lean = (r(90) - 0.5) * 0.24;
  const dorsal = r(4) < 0.5;
  if (sh.kind === "tiger" || sh.kind === "zebra") return { patches: [], dorsal, lean };
  // The orca's saddle patch, just behind its dorsal fin, is where it wears the orange.
  if (sh.kind === "orca") return { patches: [{ s: 0.53, a: 0, rs: 0.075, ra: 0.85 }], dorsal: false, lean };
  if (sh.kind === "mako") return { patches: [{ s: 0.4, a: 0, rs: 0.3, ra: 0.42 }], dorsal: true, lean };

  const patches: Patch[] = [];
  const hammer = sh.kind === "hammerhead" || sh.kind === "greathammer";
  if (hammer) patches.push({ s: 0.05, a: 0, rs: 0.075, ra: 3 });
  else if (r(0) < 0.6) patches.push({ s: 0.07, a: (r(1) - 0.5) * 0.2, rs: 0.05 + r(2) * 0.03, ra: 0.95 });
  const [from, to] = SADDLE_SPAN[sh.kind] ?? [0.24, 0.66];
  const count = 2 + Math.floor(r(3) * 2);
  const span = (to - from) / count;
  for (let j = 0; j < count; j++) {
    patches.push({
      s: from + span * (j + 0.5) + (r(10 + j) - 0.5) * span * 0.3,
      a: (r(20 + j) - 0.5) * 0.3,
      rs: span * (0.3 + r(30 + j) * 0.14),
      ra: 0.55 + r(40 + j) * 0.3,
    });
  }
  return { patches, dorsal, lean };
}

export class AsciiRenderer {
  private ctx: CanvasRenderingContext2D;
  private dpr = 1;
  private width = 0;
  private height = 0;
  private cw = 12;
  private ch = 14;
  private cols = 0;
  private rows = 0;
  private fontFamily = "ui-monospace, Menlo, monospace";
  private palette: PondPalette;
  /** The orange ramp, from deep shadow to a lit highlight. */
  private hi: Rgb[] = [];
  /** The grey of an unmarked hide, before shading. */
  private hide: Rgb = [128, 128, 128];

  private energy = new Float32Array(0);
  private energyTmp = new Float32Array(0);
  private heat = new Float32Array(0);
  /** 1 in open water, down to DIM_UNDER_CONTENT under page content. */
  private cellDim = new Float32Array(0);
  /** Rows of wake still to drag after a surge; the sign is the direction. */
  private drift = 0;
  private wakeStyles: string[] = [];
  private fishStyles: string[] = [];

  private sharkFlag = new Uint8Array(0);
  /** Lit-ness for skin cells, coverage for edge cells. */
  private sharkShade = new Float32Array(0);
  /** Position on the orange ramp, or -1 for plain hide. */
  private sharkTone = new Float32Array(0);
  /** PAINT_*: grey hide, or the orca's black and white. */
  private sharkPaint = new Uint8Array(0);
  private sharkKey = new Uint32Array(0);
  /** How much of the shark survives its depth: the deep ones are dimmer. */
  private sharkKeep = new Float32Array(0);
  private sharkKind = new Uint8Array(0);
  /** Cells under a shark's shadow on the floor. */
  private sharkShadow = new Uint8Array(0);
  private markings = new Map<number, Markings>();
  private spine = new Float32Array(SHARK_NODES * 2);
  private arc = new Float32Array(SHARK_NODES);
  private arcTotal = 1;
  private shape = SHAPES.classic;
  private sharkId = 0;
  private finTipLeft = 0;
  private finTipRight = 0;
  /** How far each flipper spreads (1 at rest): tucked in a burst, sculling in a glide, braced into a turn. */
  private flareLeft = 1;
  private flareRight = 1;
  /** The flukes' half-span this frame, as a fraction of length: they narrow and widen with each stroke. */
  private flukeSpan = 0;
  // Scratch outputs of sampleShark(), to avoid allocating per sample.
  private hitFlag = 0;
  private hitShade = 0;
  private hitS = 0;
  private hitV = 0;
  /** Signed fraction of the body's half-width: 0 on the spine, ±1 at the flanks, 2 off the body. */
  private hitAcross = 0;
  private hitDist = 0;
  private hitSeg = 0;

  /** Cells holding a fish this frame (frame stamp); the wake skips them. */
  private fishStamp = new Uint32Array(0);
  private frameId = 0;
  /** Fish cells bucketed by brightness, so each bucket is one fillStyle. */
  private fishBuckets: number[][] = Array.from({ length: FISH_LEVELS }, () => []);

  constructor(private canvas: HTMLCanvasElement, palette: PondPalette) {
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("2D canvas unavailable");
    this.ctx = ctx;
    this.palette = palette;
    this.buildStyles();
  }

  get cellWidth() {
    return this.cw;
  }

  get cellHeight() {
    return this.ch;
  }

  setFontFamily(family: string) {
    if (family) this.fontFamily = family;
  }

  setPalette(palette: PondPalette) {
    this.palette = palette;
    this.buildStyles();
  }

  private buildStyles() {
    const { light, ink, bg, accent } = this.palette;
    const [r, g, b] = ink;
    const wakeMax = light ? 0.45 : 0.5;
    this.wakeStyles = Array.from({ length: WAKE_LEVELS }, (_, l) =>
      `rgba(${r},${g},${b},${(((l + 1) / WAKE_LEVELS) * wakeMax).toFixed(3)})`);
    // Fish are texture, not subject: kept a step quieter than the sharks.
    const fishMax = light ? 0.45 : 0.55;
    this.fishStyles = Array.from({ length: FISH_LEVELS }, (_, l) =>
      `rgba(${r},${g},${b},${(((l + 1) / FISH_LEVELS) * fishMax).toFixed(3)})`);

    const [orange, deep] = [accent[0], accent[accent.length - 1]];
    const white: Rgb = [255, 255, 255];
    this.hi = light
      ? [scale(deep, 0.78), deep, mix(deep, orange, 0.5), orange, mix(orange, white, 0.25), mix(orange, white, 0.45)]
      : [scale(deep, 0.55), scale(deep, 0.8), deep, mix(deep, orange, 0.55), orange, mix(orange, [255, 236, 210], 0.45)];
    // Dark page: the hide is the page's ink, shaded down. Paper: a mid grey between ink and paper.
    this.hide = light ? mix(ink, bg, 0.4) : ink;
  }

  resize(width: number, height: number, dpr: number) {
    const prevCols = this.cols;
    const prevRows = this.rows;
    this.width = width;
    this.height = height;
    this.dpr = dpr;
    // Near-square tiles, big enough that each etched glyph reads.
    this.cw = clamp(Math.round(width / 125), 8, 12);
    this.ch = this.cw + 2;
    this.cols = Math.ceil(width / this.cw);
    this.rows = Math.ceil(height / this.ch);

    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);

    const n = this.cols * this.rows;
    if (this.cols !== prevCols || this.rows !== prevRows) {
      this.energy = new Float32Array(n);
      this.energyTmp = new Float32Array(n);
      this.heat = new Float32Array(n);
      this.cellDim = new Float32Array(n).fill(1);
      this.sharkFlag = new Uint8Array(n);
      this.sharkShade = new Float32Array(n);
      this.sharkTone = new Float32Array(n);
      this.sharkPaint = new Uint8Array(n);
      this.sharkKey = new Uint32Array(n);
      this.sharkKeep = new Float32Array(n);
      this.sharkKind = new Uint8Array(n);
      this.sharkShadow = new Uint8Array(n);
      this.fishStamp = new Uint32Array(n);
    }
  }

  /**
   * Fade the pond under these canvas-space boxes (each a line of text), easing
   * back in over a wide oval around them, so the water thins around the words
   * and never shows an edge. The fade reaches farther from big type than small.
   */
  setDimBoxes(boxes: Box[]) {
    const { cols, rows, cw, ch, cellDim } = this;
    cellDim.fill(1);
    for (const b of boxes) {
      const padY = Math.max(ch * 2.5, (b.bottom - b.top) * 0.9);
      const padX = padY * 1.6;
      const c0 = Math.max(0, Math.floor((b.left - padX) / cw));
      const c1 = Math.min(cols - 1, Math.floor((b.right + padX) / cw));
      const r0 = Math.max(0, Math.floor((b.top - padY) / ch));
      const r1 = Math.min(rows - 1, Math.floor((b.bottom + padY) / ch));
      for (let r = r0; r <= r1; r++) {
        const y = r * ch + ch / 2;
        const dy = Math.max(b.top - y, 0, y - b.bottom) / padY;
        for (let c = c0; c <= c1; c++) {
          const x = c * cw + cw / 2;
          const d = Math.hypot(Math.max(b.left - x, 0, x - b.right) / padX, dy);
          if (d >= 1) continue;
          const v = DIM_UNDER_CONTENT + (1 - DIM_UNDER_CONTENT) * smoothstep(0.08, 1, d);
          const i = r * cols + c;
          if (v < cellDim[i]) cellDim[i] = v;
        }
      }
    }
  }

  render(world: World, dt: number) {
    const { ctx, dpr, cols, ch } = this;
    if (cols === 0) return;
    const t = world.time;

    this.consumeEvents(world);
    this.rasterizeSharks(world.sharks, t);
    this.depositWake(world);
    this.dragWake();
    this.diffuse(dt);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = rgb(this.palette.bg);
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.font = `600 ${Math.round(ch * 0.72)}px ${this.fontFamily}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    this.markFish(world);
    this.drawShadows();
    this.drawWake();
    this.drawRipples(world);
    this.drawSwirl(world);
    this.drawFood(world);
    this.drawHeat();
    this.drawFish();
    this.drawSharks(t);
    this.drawSpouts(world);
    this.drawBites(world);
    ctx.globalAlpha = 1;
  }

  // ── colour ──────────────────────────────────────────────────────────

  /** rgb() of `c` pulled toward the page colour: keep = 1 leaves it, 0 is the page. */
  private css(c: Rgb, keep: number) {
    return rgb(mix(this.palette.bg, c, keep));
  }

  /**
   * A tile of plain hide at lit-ness `lum` (0 shadow → 1 lit), tinted per
   * species. Dark page: grey stepping up toward the ink as the light hits.
   * Paper: a wash of grey that's heavier in shadow, paler where lit.
   */
  private hideTile(lum: number, tint: Rgb): Rgb {
    const { light, bg } = this.palette;
    const base: Rgb = [this.hide[0] * tint[0], this.hide[1] * tint[1], this.hide[2] * tint[2]];
    return mix(bg, base, light ? 0.8 - 0.26 * lum : 0.16 + 0.66 * lum);
  }

  /**
   * The orca's hide at lit-ness `lum`: a charcoal black that still reads on a
   * dark page, and white eye patches that are the brightest thing on it. On
   * paper the black is near the ink and the white is the paper itself.
   */
  private orcaTile(paint: number, lum: number): Rgb {
    const { light, bg, ink } = this.palette;
    if (paint === PAINT_WHITE) return mix(bg, ink, light ? 0.04 + 0.05 * (1 - lum) : 0.82 + 0.16 * lum);
    // A cool, glossy black: a touch of blue keeps it from reading as a hole in a dark page.
    const black: Rgb = light ? ink : [ink[0] * 0.9, ink[1] * 0.95, ink[2] * 1.08];
    return mix(bg, black, light ? 0.9 - 0.2 * lum : 0.17 + 0.2 * lum);
  }

  /**
   * Where a marking cell sits on the orange ramp: lit-ness sets most of it,
   * a slow body-pinned grain varies the hue within a patch like real pigment,
   * and a band of shine travels down the body, like light over wet skin.
   */
  private toneAt(s: number, across: number, lum: number, lean: number, t: number) {
    const id = this.sharkId;
    const grain = (noise2(s * 9 + id, across * 2.2, id + 21) - 0.5) * 0.25;
    const sheen = Math.max(0, Math.sin(s * 11 - t * 1.8 + id) - 0.7) / 0.3;
    return 0.12 + 0.78 * lum + lean + grain + sheen * 0.3;
  }

  // ── simulation → field ──────────────────────────────────────────────

  private cellIndex(x: number, y: number) {
    const c = Math.floor(x / this.cw);
    const r = Math.floor(y / this.ch);
    if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) return -1;
    return r * this.cols + c;
  }

  private stamp(field: Float32Array, x: number, y: number, radius: number, amount: number) {
    const c0 = Math.floor(x / this.cw);
    const r0 = Math.floor(y / this.ch);
    for (let r = r0 - radius; r <= r0 + radius; r++) {
      for (let c = c0 - radius; c <= c0 + radius; c++) {
        if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) continue;
        const d = Math.hypot(c - c0, (r - r0) * 1.2);
        if (d > radius + 0.5) continue;
        const i = r * this.cols + c;
        field[i] = Math.min(1.6, field[i] + amount * (1 - d / (radius + 1)));
      }
    }
  }

  private consumeEvents(world: World) {
    for (const e of world.events) {
      if (e.kind === "eat") {
        this.stamp(this.heat, e.x, e.y, 2, 1);
        this.stamp(this.energy, e.x, e.y, 3, 0.9);
      } else if (e.kind === "bite") {
        this.stamp(this.energy, e.x, e.y, 3, 0.8);
      } else if (e.kind === "feed") {
        this.stamp(this.energy, e.x, e.y, 4, 0.9);
      } else {
        this.drift += (e.dir ?? 1) * 3;
      }
    }
    world.events.length = 0;
  }

  private depositWake(world: World) {
    const { energy } = this;
    for (const f of world.fish) {
      if (!f.alive) continue;
      const i = this.cellIndex(f.x, f.y);
      if (i >= 0) energy[i] = Math.min(1.6, energy[i] + 0.012 + f.alarm * 0.03);
    }
    for (const sh of world.sharks) {
      // The tail sweeps the most water, and a beating tail churns it hardest.
      const churn = 0.02 + sh.beat * 0.06 + sh.speed * 0.0009;
      for (let k = SHARK_NODES - 6; k < SHARK_NODES; k++) {
        const i = this.cellIndex(sh.nodes[k * 2], sh.nodes[k * 2 + 1]);
        if (i >= 0) energy[i] = Math.min(1.6, energy[i] + churn);
      }
    }
    if (world.pointer.active) {
      this.stamp(energy, world.pointer.x, world.pointer.y, 1, 0.08);
    }
  }

  /** After a surge, slide the whole wake field a row per frame, so the water visibly moves. */
  private dragWake() {
    if (Math.abs(this.drift) < 1) return;
    const { energy, cols } = this;
    const n = energy.length;
    if (this.drift > 0) {
      energy.copyWithin(cols, 0, n - cols);
      energy.fill(0, 0, cols);
      this.drift -= 1;
    } else {
      energy.copyWithin(0, cols, n);
      energy.fill(0, n - cols, n);
      this.drift += 1;
    }
  }

  /** Blur + decay so wakes spread out like ripples and fade. */
  private diffuse(dt: number) {
    const { cols, rows, energy, energyTmp: tmp, heat } = this;
    const decay = Math.exp(-dt * 1.5);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        const l = c > 0 ? energy[i - 1] : energy[i];
        const rt = c < cols - 1 ? energy[i + 1] : energy[i];
        const u = r > 0 ? energy[i - cols] : energy[i];
        const d = r < rows - 1 ? energy[i + cols] : energy[i];
        tmp[i] = (energy[i] * 4 + l + rt + u + d) * 0.125 * decay;
      }
    }
    this.energy = tmp;
    this.energyTmp = energy;
    const heatDecay = Math.exp(-dt * 2.2);
    for (let i = 0; i < heat.length; i++) heat[i] *= heatDecay;
  }

  // ── sharks ──────────────────────────────────────────────────────────

  /**
   * Classify one point against the current shark (spine/arc already built).
   * Body coordinates: s along the spine (0 snout → 1 tail), v across it.
   * Only spine segments `from`..`to` are searched, which is all a sub-sample
   * next to an already-classified point needs. Writes hit* fields and returns
   * whether the point is on the shark.
   */
  private sampleShark(px: number, py: number, L: number, from = 0, to = SHARK_NODES - 2) {
    const { spine, arc } = this;
    let best = Infinity;
    let bestS = 0;
    let bestSign = 1;
    let bestNx = 0;
    let bestNy = 0;
    for (let k = from; k <= to; k++) {
      const ax = spine[k * 2];
      const ay = spine[k * 2 + 1];
      const sx = spine[(k + 1) * 2] - ax;
      const sy = spine[(k + 1) * 2 + 1] - ay;
      const len2 = sx * sx + sy * sy || 1;
      const u = clamp(((px - ax) * sx + (py - ay) * sy) / len2, 0, 1);
      const qx = ax + sx * u;
      const qy = ay + sy * u;
      const d2 = (px - qx) ** 2 + (py - qy) ** 2;
      if (d2 < best) {
        best = d2;
        const len = Math.sqrt(len2);
        bestS = (arc[k] + u * len) / this.arcTotal;
        bestSign = sx * (py - ay) - sy * (px - ax) >= 0 ? 1 : -1;
        bestNx = (-sy / len) * bestSign;
        bestNy = (sx / len) * bestSign;
        this.hitSeg = k;
      }
    }

    const a = Math.sqrt(best);
    const s = bestS;
    const u = s * L;
    const shape = this.shape;
    const w = shape.halfWidth(s) * L;
    this.hitDist = a;
    this.hitS = s;
    this.hitV = a * bestSign;
    this.hitAcross = 2;

    const head = this.shape.head;
    if (head && u < L * (head.sweep + head.depth + head.notch)) {
      // Cephalofoil: a wide wing across the snout, its tips swept back toward the eyes,
      // and on a great hammerhead a shallow notch in the middle of the front edge.
      const span = L * head.span;
      const r = a / span;
      const front = L * head.sweep * r * r + L * head.notch * Math.max(0, 1 - r / 0.14);
      // Full depth almost to the tips, so the wing reads as a solid bar rather than a thin line.
      const depth = L * head.depth * (1 - 0.2 * r * r * r * r);
      if (r <= 1 && u >= front && u <= front + depth) {
        this.hitFlag = r > 0.84 ? FLAG_EYE : FLAG_BODY;
        this.hitShade = r > 0.84 ? 0 : 0.62 - 0.2 * r + (u < front + L * 0.012 ? 0.1 : 0);
        this.hitAcross = r * bestSign * 0.3;
        return true;
      }
    }

    if (a <= w) {
      const across = a / (w || 1);
      this.hitAcross = across * bestSign;
      // Rounded back lit from the top-left; flanks fall off into shadow.
      const facing = (bestNx * -0.6 + bestNy * -0.8) * across;
      let shade = 0.58 - across * across * 0.42 + facing * 0.26;
      let flag = FLAG_BODY;
      if (s > shape.dorsal[0] && s < shape.dorsal[1] && across < 0.3) {
        // First dorsal fin, catching the light.
        flag = FLAG_RIDGE;
        shade = 1;
      } else if (s > shape.secondDorsal[0] && s < shape.secondDorsal[1] && across < 0.4) {
        shade = Math.max(shade, 0.82);
      } else if (shape.eye && s > shape.eye[0] && s < shape.eye[1] && across > 0.6) {
        flag = FLAG_EYE;
        shade = 0;
      } else if (s > shape.gills[0] && s < shape.gills[1] && across > 0.58) {
        // Five gill slits.
        if (Math.floor(((s - shape.gills[0]) / (shape.gills[1] - shape.gills[0])) * 5) % 2 === 0) shade *= 0.45;
      } else if (s < 0.05) {
        // Pale snout tip.
        shade = Math.max(shade, 0.7);
      } else if (shape === SHAPES.zebra && s > 0.08 && s < 0.55 && (across < 0.1 || Math.abs(across - 0.6) < 0.08)) {
        // Zebra sharks carry pale ridges down the back.
        shade = Math.max(shade, 0.8);
      } else if (this.marked(s, a * bestSign, L, across)) {
        flag = FLAG_MARK;
      }
      this.hitFlag = flag;
      this.hitShade = shade;
      return true;
    }

    const flukes = shape.flukes;
    if (flukes && s >= flukes.from) {
      // Horizontal flukes: a swept-back wing either side of the tail stock, notched in the middle
      // of the trailing edge. `q` runs from the stock (0) out to the tip (1).
      const q = a / (L * this.flukeSpan);
      const len = 1 - flukes.from;
      const front = flukes.from + len * (0.15 + 0.55 * Math.pow(q, 1.4));
      const back = 1 - len * 0.28 * (1 - q);
      if (q <= 1 && s >= front && s <= back) {
        this.hitFlag = FLAG_FIN;
        this.hitShade = 0.44 - 0.12 * q;
        return true;
      }
    }

    const paddle = shape.paddle;
    if (paddle) {
      // A rounded flipper: an ellipse leaning back and out from its root on the body's edge.
      const flare = bestSign > 0 ? this.flareRight : this.flareLeft;
      const reach = paddle.reach * flare;
      const du = s - paddle.root;
      const da = a / L - shape.halfWidth(paddle.root) * 0.85;
      const along = du * Math.cos(paddle.lean) + da * Math.sin(paddle.lean) - reach;
      const across = -du * Math.sin(paddle.lean) + da * Math.cos(paddle.lean);
      if ((along / reach) ** 2 + (across / paddle.width) ** 2 <= 1) {
        this.hitFlag = FLAG_FIN;
        this.hitShade = 0.36 + 0.24 * clamp(-along / reach, 0, 1);
        return true;
      }
    } else {
      const tip = bestSign > 0 ? this.finTipRight : this.finTipLeft;
      const [p0, p1, p2] = shape.pectoral;
      if (
        inTriangle(u, a, L * p0, 0, L * p1, 0, L * p2, tip) &&
        // Falcate (sickle) fins get a concave trailing edge.
        !(shape.falcate && inTriangle(u, a, L * p1, 0, L * (p1 + (p2 - p1) * 0.33), tip * 0.55, L * p2, tip))
      ) {
        this.hitFlag = this.marked(s, a * bestSign, L, 0) ? FLAG_MARK : FLAG_FIN;
        this.hitShade = 0.38 + 0.22 * (1 - clamp(a / tip, 0, 1));
        return true;
      }
    }
    const [v0, v1, v2, vr] = shape.pelvic;
    if (
      (vr > 0 && inTriangle(u, a, L * v0, 0, L * v1, 0, L * v2, L * vr)) ||
      // Forked caudal fin.
      (shape.caudal > 0 && inTriangle(u, a, L * 0.86, 0, L * 0.95, 0, L, L * shape.caudal))
    ) {
      this.hitFlag = FLAG_FIN;
      this.hitShade = 0.36;
      return true;
    }
    return false;
  }

  /** Whether a body point (s along, v across) falls on a tiger bar or a zebra spot. */
  private marked(s: number, v: number, L: number, across: number) {
    if (this.shape === SHAPES.tiger) {
      // Wavy vertical bars over the back half, fading out toward the head.
      if (s < 0.2 || s > 0.9 || across > 0.85) return false;
      const wobble = 0.35 * Math.sin((v / L) * 25 + s * 5);
      const bar = Math.sin(s * Math.PI * 2 * 9 + wobble);
      return bar > 0.65 - 0.5 * smoothstep(0.2, 0.42, s) + 0.4 * smoothstep(0.8, 0.9, s);
    }
    if (this.shape === SHAPES.zebra) {
      // Leopard spots on a jittered grid, so they ride along with the skin.
      if (s < 0.07) return false;
      const gu = (s * L) / (L * 0.06);
      const gv = v / (L * 0.045);
      const cu = Math.floor(gu);
      const cv = Math.floor(gv);
      const jx = hash3(cu, cv, this.sharkId) * 0.5 + 0.25;
      const jy = hash3(cu, cv, this.sharkId + 11) * 0.5 + 0.25;
      return (gu - cu - jx) ** 2 + (gv - cv - jy) ** 2 < 0.08;
    }
    return false;
  }

  /** Whether a body point lands on one of this shark's orange patches; the flanks always stay grey. */
  private inMarking(m: Markings, s: number, across: number) {
    if (Math.abs(across) > 0.92) return false;
    // Ragged edges, so patches read as painted markings rather than ellipses.
    const ragged = (noise2(s * 14 + this.sharkId, across * 3, this.sharkId + 3) - 0.5) * 0.6;
    for (const p of m.patches) {
      if (((s - p.s) / p.rs) ** 2 + ((across - p.a) / p.ra) ** 2 < 1 + ragged) return true;
    }
    return false;
  }

  private markingsOf(sh: Shark) {
    let m = this.markings.get(sh.id);
    if (!m) {
      m = sharkMarkings(sh);
      this.markings.set(sh.id, m);
    }
    return m;
  }

  /**
   * Build a smooth, undulating render spine from the sim spine, then
   * supersample every cell in the shark's bounding box against the shape.
   * Fully covered cells become solid skin; partial cells become edge tiles.
   * Deeper sharks go first, so the ones near the surface glide over them.
   */
  private rasterizeSharks(sharks: Shark[], t: number) {
    const { sharkFlag, sharkShade, sharkTone, sharkPaint, sharkKey, sharkKeep, sharkKind, sharkShadow, spine, arc, cw, ch, cols, rows } = this;
    const light = this.palette.light;
    sharkFlag.fill(0);
    sharkShadow.fill(0);
    const diag = Math.hypot(cw, ch);

    for (const sh of [...sharks].sort((a, b) => a.depth - b.depth)) {
      const L = sh.length;
      const N = SHARK_NODES;
      const n = sh.nodes;
      // The body only undulates while the tail beats; a coasting shark holds almost straight.
      // An orca strokes its flukes up and down, so from above its body barely sways.
      const orca = sh.kind === "orca";
      const swim = (0.2 + 1.1 * sh.beat) * (orca ? 0.3 : 1);
      this.shape = SHAPES[sh.kind];
      this.sharkId = sh.id;
      const kindIndex = KINDS.indexOf(sh.kind);
      const marks = this.markingsOf(sh);
      // A shark at the surface is crisp; one in the deep sinks toward the page colour.
      const keep = light ? 0.95 * (0.5 + 0.5 * sh.depth) : 0.94 * (0.38 + 0.62 * sh.depth);

      // Travelling body wave, growing toward the tail.
      for (let k = 0; k < N; k++) {
        const s = k / (N - 1);
        const a = Math.max(0, k - 1);
        const b = Math.min(N - 1, k + 1);
        let tx = n[a * 2] - n[b * 2];
        let ty = n[a * 2 + 1] - n[b * 2 + 1];
        const tl = Math.hypot(tx, ty) || 1;
        tx /= tl;
        ty /= tl;
        const amp = L * 0.04 * (0.05 + 0.95 * Math.pow(s, 2.2)) * swim;
        const off = amp * Math.sin(sh.phase - s * 4.6);
        spine[k * 2] = n[k * 2] - ty * off;
        spine[k * 2 + 1] = n[k * 2 + 1] + tx * off;
      }
      arc[0] = 0;
      for (let k = 1; k < N; k++) {
        arc[k] =
          arc[k - 1] +
          Math.hypot(spine[k * 2] - spine[(k - 1) * 2], spine[k * 2 + 1] - spine[(k - 1) * 2 + 1]);
      }
      this.arcTotal = arc[N - 1] || 1;

      // Fins tuck in during a burst and scull in turn while coasting; banking into a turn,
      // the inside fin foreshortens and the outside one spreads.
      const spread = 1 - 0.25 * sh.beat;
      const scull = 0.16 * (1 - sh.beat) * Math.sin(sh.finPhase);
      const bank = clamp(sh.turn * 0.45, -0.35, 0.35);
      this.flareRight = (spread - scull) * (1 - bank);
      this.flareLeft = (spread + scull) * (1 + bank);
      const reachFin = this.shape.pectoral[3];
      this.finTipRight = L * reachFin * this.flareRight;
      this.finTipLeft = L * reachFin * this.flareLeft;
      // Seen from above, flukes stroking up and down look narrower at the top and bottom of each stroke.
      if (this.shape.flukes) this.flukeSpan = this.shape.flukes.span * (0.72 + 0.28 * Math.abs(Math.cos(sh.phase)));

      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (let k = 0; k < N; k++) {
        minX = Math.min(minX, spine[k * 2]);
        maxX = Math.max(maxX, spine[k * 2]);
        minY = Math.min(minY, spine[k * 2 + 1]);
        maxY = Math.max(maxY, spine[k * 2 + 1]);
      }
      const reach = L * 0.3;
      const c0 = Math.max(0, Math.floor((minX - reach) / cw));
      const c1 = Math.min(cols - 1, Math.floor((maxX + reach) / cw));
      const r0 = Math.max(0, Math.floor((minY - reach) / ch));
      const r1 = Math.min(rows - 1, Math.floor((maxY + reach) / ch));
      if (c0 > c1 || r0 > r1) continue;

      const skipBeyond = reach + diag;
      // Near the surface the shadow falls farther away on the floor.
      const shadowDc = Math.round((L * 0.06 * sh.depth) / cw) + 1;
      const shadowDr = Math.round((L * 0.045 * sh.depth) / ch) + 1;

      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          const x = c * cw;
          const y = r * ch;
          const centerHit = this.sampleShark(x + cw / 2, y + ch / 2, L);
          if (!centerHit && this.hitDist > skipBeyond) {
            // Distance to the spine changes by at most a cell per cell, so skip the ones that can't reach it.
            c += Math.max(0, Math.floor((this.hitDist - skipBeyond) / cw));
            continue;
          }
          const flag = this.hitFlag;
          const shade = this.hitShade;
          const s = this.hitS;
          const v = this.hitV;
          const across = this.hitAcross;

          let hits = centerHit ? 1 : 0;
          // A cell well inside the body can't have a sub-sample outside it.
          const inside =
            centerHit &&
            flag !== FLAG_FIN &&
            s > 0.04 &&
            s < 0.8 &&
            this.shape.halfWidth(s) * L - this.hitDist > diag * 0.35;
          if (inside) hits = 5;
          else {
            const from = Math.max(0, this.hitSeg - 2);
            const to = Math.min(N - 2, this.hitSeg + 2);
            for (let k = 0; k < SUBSAMPLES.length; k += 2) {
              if (this.sampleShark(x + SUBSAMPLES[k] * cw, y + SUBSAMPLES[k + 1] * ch, L, from, to)) hits++;
            }
          }
          if (hits === 0) continue;
          const coverage = hits / 5;

          const i = r * cols + c;
          // Body-anchored key so each glyph rides along with the skin.
          const key = (hash3(Math.round(s * 52), Math.round(v / (cw * 0.9)), sh.id) * 4294967295) >>> 0;
          sharkKey[i] = key;
          sharkKeep[i] = keep;
          sharkKind[i] = kindIndex;

          sharkPaint[i] = orca ? PAINT_BLACK : PAINT_GREY;
          if (centerHit && coverage >= 0.6) {
            // The mouth opens as the shark closes in on food.
            const mouth = flag === FLAG_BODY && sh.gulp > 0.5 && s < 0.04 && Math.abs(across) < 0.6;
            sharkFlag[i] = mouth ? FLAG_EYE : flag;
            sharkShade[i] = shade;
            let tone = -1;
            if (orca && flag === FLAG_BODY && inEyePatch(s, across)) sharkPaint[i] = PAINT_WHITE;
            else if (flag === FLAG_MARK) tone = this.toneAt(s, across, 0.5, marks.lean, t);
            else if (flag === FLAG_RIDGE && marks.dorsal) tone = this.toneAt(s, across, 1, marks.lean, t);
            else if ((flag === FLAG_BODY || flag === FLAG_RIDGE) && this.inMarking(marks, s, across)) {
              tone = this.toneAt(s, across, shade, marks.lean, t);
            }
            sharkTone[i] = tone;
            const sc = c + shadowDc;
            const sr = r + shadowDr;
            if (sc < cols && sr < rows) sharkShadow[sr * cols + sc] = 1;
          } else {
            sharkFlag[i] = FLAG_EDGE;
            sharkShade[i] = coverage;
            sharkTone[i] = -1;
          }
        }
      }
    }
  }

  private drawSharks(t: number) {
    const { ctx, cols, rows, cw, ch, sharkFlag, sharkShade, sharkTone, sharkPaint, sharkKey, sharkKeep, sharkKind, cellDim, hi } = this;
    const { light, bg, ink } = this.palette;
    // Glyphs are etched in a darker shade of the tile they sit on.
    const etch = light ? 0.45 : 0.42;
    const eyeTile: Rgb = light ? mix(bg, ink, 0.85) : [20, 20, 26];
    const eyeGlyph: Rgb = light ? mix(ink, bg, 0.85) : mix(bg, ink, 0.9);
    const n = cols * rows;
    for (let i = 0; i < n; i++) {
      const flag = sharkFlag[i];
      if (!flag) continue;
      const x = (i % cols) * cw;
      const y = ((i / cols) | 0) * ch;
      const key = sharkKey[i];
      const keep = sharkKeep[i] * cellDim[i];
      // Under text a shark fades out cell by cell; a near-invisible cell isn't drawn
      // at all, so no flat square of tile covers the water there.
      if (cellDim[i] < 0.35 && keep < 0.08) continue;
      const tint = SOFT_TINTS[sharkKind[i]];

      const paint = sharkPaint[i];

      if (flag === FLAG_EDGE) {
        // The soft silhouette: a pale tile, part-covered, with the odd dot.
        const tile = paint === PAINT_GREY ? this.hideTile(0.35, tint) : this.orcaTile(PAINT_BLACK, 0.35);
        const tileKeep = keep * sharkShade[i] * 0.55;
        ctx.fillStyle = this.css(tile, tileKeep);
        ctx.fillRect(x + 1, y + 1, cw - 1, ch - 1);
        if ((key >>> 5) % 3 === 0) {
          ctx.fillStyle = this.css(scale(tile, etch), keep * 0.6);
          ctx.fillText(".", x + cw / 2, y + ch / 2 + 1);
        }
        continue;
      }

      const lum = sharkShade[i];
      const tone = sharkTone[i];
      let tile: Rgb;
      let glyph: string;
      let tileKeep = keep;
      let glyphKeep = keep;
      let mark: Rgb | null = null;
      if (flag === FLAG_EYE) {
        tile = eyeTile;
        glyph = "o";
        mark = eyeGlyph;
      } else if (paint !== PAINT_GREY && tone < 0) {
        // The orca: black hide etched a shade lighter, white eye patches etched a shade darker.
        tile = this.orcaTile(paint, flag === FLAG_FIN ? lum * 0.85 : lum);
        glyph = SKIN_GLYPHS[clamp(Math.round((1 - lum) * 4) + ((key >>> 4) % 3), 0, SKIN_GLYPHS.length - 1)];
        mark = paint === PAINT_WHITE ? scale(tile, light ? 0.7 : 0.62) : mix(tile, light ? bg : ink, light ? 0.32 : 0.22);
        glyphKeep = keep * 0.7;
      } else if (tone >= 0) {
        tile = ramp(hi, tone);
        glyph = SKIN_GLYPHS[clamp(Math.round((1 - lum) * 4) + ((key >>> 4) % 3), 0, SKIN_GLYPHS.length - 1)];
      } else if (flag === FLAG_FIN) {
        tile = this.hideTile(lum * 0.85, tint);
        glyph = FIN_GLYPHS[(key >>> 8) % FIN_GLYPHS.length];
        tileKeep = keep * 0.82;
        glyphKeep = keep * 0.5;
      } else {
        tile = this.hideTile(lum, tint);
        glyph = SKIN_GLYPHS[clamp(Math.round((1 - lum) * 4) + ((key >>> 4) % 3), 0, SKIN_GLYPHS.length - 1)];
        // Plain hide is etched lightly, so the orange markings carry the pattern.
        glyphKeep = keep * 0.6;
      }

      // Now and then a tile glints, on a staggered clock.
      const tick = Math.floor(t * 1.4 + (key % 997) / 97);
      if (flag !== FLAG_EYE && hash3(key, tick, 7) < 0.03) tile = mix(tile, bg, 0.45);

      const shown = mix(bg, tile, tileKeep);
      ctx.fillStyle = rgb(shown);
      ctx.fillRect(x + 1, y + 1, cw - 1, ch - 1);
      // Composite the glyph over the tile it sits on, faded by depth like the tile.
      const ink2 = mark ?? scale(tile, etch);
      ctx.fillStyle = rgb(mix(shown, mix(bg, ink2, keep), Math.min(1, glyphKeep / Math.max(keep, 1e-3))));
      ctx.fillText(glyph, x + cw / 2, y + ch / 2 + 1);
    }
  }

  /** Each shark's shadow on the floor: a scatter of colons offset down and to the right. */
  private drawShadows() {
    const { ctx, cols, cw, ch, sharkShadow, sharkFlag, cellDim } = this;
    const { light, ink } = this.palette;
    const shadow: Rgb = light ? scale(ink, 2.2) : [0, 0, 0];
    const strength = light ? 0.28 : 0.6;
    let last = -1;
    for (let i = 0; i < sharkShadow.length; i++) {
      if (!sharkShadow[i] || sharkFlag[i]) continue;
      // Quantised so runs of shadow share one fillStyle.
      const k = Math.round(strength * cellDim[i] * 8) / 8;
      if (k <= 0) continue;
      if (k !== last) {
        ctx.fillStyle = this.css(shadow, k);
        last = k;
      }
      ctx.fillText(":", (i % cols) * cw + cw / 2, ((i / cols) | 0) * ch + ch / 2 + 1);
    }
  }

  // ── fish, wake, ripples, food, heat ─────────────────────────────────

  /**
   * Snap each fish to a cell and bucket it by brightness: far fish are dim,
   * near fish brighter, and turning or panicking fish glint. Nearer fish
   * claim a cell first when two land in the same one.
   */
  private markFish(world: World) {
    const { fishStamp, fishBuckets, sharkFlag, cellDim } = this;
    const frame = ++this.frameId;
    for (const bucket of fishBuckets) bucket.length = 0;
    for (let pass = 0; pass < 2; pass++) {
      for (const f of world.fish) {
        if (!f.alive || (f.depth > 0.78 ? 0 : 1) !== pass) continue;
        const i = this.cellIndex(f.x, f.y);
        if (i < 0 || fishStamp[i] === frame || sharkFlag[i]) continue;
        fishStamp[i] = frame;
        const glint = clamp(Math.abs(f.turn) / 3.5, 0, 1);
        const v = (0.3 + (0.4 * (f.depth - 0.55)) / 0.45 + 0.3 * Math.max(glint, f.alarm)) * cellDim[i];
        fishBuckets[clamp(Math.floor(v * FISH_LEVELS), 0, FISH_LEVELS - 1)].push(i);
      }
    }
  }

  private drawFish() {
    const { ctx, cw, ch, cols, fishBuckets } = this;
    for (let b = 0; b < fishBuckets.length; b++) {
      const bucket = fishBuckets[b];
      if (!bucket.length) continue;
      ctx.fillStyle = this.fishStyles[b];
      for (const i of bucket) {
        ctx.fillText("-", (i % cols) * cw + cw / 2, ((i / cols) | 0) * ch + ch / 2 + 1);
      }
    }
  }

  /** Where a fish was taken: a brief orange flicker that cools and fades. */
  private drawHeat() {
    const { ctx, heat, cols, cw, ch, cellDim } = this;
    const [hot, deep] = [this.palette.accent[0], this.palette.accent[this.palette.accent.length - 1]];
    for (let i = 0; i < heat.length; i++) {
      const h = heat[i] * cellDim[i];
      if (h < 0.08) continue;
      const col = i % cols;
      const row = (i / cols) | 0;
      const c = h > 0.5 ? hot : deep;
      ctx.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${Math.min(1, h * (h > 0.5 ? 1 : 1.6)).toFixed(2)})`;
      ctx.fillText(h > 0.6 ? "*" : "·", col * cw + cw / 2, row * ch + ch / 2 + 1);
    }
  }

  /**
   * Rings spreading from wherever the water was broken: an outer ring of
   * strokes that run along the circle, and a fainter ring of dots behind it.
   * Stronger disturbances spread faster, farther and brighter.
   */
  private drawRipples(world: World) {
    const { ctx, cw, ch, cols, rows, cellDim, sharkFlag, fishStamp, frameId } = this;
    const ink = this.palette.ink;
    const peak = this.palette.light ? 0.6 : 0.65;
    for (const rp of world.ripples) {
      const age = world.time - rp.born;
      const fade = Math.pow(1 - age / rippleLife(rp), 1.5) * rp.strength;
      if (fade <= 0.01) continue;
      for (let ring = 0; ring < 2; ring++) {
        const radius = Math.max(0, age - ring * 0.45) * RIPPLE_SPEED * (0.7 + 0.5 * rp.strength);
        if (radius < 2) continue;
        const band = cw * 0.6;
        const c0 = Math.max(0, Math.floor((rp.x - radius - cw) / cw));
        const c1 = Math.min(cols - 1, Math.floor((rp.x + radius + cw) / cw));
        const r0 = Math.max(0, Math.floor((rp.y - radius - ch) / ch));
        const r1 = Math.min(rows - 1, Math.floor((rp.y + radius + ch) / ch));
        const alpha = peak * fade * (ring === 0 ? 1 : 0.55);
        for (let row = r0; row <= r1; row++) {
          for (let col = c0; col <= c1; col++) {
            const i = row * cols + col;
            if (sharkFlag[i] || fishStamp[i] === frameId) continue;
            const x = col * cw + cw / 2;
            const y = row * ch + ch / 2;
            const dx = x - rp.x;
            const dy = y - rp.y;
            if (Math.abs(Math.hypot(dx, dy) - radius) > band) continue;
            const a = alpha * cellDim[i];
            if (a < 0.02) continue;
            ctx.fillStyle = `rgba(${ink[0]},${ink[1]},${ink[2]},${a.toFixed(3)})`;
            // The ring's tangent is perpendicular to the radius.
            ctx.fillText(ring === 0 ? strokeAlong(-dy, dx) : ".", x, y + 1);
          }
        }
      }
    }
  }

  /**
   * While a pair circles a resting cursor: a small ring of strokes around it
   * with one bright stretch chasing round the way they swim, fading behind.
   */
  private drawSwirl(world: World) {
    const sw = world.swirl;
    if (sw.strength < 0.03) return;
    const { ctx, cw, ch, cols, sharkFlag, cellDim } = this;
    const { ink, accent } = this.palette;
    const radius = cw * 2.8;
    const seen = new Map<number, number>();
    for (let k = 0; k < 28; k++) {
      const a = (k / 28) * Math.PI * 2;
      const i = this.cellIndex(sw.x + Math.cos(a) * radius, sw.y + Math.sin(a) * radius * 0.86);
      if (i < 0 || sharkFlag[i]) continue;
      // How far behind the bright head this point is, going round the way the pair swims.
      let lag = ((sw.angle - a) * sw.dir) % (Math.PI * 2);
      if (lag < 0) lag += Math.PI * 2;
      const b = Math.max(0.12, 1 - lag / 2.4);
      if ((seen.get(i) ?? 0) < b) seen.set(i, b);
    }
    for (const [i, b] of seen) {
      const x = (i % cols) * cw + cw / 2;
      const y = ((i / cols) | 0) * ch + ch / 2;
      const head = b > 0.88;
      const c = head ? accent[0] : ink;
      ctx.fillStyle = this.css(c, sw.strength * (head ? 0.9 : 0.2 + 0.5 * b) * (0.5 + 0.5 * cellDim[i]));
      ctx.fillText(head ? "*" : strokeAlong(-(y - sw.y), x - sw.x), x, y + 1);
    }
  }

  /**
   * Food: a pellet drops in (' then .) a little above where it lands, floats
   * as an o that bobs, then dims back to a dot as it sinks out of reach.
   */
  private drawFood(world: World) {
    const { ctx, cw, ch, sharkFlag, cellDim } = this;
    const food = this.palette.food;
    for (const p of world.pellets) {
      const age = world.time - p.born;
      let i: number;
      let glyph: string;
      let alpha: number;
      if (!p.landed) {
        const fall = clamp(age / p.landAt, 0, 1);
        i = this.cellIndex(p.x, p.y - (1 - fall) * ch * 1.5);
        glyph = fall < 0.5 ? "'" : ".";
        alpha = 0.5 + 0.4 * fall;
      } else {
        i = this.cellIndex(p.x, p.y);
        const sink = smoothstep(PELLET_SINK, PELLET_LIFE, age);
        glyph = sink > 0.55 ? "." : "o";
        alpha = (0.8 + 0.2 * Math.sin(age * 3 + p.x)) * (1 - 0.85 * sink);
      }
      if (i < 0 || sharkFlag[i]) continue;
      ctx.fillStyle = this.css(food, alpha * (0.4 + 0.6 * cellDim[i]));
      ctx.fillText(glyph, (i % this.cols) * cw + cw / 2, ((i / this.cols) | 0) * ch + ch / 2 + 1);
    }
  }

  /**
   * An orca's blow, seen from above: a bright burst of spray over the blowhole
   * that flies out in a ring and falls back, * to : to . as it thins. White, so
   * it stands out from the water's dots; in the light theme, ink over the pale
   * water and white over a shark's back.
   */
  private drawSpouts(world: World) {
    const { ctx, cw, ch, cols, sharkFlag } = this;
    const ink = rgb(this.palette.ink);
    const mist = (i: number) => (this.palette.light && !sharkFlag[i] ? ink : "#ffffff");
    for (const sp of world.spouts) {
      const t = (world.time - sp.born) / SPOUT_LIFE;
      const alpha = Math.min(1, 1.1 * Math.pow(1 - t, 1.1));
      if (alpha < 0.03) continue;
      const glyph = t < 0.3 ? "*" : t < 0.62 ? ":" : ".";
      // Composited over whatever is below (often the orca's own back), so the spray stays bright on it.
      ctx.globalAlpha = alpha;
      const centre = this.cellIndex(sp.x, sp.y);
      if (centre >= 0 && t < 0.45) {
        ctx.fillStyle = mist(centre);
        ctx.fillText("*", (centre % cols) * cw + cw / 2, ((centre / cols) | 0) * ch + ch / 2 + 1);
      }
      const radius = sp.size * Math.pow(t, 0.55) + cw * 0.6;
      for (let k = 0; k < SPOUT_DROPS; k++) {
        const a = (k / SPOUT_DROPS) * Math.PI * 2 + sp.born;
        // Droplets fly out at four reaches, so the spray reads as a burst, not a ring.
        const r = radius * SPOUT_REACH[k % SPOUT_REACH.length];
        const i = this.cellIndex(sp.x + Math.cos(a) * r, sp.y + Math.sin(a) * r * 0.85);
        if (i < 0) continue;
        ctx.fillStyle = mist(i);
        ctx.fillText(glyph, (i % cols) * cw + cw / 2, ((i / cols) | 0) * ch + ch / 2 + 1);
      }
    }
    ctx.globalAlpha = 1;
  }

  /** A bite flashes * at the shark's mouth, settling to + and then a dot as the ring takes over. */
  private drawBites(world: World) {
    const { ctx, cw, ch, cols } = this;
    const food = this.palette.food;
    for (const b of world.bites) {
      const i = this.cellIndex(b.x, b.y);
      if (i < 0) continue;
      const t = (world.time - b.born) / BITE_LIFE;
      const glyph = t < 0.35 ? "*" : t < 0.7 ? "+" : ".";
      ctx.fillStyle = this.css(food, 1 - t * t);
      ctx.fillText(glyph, (i % cols) * cw + cw / 2, ((i / cols) | 0) * ch + ch / 2 + 1);
    }
  }

  /**
   * The water moving behind everything that swims: dots where the wake field
   * is stirred, and a swirl (~) where it's churned hard, as behind a beating tail.
   */
  private drawWake() {
    const { ctx, cols, cw, ch, energy, sharkFlag, sharkShadow, fishStamp, frameId, cellDim, wakeStyles } = this;
    let last = -1;
    for (let i = 0; i < energy.length; i++) {
      const e = energy[i];
      if (e <= 0.4 || sharkFlag[i] || sharkShadow[i] || fishStamp[i] === frameId) continue;
      const level = Math.floor((e - 0.4) * 4.5 * cellDim[i]);
      if (level < 0) continue;
      const l = Math.min(WAKE_LEVELS - 1, level);
      if (l !== last) {
        ctx.fillStyle = wakeStyles[l];
        last = l;
      }
      ctx.fillText(e > 0.8 ? "~" : ".", (i % cols) * cw + cw / 2, ((i / cols) | 0) * ch + ch / 2 + 1);
    }
  }
}
