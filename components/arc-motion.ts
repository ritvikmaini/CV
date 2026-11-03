// Where every arc item sits for a position along the arc that can fall
// between two items (0 = the first item active, 1.5 = halfway from the
// second to the third), so the arc can follow a finger or a trackpad between
// steps instead of jumping from one to the next.
//
// At a whole position the layout is the arc's resting one: the active item
// at the anchor, its neighbours cascading out from it with the same gap
// between every pair, measured edge to edge, so the big active item doesn't
// crowd the ones beside it and no title can overlap the next, however tall
// it wraps (see CLAUDE.md, "Height-aware spacing"). Between two whole
// positions every item glides from one resting place to the other, growing or
// shrinking as it goes. Past either end (a drag stretched like a rubber band,
// see rubberBand, or a spring's overshoot) the end's layout just moves on.

/** One entry on the arc: a section, or a branch's entry (experience shows its company as `subtitle`). */
export interface ArcItem {
  label: string;
  subtitle?: string;
  slug?: string;
}

export interface ArcGeometry {
  /** Each item's height at the active size, px. Items are drawn at the active size and scaled down. */
  heights: number[];
  /** Font size, px, at each distance from the active item (0 = the active item). */
  sizes: number[];
  /** The resting distance between neighbouring items' top edges, px, for items one step from the active one. */
  step: number;
  /** The least room kept between an item and the next, px. */
  gap: number;
  /** The active item's top edge, px from the middle of the arc, when item `k` is active. */
  anchor: (k: number) => number;
}

export interface ArcPlace {
  /** Translation from the item's laid-out top (the middle of the arc), px. */
  y: number;
  scale: number;
  /** 0 on the active item, 1 a step or more away. */
  dim: number;
}

/** iOS's rubber band: pulled `x` past the end, the arc gives way less and less, never beyond `limit`. */
export function rubberBand(x: number, limit: number) {
  return (1 - 1 / ((x * 0.55) / limit + 1)) * limit;
}

/** The room between neighbouring items: what the step leaves after a typical item one step from the active one, and at least `gap`. */
function spacing(g: ArcGeometry) {
  const n = g.heights.length;
  const typical = (g.heights.reduce((sum, h) => sum + h, 0) / Math.max(1, n)) * ((g.sizes[1] ?? g.sizes[0]) / g.sizes[0]);
  return Math.max(g.gap, g.step - typical);
}

/** Visual top edges and scales with item `k` active. */
function rest(k: number, g: ArcGeometry) {
  const n = g.heights.length;
  const scale = g.heights.map((_, i) => (g.sizes[Math.min(Math.abs(i - k), g.sizes.length - 1)] ?? g.sizes[0]) / g.sizes[0]);
  const h = (i: number) => g.heights[i] * scale[i];
  const room = spacing(g);
  const top = new Array<number>(n);
  top[k] = g.anchor(k);
  for (let i = k + 1; i < n; i++) top[i] = top[i - 1] + h(i - 1) + room;
  for (let i = k - 1; i >= 0; i--) top[i] = top[i + 1] - h(i) - room;
  return { top, scale };
}

/** How far the arc's items move for one step, px: what a finger drags to go one item on. */
export function travelPerItem(g: ArcGeometry) {
  const n = g.heights.length;
  if (n < 2) return g.step;
  let sum = 0;
  for (let k = 0; k < n - 1; k++) sum += rest(k, g).top[k + 1] - rest(k + 1, g).top[k + 1];
  return Math.max(1, sum / (n - 1));
}

/** Every item's place at position `p` along the arc. */
export function placeAt(p: number, g: ArcGeometry): ArcPlace[] {
  const n = g.heights.length;
  if (n === 0) return [];
  const last = n - 1;
  // Past an end: the end's resting layout, moved on as far as the arc has gone past it.
  const at = Math.max(0, Math.min(last, p));
  const shift = at === p ? 0 : (at - p) * travelPerItem(g);
  const k = Math.min(Math.floor(at), last);
  const f = at - k;
  const a = rest(k, g);
  const b = f > 0 && k < last ? rest(k + 1, g) : a;
  return g.heights.map((height, i) => {
    const top = a.top[i] + (b.top[i] - a.top[i]) * f + shift;
    const scale = a.scale[i] + (b.scale[i] - a.scale[i]) * f;
    // Scaled about its middle, an item's visual top sits (1 − scale)·height/2 below its box's top.
    return { y: top - ((1 - scale) * height) / 2, scale, dim: Math.min(1, Math.abs(i - at)) };
  });
}

/** placeAt for one geometry, worked out once per position: every item of the arc reads the same layout each frame. */
export function placer(g: ArcGeometry) {
  let at = NaN;
  let places: ArcPlace[] = [];
  return (p: number) => {
    if (p !== at) {
      at = p;
      places = placeAt(p, g);
    }
    return places;
  };
}

/** A font size: `[min rem, share of the window's width (vw), max rem]`. */
export type FontSize = readonly [minRem: number, vw: number, maxRem: number];

/**
 * A FontSize in px. With `tall`, a window taller than it is wide sizes by its
 * height instead (`tall` × the vw share, in vh), so a portrait tablet's titles
 * don't shrink to its narrow width.
 */
export function sizePx([minRem, vw, maxRem]: FontSize, width: number, height: number, tall = 0, rem = 16) {
  const fluid = Math.max((vw * width) / 100, (tall * vw * height) / 100);
  return Math.min(maxRem * rem, Math.max(minRem * rem, fluid));
}

/** The same size as a CSS value, so the server render matches. */
export function sizeCss([minRem, vw, maxRem]: FontSize, tall = 0) {
  const fluid = tall ? `max(${vw}vw, ${Math.round(tall * vw * 100) / 100}vh)` : `${vw}vw`;
  return `clamp(${minRem}rem, ${fluid}, ${maxRem}rem)`;
}

/** The phone arc's curve presets: how far its crest reaches into the screen, as a share of the screen's width. */
export const CURVES = { softer: 0.06, subtle: 0.12 } as const;
export type CurvePreset = keyof typeof CURVES;
