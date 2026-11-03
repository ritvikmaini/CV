// Adapted from ascii-sharks (MIT, see LICENSE-ascii-sharks.txt).
//
// Changes for this site: sharks swim like koi in a pond — wandering freely,
// bursts of tail beats then a long glide — and drift between the deep (dim)
// and the surface, where a beating tail or a hard turn sheds rings on the
// water. They steer around measured page content (`avoid`) instead of a fixed
// headline ellipse and bolt from a fast swipe; when the cursor rests, two of
// them come and circle under it once or twice. A click throws a handful of
// food that every shark in range rushes to eat, and once it's gone they spread
// back out. One orca swims among them and blows when it surfaces. `surge`
// lets the arc's scroll engine shove the water so a scroll step visibly moves
// the schools.
/**
 * Artificial-life sim for the hero: tiny fish schools and the sharks that hunt them.
 *
 * Fish: Reynolds boids (separation / alignment / cohesion) in Couzin-style
 * zones, with a blind spot behind each fish. Alarm spreads from fish to fish
 * through the school (a "wave of agitation"), so a whole school bolts even
 * when only its edge can see the shark. Fleeing fish break sideways around the
 * shark's path, which gives the fountain effect seen in real bait balls.
 *
 * Sharks: Reynolds steering (wander + pursuit + separation) on a
 * follow-the-leader spine. Hunger builds over time and drops when they eat.
 * They prefer fish in sparse spots, since dense schools confuse predators,
 * so stragglers get picked off. Eaten fish come back later as new schools
 * swimming in from the edges, which keeps the population steady. Food in the
 * water beats fish: a shark goes for the nearest pellet first.
 */
import { angleDiff, clamp, current, rand, randInt, TAU } from "./math";
import { pickSpecies, SPECIES } from "./species";

export const SHARK_NODES = 20;

export type SharkKind =
  | "classic" | "hammerhead" | "zebra" | "tiger" | "greathammer" | "mako" | "thresher" | "nurse" | "orca";

/**
 * Which sharks to put in the water. `size` scales the base length; a `young`
 * shark keeps to the deeper, dimmer water, which gives the pond depth.
 */
export type SharkSpec = { kind: SharkKind; size: number; young?: boolean };

/** A page element's rectangle, in canvas space. */
export type Box = { left: number; top: number; right: number; bottom: number };

const DEFAULT_SHARKS: SharkSpec[] = [
  { kind: "classic", size: 1 },
  { kind: "hammerhead", size: 0.84 },
  { kind: "mako", size: 0.7 },
];

export interface Fish {
  x: number;
  y: number;
  vx: number;
  vy: number;
  species: number;
  /** 0 calm → 1 panicking. Spreads to neighbours. */
  alarm: number;
  alive: boolean;
  respawnAt: number;
  /** Tail-beat phase. */
  phase: number;
  /** Smoothed angular velocity (rad/s); hard turns flash silver. */
  turn: number;
  /** 0.55 far → 1 near. */
  depth: number;
  /** Rotation sense shared by a school when it mills into a bait ball. */
  millDir: 1 | -1;
}

export interface Shark {
  id: number;
  kind: SharkKind;
  /** Its size in the roster, as a share of full length; the length follows the window through it. */
  size: number;
  young: boolean;
  length: number;
  /** The length the current window calls for; `length` eases to it after a resize. */
  targetLength: number;
  /** Not wanted at this window size: it's swimming off the nearest edge, and goes once it's out. */
  leaving: boolean;
  /** Spine positions, snout first: [x0, y0, x1, y1, ...]. */
  nodes: Float32Array;
  heading: number;
  speed: number;
  /** Tail-beat phase; drives the body wave in the renderer. */
  phase: number;
  /** Smoothed angular velocity (rad/s); the shark banks its fins into turns. */
  turn: number;
  hunger: number;
  wander: number;
  target: Fish | null;
  retargetAt: number;
  /** 0.5 deep and dim → 1 just under the surface. */
  depth: number;
  depthTarget: number;
  depthMax: number;
  nextDive: number;
  /** When a shark near the surface next breaks it with a small ring. */
  nextSurface: number;
  /** 1 just after food hits the water nearby, fading: the shark sprints and turns harder while it lasts. */
  rush: number;
  /** The pellet this shark is going for. It sticks with it, so a burst of clicks doesn't yank it around. */
  food: Pellet | null;
  /** When it started on `food`; a pellet it can't get round to in time is left for the others. */
  chaseSince: number;
  /** A pellet given up on, ignored until `skipUntil`. */
  skip: Pellet | null;
  skipUntil: number;
  /** Tail-beat intensity, 0..1: a shark swims in bursts of beats, then coasts with its tail still. */
  beat: number;
  burstUntil: number;
  nextBurst: number;
  /** Phase of the pectoral fins, which scull gently while the shark coasts. */
  finPhase: number;
  /** When a beating tail near the surface next sheds a ring. */
  nextWake: number;
  /** When a hard turn near the surface next pushes a swirl off the head. */
  nextSwirl: number;
  /** Circling a resting cursor: which way round, how far out, and how much of the laps is done. */
  circle: { dir: 1 | -1; radius: number; laps: number; swept: number; last: number } | null;
  /** Just finished feeding: spreading back out from the others until then. */
  disperseUntil: number;
  /** 1 just after a fright, fading as it calms down. */
  startle: number;
  fleeX: number;
  fleeY: number;
  /** How far the mouth is open, as it closes in on food. */
  gulp: number;
  /** Orca only: when it next blows at the surface. */
  nextBlow: number;
}

/** The faint swirl drawn under a resting cursor while sharks circle it; `strength` fades it in and out. */
export interface Swirl {
  x: number;
  y: number;
  angle: number;
  dir: 1 | -1;
  strength: number;
}

/** An orca's blow: a burst of spray over its blowhole as it surfaces. */
export interface Spout {
  x: number;
  y: number;
  born: number;
  /** Spray size, from the orca's length. */
  size: number;
}

/** A piece of food. It falls for a beat, lands with a splash, drifts, then sinks out of reach. */
export interface Pellet {
  x: number;
  y: number;
  born: number;
  /** Seconds after `born` that it hits the water; until then it's falling and can't be eaten. */
  landAt: number;
  landed: boolean;
  vx: number;
  vy: number;
}

/** The moment a shark takes a pellet, drawn as a brief flash at its mouth. */
export interface Bite {
  x: number;
  y: number;
  born: number;
}

export interface WorldEvent {
  kind: "eat" | "bite" | "feed" | "surge";
  x: number;
  y: number;
  /** surge only: +1 pushes the water down the screen, -1 up. */
  dir?: number;
}

/** An expanding ring on the surface, drawn by the renderer as ASCII strokes. Stronger rings travel farther. */
export interface Ripple {
  x: number;
  y: number;
  born: number;
  strength: number;
}

export const RIPPLE_SPEED = 56;
export const rippleLife = (r: Ripple) => 2.2 + r.strength * 1.6;

export const PELLET_LIFE = 14;
/** Uneaten pellets start to sink this many seconds in, fading out by PELLET_LIFE. */
export const PELLET_SINK = 9;
export const BITE_LIFE = 0.45;
export const SPOUT_LIFE = 3.5;
/** An orca's spray reaches this share of its length; the blowhole keeps that far plus BLOW_MARGIN px from page content. */
const SPRAY_REACH = 0.45;
const BLOW_MARGIN = 24;
/** Throwing food is a fast mouse move, not a threat: sharks don't spook for a moment after a throw. */
const FEED_CALM = 2;
/** A cursor swipe faster than this (px/s) close to a shark startles it. */
const STARTLE_SPEED = 1100;
/** How long the cursor has to rest before sharks come to circle it, and how far they'll come from. */
const REST_BEFORE_CIRCLE = 0.6;
const CIRCLE_REACH = 620;
const MAX_PELLETS = 24;
const THROW_RADIUS = 34;
/** How far the splash of landing food carries: every shark within it turns and bolts for it. */
const RUSH_RANGE = 650;

const FISH_SEPARATION_K = 420;
const FISH_ALIGN_K = 1.4;
const FISH_COHESION_K = 1;
const FISH_FLEE_K = 1100;
const BLIND_COS = -0.6; // ~127° either side of the heading is visible

/**
 * Push away from every box within `margin` of (x, y), each weighted 0..1 by
 * closeness; a point inside a box is sent out through its nearest edge.
 */
function boxPush(boxes: Box[], x: number, y: number, margin: number, out: { x: number; y: number }) {
  out.x = 0;
  out.y = 0;
  for (const b of boxes) {
    const nx = clamp(x, b.left, b.right);
    const ny = clamp(y, b.top, b.bottom);
    let ox = x - nx;
    let oy = y - ny;
    let d = Math.hypot(ox, oy);
    if (d > margin) continue;
    if (d < 1e-3) {
      const toLeft = x - b.left;
      const toRight = b.right - x;
      const toTop = y - b.top;
      const toBottom = b.bottom - y;
      const nearest = Math.min(toLeft, toRight, toTop, toBottom);
      ox = nearest === toLeft ? -1 : nearest === toRight ? 1 : 0;
      oy = nearest === toTop ? -1 : nearest === toBottom ? 1 : 0;
      d = 0;
    }
    const len = Math.hypot(ox, oy) || 1;
    const w = 1 - d / margin;
    out.x += (ox / len) * w;
    out.y += (oy / len) * w;
  }
  return out;
}

/**
 * The length of a full-size shark: about half the screen's short side, so the
 * pond reads the same at any size or zoom, up to a cap for very large screens.
 */
export function sharkBaseLength(width: number, height: number) {
  return clamp(Math.min(width, height) * 0.48, 170, 600);
}

/** Which sharks to have in the water: a fixed list, or one worked out from the pond's size. */
export type Roster = SharkSpec[] | ((width: number, height: number) => SharkSpec[]);

/** The fish population a pond of this size holds. */
const fishFor = (width: number, height: number) => clamp(Math.round((width * height) / 5200), 70, 300);

export class World {
  width = 0;
  height = 0;
  time = 0;
  fish: Fish[] = [];
  sharks: Shark[] = [];
  pellets: Pellet[] = [];
  bites: Bite[] = [];
  spouts: Spout[] = [];
  events: WorldEvent[] = [];
  ripples: Ripple[] = [];
  /** The cursor in canvas space; speed is smoothed px/s, used to tell a swipe from a hover. */
  pointer = { x: 0, y: 0, speed: 0, active: false };
  swirl: Swirl = { x: 0, y: 0, angle: 0, dir: 1, strength: 0 };
  /** How long the cursor has been resting, and when the next pair may come to circle it. */
  private restFor = 0;
  private nextCircleAt = 3;
  /** Page content the sharks steer around, in canvas space. */
  avoid: Box[] = [];
  /** All page content, including what sharks swim under: the orca's blow and the feeding demonstration stay clear of it. */
  clearOf: Box[] = [];
  /** How fast sharks cruise, 1 = as designed; a phone-sized pond swims slower. */
  pace = 1;

  /** Fish neighbourhood radius; the spatial hash bucket size matches it. */
  private perception = 60;
  /** Per-species personal space in px (x, y). */
  private sepX: number[] = [];
  private sepY: number[] = [];
  private foreignSep = 40;
  private bucketCols = 0;
  private bucketRows = 0;
  private bucketHead = new Int32Array(0);
  private bucketCount = new Uint16Array(0);
  private bucketNext = new Int32Array(0);
  private lastSpawn = 0;
  private lastFeed = -Infinity;
  private nextId = 1;
  private tmp = { x: 0, y: 0 };
  private push = { x: 0, y: 0 };

  /** fishCount overrides the area-based population. */
  constructor(
    private roster: Roster = DEFAULT_SHARKS,
    private fishCount?: number,
  ) {}

  /**
   * The pond follows the page: it always spans the whole window. When the
   * window changes size, everything in the water keeps its place relative to
   * the new edges (so the pond never sits in a corner of a bigger window),
   * sharks ease to the length the new size calls for, and if it now wants
   * fewer of them the extras swim off the nearest edge, or new ones swim in.
   * The fish population follows the area the same way.
   */
  resize(width: number, height: number, cellW: number, cellH: number) {
    const first = this.width === 0;
    const sx = first ? 1 : width / this.width;
    const sy = first ? 1 : height / this.height;
    this.width = width;
    this.height = height;
    // Spacing is set in grid cells so every fish lands in its own cell.
    this.sepX = SPECIES.map((sp) => sp.spacing[0] * cellW);
    this.sepY = SPECIES.map((sp) => sp.spacing[1] * cellH);
    this.perception = Math.max(cellH * 3, cellW * 5.5);
    this.foreignSep = cellW * 3;

    if (first || this.fish.length === 0) {
      this.seed();
      return;
    }
    if (sx === 1 && sy === 1) return;

    for (const f of this.fish) {
      f.x *= sx;
      f.y *= sy;
    }
    for (const p of this.pellets) {
      p.x *= sx;
      p.y *= sy;
    }
    // A shark moves as one body, so its head lands where it was relative to the edges.
    const base = sharkBaseLength(width, height);
    for (const sh of this.sharks) {
      const ox = sh.nodes[0] * (sx - 1);
      const oy = sh.nodes[1] * (sy - 1);
      for (let n = 0; n < SHARK_NODES; n++) {
        sh.nodes[n * 2] += ox;
        sh.nodes[n * 2 + 1] += oy;
      }
      sh.targetLength = base * sh.size;
    }
    this.rebalance();
    this.refish();
  }

  /** The roster this size calls for. */
  private wanted() {
    return typeof this.roster === "function" ? this.roster(this.width, this.height) : this.roster;
  }

  /**
   * Match the sharks in the water to the roster: per kind of place in it
   * (grown, young, the orca), extras are sent off the nearest edge, sharks on
   * their way out are called back first when more are wanted, and any still
   * missing swim in from an edge.
   */
  private rebalance() {
    if (typeof this.roster !== "function") return;
    const want = this.wanted();
    const role = (s: { kind: SharkKind; young?: boolean }) => (s.kind === "orca" ? "orca" : s.young ? "young" : "grown");
    for (const r of ["grown", "young", "orca"] as const) {
      const specs = want.filter((s) => role(s) === r);
      const here = this.sharks.filter((sh) => role(sh) === r);
      const staying = here.filter((sh) => !sh.leaving);
      if (staying.length > specs.length) {
        // The ones nearest an edge have the least way to go.
        const edgeDist = (sh: Shark) =>
          Math.min(sh.nodes[0], this.width - sh.nodes[0], sh.nodes[1], this.height - sh.nodes[1]);
        staying.sort((a, b) => edgeDist(a) - edgeDist(b));
        for (const sh of staying.slice(0, staying.length - specs.length)) sh.leaving = true;
        continue;
      }
      let short = specs.length - staying.length;
      for (const sh of here) {
        if (short === 0) break;
        if (sh.leaving) {
          sh.leaving = false;
          short--;
        }
      }
      // New sharks take the kinds the roster lists that aren't in the water yet.
      const kinds = here.filter((sh) => !sh.leaving).map((sh) => sh.kind);
      const fresh = specs.filter((s) => {
        const at = kinds.indexOf(s.kind);
        if (at < 0) return true;
        kinds.splice(at, 1);
        return false;
      });
      for (let k = 0; k < short; k++) this.sharks.push(this.makeShark(fresh[k] ?? specs[k % specs.length], "edge"));
    }
  }

  /** Grow or thin the fish to what the area holds: new schools swim in from the edges, extras just go. */
  private refish() {
    if (this.fishCount !== undefined) return;
    const target = fishFor(this.width, this.height);
    if (this.fish.length > target) {
      // Fish that are already gone first, then whoever is nearest the end of the list.
      this.fish.sort((a, b) => Number(b.alive) - Number(a.alive));
      this.fish.length = target;
    } else {
      while (this.fish.length < target) {
        this.fish.push({
          x: -20, y: -20, vx: 0, vy: 0, species: 0, alarm: 0, alive: false,
          respawnAt: this.time + rand(0, 4), phase: rand(0, TAU), turn: 0, depth: rand(0.55, 1), millDir: 1,
        });
      }
    }
    this.bucketNext = new Int32Array(this.fish.length);
  }

  /**
   * A shark for `spec`: scattered around the pond at the start, or just
   * outside an edge, heading in, when it joins later.
   */
  private makeShark(spec: SharkSpec, from: "scatter" | "edge", i = 0, count = 1): Shark {
    const { width: W, height: H } = this;
    const minSide = Math.min(W, H);
    const { kind, size, young = false } = spec;
    const length = sharkBaseLength(W, H) * size;
    // A young shark keeps to the deep, dim water; an orca has to breathe, so it keeps nearer the surface.
    const depthMax = young ? 0.66 : 1;
    const depthMin = kind === "orca" ? 0.68 : young ? 0.45 : 0.55;
    let x: number;
    let y: number;
    let heading: number;
    if (from === "scatter") {
      // Spread around the pond, each heading its own way.
      const a = (i / count) * TAU + rand(-0.4, 0.4);
      const spread = minSide * rand(0.2, 0.38);
      x = W / 2 + Math.cos(a) * spread * (W / minSide) * 0.9;
      y = H / 2 + Math.sin(a) * spread;
      heading = rand(0, TAU);
    } else {
      const side = randInt(0, 3);
      const along = rand(0.2, 0.8);
      x = side === 0 ? -length * 0.15 : side === 1 ? W + length * 0.15 : along * W;
      y = side === 2 ? -length * 0.15 : side === 3 ? H + length * 0.15 : along * H;
      heading = Math.atan2(H * rand(0.3, 0.7) - y, W * rand(0.3, 0.7) - x);
    }
    const nodes = new Float32Array(SHARK_NODES * 2);
    const seg = length / (SHARK_NODES - 1);
    for (let n = 0; n < SHARK_NODES; n++) {
      nodes[n * 2] = x - Math.cos(heading) * seg * n;
      nodes[n * 2 + 1] = y - Math.sin(heading) * seg * n;
    }
    return {
      id: this.nextId++,
      kind,
      size,
      young,
      length,
      targetLength: length,
      leaving: false,
      nodes,
      heading,
      speed: from === "edge" ? 40 : 30,
      phase: rand(0, TAU),
      turn: 0,
      hunger: rand(0.1, 0.45),
      wander: 0,
      target: null,
      retargetAt: 0,
      depth: rand(depthMin, depthMax),
      depthTarget: rand(depthMin, depthMax),
      depthMax,
      nextDive: this.time + rand(6, 18),
      nextSurface: this.time + rand(3, 14),
      rush: 0,
      food: null,
      chaseSince: 0,
      skip: null,
      skipUntil: 0,
      beat: 0,
      burstUntil: 0,
      nextBurst: this.time + rand(0, 3),
      finPhase: rand(0, TAU),
      nextWake: this.time + rand(0, 2),
      nextSwirl: 0,
      circle: null,
      disperseUntil: 0,
      startle: 0,
      fleeX: 0,
      fleeY: 0,
      gulp: 0,
      nextBlow: this.time + rand(20, 30),
    };
  }

  seed() {
    const { width: W, height: H } = this;
    const specs = this.wanted();
    this.sharks = specs.map((spec, i) => this.makeShark(spec, "scatter", i, specs.length));

    const total = this.fishCount ?? fishFor(W, H);
    this.fish = [];
    while (this.fish.length < total) {
      const species = pickSpecies();
      const sp = SPECIES[species];
      const size = Math.min(randInt(sp.schoolSize[0], sp.schoolSize[1]), total - this.fish.length);
      const millDir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
      const cx = rand(W * 0.06, W * 0.94);
      const cy = rand(H * 0.08, H * 0.92);
      // Mostly level headings: fish cruise sideways far more than up or down.
      const dir = (Math.random() < 0.5 ? 0 : Math.PI) + rand(-0.5, 0.5);
      for (let k = 0; k < size; k++) {
        this.fish.push({
          x: cx + rand(-1, 1) * this.sepX[species] * Math.sqrt(size),
          y: cy + rand(-1, 1) * this.sepY[species] * Math.sqrt(size) * 0.6,
          vx: Math.cos(dir) * sp.cruise,
          vy: Math.sin(dir) * sp.cruise,
          species,
          alarm: 0,
          alive: true,
          respawnAt: 0,
          phase: rand(0, TAU),
          turn: 0,
          depth: rand(0.55, 1),
          millDir,
        });
      }
    }
    this.bucketNext = new Int32Array(this.fish.length);
  }

  /**
   * A loose handful of food thrown at (x, y): fish nearby flash away from the
   * splash, and each pellet lands a beat apart with its own small ring.
   */
  feed(x: number, y: number) {
    this.lastFeed = this.time;
    this.events.push({ kind: "feed", x, y });
    this.ripples.push({ x, y, born: this.time, strength: 0.35 });
    const r = 170;
    for (const f of this.fish) {
      if (!f.alive) continue;
      const dx = f.x - x;
      const dy = f.y - y;
      const d = Math.hypot(dx, dy);
      if (d > r || d < 1e-3) continue;
      // Flash expansion: everybody nearby bolts straight out.
      const k = (1 - d / r) * 220;
      f.vx += (dx / d) * k;
      f.vy += (dy / d) * k;
      f.alarm = 1;
    }
    // A full pond takes no more, rather than pulling pellets out from under sharks already going for them.
    const count = Math.min(5 + Math.floor(Math.random() * 3), MAX_PELLETS - this.pellets.length);
    for (let k = 0; k < count; k++) {
      const a = rand(0, TAU);
      const radius = Math.sqrt(Math.random()) * THROW_RADIUS;
      const drift = rand(2, 6);
      this.pellets.push({
        x: x + Math.cos(a) * radius * 1.3,
        y: y + Math.sin(a) * radius,
        born: this.time,
        landAt: rand(0.15, 0.45),
        landed: false,
        vx: Math.cos(a) * drift,
        vy: Math.sin(a) * drift,
      });
    }
  }

  /** A single pellet set down at (x, y) with a small ring and no splash: the feeding demonstration. */
  drop(x: number, y: number) {
    if (this.pellets.length >= MAX_PELLETS) return;
    this.ripples.push({ x, y, born: this.time, strength: 0.25 });
    this.pellets.push({ x, y, born: this.time, landAt: 0.3, landed: false, vx: 0, vy: 0 });
  }

  /**
   * Shove the whole body of water one way (dir +1 down, -1 up), e.g. when the
   * arc steps. Fish lurch and flash, sharks get a brief kick of speed, and
   * floating food is carried along.
   */
  surge(dir: number, strength = 1) {
    this.events.push({ kind: "surge", x: 0, y: 0, dir });
    for (const f of this.fish) {
      if (!f.alive) continue;
      f.vy += dir * rand(55, 110) * strength;
      f.vx += rand(-20, 20) * strength;
      f.alarm = Math.max(f.alarm, 0.32 * strength);
    }
    for (const sh of this.sharks) sh.speed += 10 * strength;
    for (const p of this.pellets) p.vy += dir * 18 * strength;
  }

  step(dt: number) {
    this.time += dt;
    this.pointer.speed *= Math.exp(-dt * 8);
    this.rebuildHash();
    this.stepFish(dt);
    this.stepCircling(dt);
    this.stepSharks(dt);
    this.stepPellets(dt);
    this.respawn();
    const t = this.time;
    if (this.ripples.length) this.ripples = this.ripples.filter((r) => t - r.born < rippleLife(r));
    if (this.bites.length) this.bites = this.bites.filter((b) => t - b.born < BITE_LIFE);
    if (this.spouts.length) this.spouts = this.spouts.filter((sp) => t - sp.born < SPOUT_LIFE);
  }

  private stepPellets(dt: number) {
    const t = this.time;
    if (!this.pellets.length) return;
    this.pellets = this.pellets.filter((p) => t - p.born < PELLET_LIFE);
    const damp = Math.exp(-dt * 0.2);
    for (const p of this.pellets) {
      if (!p.landed) {
        if (t - p.born < p.landAt) continue;
        p.landed = true;
        this.ripples.push({ x: p.x, y: p.y, born: t, strength: 0.1 });
        // The splash is what sharks react to: every one in range turns and bolts for it at once.
        for (const sh of this.sharks) {
          if (Math.hypot(sh.nodes[0] - p.x, sh.nodes[1] - p.y) < RUSH_RANGE) sh.rush = 1;
        }
        continue;
      }
      p.vx *= damp;
      p.vy *= damp;
      p.x = clamp(p.x + p.vx * dt, 0, this.width);
      p.y = clamp(p.y + p.vy * dt, 0, this.height);
    }
  }

  private rebuildHash() {
    const size = this.perception;
    const pad = 2;
    this.bucketCols = Math.ceil(this.width / size) + pad * 2;
    this.bucketRows = Math.ceil(this.height / size) + pad * 2;
    const n = this.bucketCols * this.bucketRows;
    if (this.bucketHead.length !== n) {
      this.bucketHead = new Int32Array(n);
      this.bucketCount = new Uint16Array(n);
    }
    this.bucketHead.fill(-1);
    this.bucketCount.fill(0);
    if (this.bucketNext.length !== this.fish.length) {
      this.bucketNext = new Int32Array(this.fish.length);
    }
    for (let i = 0; i < this.fish.length; i++) {
      const f = this.fish[i];
      if (!f.alive) continue;
      const b = this.bucketOf(f.x, f.y);
      this.bucketNext[i] = this.bucketHead[b];
      this.bucketHead[b] = i;
      this.bucketCount[b]++;
    }
  }

  private bucketOf(x: number, y: number) {
    const size = this.perception;
    const c = clamp(Math.floor(x / size) + 2, 0, this.bucketCols - 1);
    const r = clamp(Math.floor(y / size) + 2, 0, this.bucketRows - 1);
    return r * this.bucketCols + c;
  }

  private stepFish(dt: number) {
    const { fish, sharks, pointer, width: W, height: H, time } = this;
    const R = this.perception;
    const R2 = R * R;
    const foreignSep = this.foreignSep;
    const size = this.perception;
    const cols = this.bucketCols;
    const rows = this.bucketRows;
    const head = this.bucketHead;
    const next = this.bucketNext;
    const cur = this.tmp;
    const calmDecay = Math.exp(-dt * 0.7);
    const contagion = Math.min(1, dt * 6);

    for (let i = 0; i < fish.length; i++) {
      const f = fish[i];
      if (!f.alive) continue;
      const sp = SPECIES[f.species];
      // Alarmed fish want more room: the school flashes apart around a
      // shark and closes back up once the threat fades.
      const spread = 1 + 1.8 * f.alarm;
      const sepX = this.sepX[f.species] * spread;
      const sepY = this.sepY[f.species] * spread;

      const speed = Math.hypot(f.vx, f.vy) || 1;
      const hx = f.vx / speed;
      const hy = f.vy / speed;

      let ax = 0;
      let ay = 0;
      let sx = 0;
      let sy = 0;
      let avx = 0;
      let avy = 0;
      let cx = 0;
      let cy = 0;
      let n = 0;
      let neighbourAlarm = 0;

      const bc = clamp(Math.floor(f.x / size) + 2, 0, cols - 1);
      const br = clamp(Math.floor(f.y / size) + 2, 0, rows - 1);
      for (let r = Math.max(0, br - 1); r <= Math.min(rows - 1, br + 1); r++) {
        for (let c = Math.max(0, bc - 1); c <= Math.min(cols - 1, bc + 1); c++) {
          let j = head[r * cols + c];
          while (j !== -1) {
            if (j !== i) {
              const o = fish[j];
              const dx = o.x - f.x;
              const dy = o.y - f.y;
              const d2 = dx * dx + dy * dy;
              if (d2 < R2 && d2 > 1e-6) {
                const d = Math.sqrt(d2);
                // Blind zone directly behind the fish.
                if ((dx * hx + dy * hy) / d > BLIND_COS) {
                  // Elliptical personal space: wide along x, tight along y.
                  const qx = dx / sepX;
                  const qy = dy / sepY;
                  const q2 = qx * qx + qy * qy;
                  if (q2 < 1) {
                    const q = Math.sqrt(q2) || 1e-3;
                    const k = (1 - q) / q;
                    sx -= qx * k;
                    sy -= qy * k;
                  }
                  if (o.species === f.species) {
                    avx += o.vx;
                    avy += o.vy;
                    cx += dx;
                    cy += dy;
                    n++;
                  } else if (d < foreignSep) {
                    // Different species keep their own schools.
                    const k = ((1 - d / foreignSep) / d) * 0.6;
                    sx -= dx * k;
                    sy -= dy * k;
                  }
                  if (o.alarm > neighbourAlarm) neighbourAlarm = o.alarm;
                }
              }
            }
            j = next[j];
          }
        }
      }

      ax += sx * FISH_SEPARATION_K;
      ay += sy * FISH_SEPARATION_K;
      if (n > 0) {
        const alignK = FISH_ALIGN_K * sp.align;
        const cohesionK = FISH_COHESION_K * sp.cohesion * (1 - 0.8 * f.alarm);
        ax += (avx / n - f.vx) * alignK + (cx / n) * cohesionK;
        ay += (avy / n - f.vy) * alignK + (cy / n) * cohesionK;
        if (sp.mill > 0) {
          // Circle the local centre: the school spins into a bait ball.
          const cl = Math.hypot(cx, cy) || 1;
          ax += (-cy / cl) * f.millDir * sp.mill * (1 - f.alarm);
          ay += (cx / cl) * f.millDir * sp.mill * (1 - f.alarm);
        }
      }

      // Predators. Distance is measured to the nearest point along the front
      // half of the shark, so fish also give the flanks a wide berth.
      let fear = 0;
      for (const sh of sharks) {
        const fearR = sh.length * 0.6 + 60;
        let best = Infinity;
        let bx = 0;
        let by = 0;
        for (let k = 0; k <= 12; k += 3) {
          const nx = sh.nodes[k * 2];
          const ny = sh.nodes[k * 2 + 1];
          const d2 = (f.x - nx) ** 2 + (f.y - ny) ** 2;
          if (d2 < best) {
            best = d2;
            bx = nx;
            by = ny;
          }
        }
        const d = Math.sqrt(best);
        if (d >= fearR || d < 1e-3) continue;
        let w = 1 - d / fearR;
        w *= w;
        const awayX = (f.x - bx) / d;
        const awayY = (f.y - by) / d;
        // Fountain effect: break to whichever side of the shark's path you're on.
        const shx = Math.cos(sh.heading);
        const shy = Math.sin(sh.heading);
        const side = shx * (f.y - sh.nodes[1]) - shy * (f.x - sh.nodes[0]) >= 0 ? 1 : -1;
        ax += (awayX * 0.7 - shy * side * 0.9) * FISH_FLEE_K * w;
        ay += (awayY * 0.7 + shx * side * 0.9) * FISH_FLEE_K * w;
        fear = Math.max(fear, Math.sqrt(w));
      }

      if (pointer.active) {
        const pr = 130;
        const dx = f.x - pointer.x;
        const dy = f.y - pointer.y;
        const d = Math.hypot(dx, dy);
        if (d < pr && d > 1e-3) {
          const w = (1 - d / pr) ** 2;
          ax += (dx / d) * FISH_FLEE_K * w;
          ay += (dy / d) * FISH_FLEE_K * w;
          fear = Math.max(fear, Math.sqrt(w) * 0.8);
        }
      }

      // Alarm: direct threat sets it, neighbours pass it along (slightly
      // weaker each hop), and it fades on its own.
      let alarm = Math.max(f.alarm * calmDecay, fear);
      const relayed = neighbourAlarm * 0.86;
      if (relayed > alarm) alarm += (relayed - alarm) * contagion;
      f.alarm = alarm;

      // Soft walls.
      const m = 36;
      if (f.x < m) ax += (m - f.x) * 7;
      else if (f.x > W - m) ax -= (f.x - (W - m)) * 7;
      if (f.y < m) ay += (m - f.y) * 7;
      else if (f.y > H - m) ay -= (f.y - (H - m)) * 7;

      // Ambient current and a little individual restlessness.
      current(f.x, f.y, time, cur);
      ax += cur.x * 0.5 + (Math.random() - 0.5) * sp.jitter;
      ay += cur.y * 0.5 + (Math.random() - 0.5) * sp.jitter;
      // Swim level, except when bolting from danger.
      ay -= f.vy * sp.verticalDrag * (1 - 0.7 * f.alarm);

      // Relax toward a preferred speed that rises with panic.
      const preferred = sp.cruise * (1 + 1.3 * f.alarm);
      ax += (preferred - speed) * hx * 1.6;
      ay += (preferred - speed) * hy * 1.6;

      const before = Math.atan2(f.vy, f.vx);
      f.vx += ax * dt;
      f.vy += ay * dt;
      const maxSpeed = sp.maxSpeed * (1 + 1.8 * f.alarm);
      const s = Math.hypot(f.vx, f.vy);
      if (s > maxSpeed) {
        f.vx *= maxSpeed / s;
        f.vy *= maxSpeed / s;
      } else if (s < sp.minSpeed && s > 1e-3) {
        f.vx *= sp.minSpeed / s;
        f.vy *= sp.minSpeed / s;
      }
      f.turn += (angleDiff(before, Math.atan2(f.vy, f.vx)) / dt - f.turn) * Math.min(1, dt * 8);
      f.phase += dt * (7 + Math.hypot(f.vx, f.vy) * 0.12);
      f.x = clamp(f.x + f.vx * dt, -60, W + 60);
      f.y = clamp(f.y + f.vy * dt, -60, H + 60);
    }
  }

  /**
   * A resting cursor draws a pair: once it has been still for a moment, the
   * two nearest free sharks come and circle under it once or twice, then
   * swim off. A move of the cursor, or food in the water, breaks it up. Pairs
   * come no more often than every several seconds.
   */
  private stepCircling(dt: number) {
    const { pointer, time, sharks, swirl } = this;
    this.restFor = pointer.active && pointer.speed < 60 ? this.restFor + dt : 0;
    const resting = this.restFor > REST_BEFORE_CIRCLE && this.pellets.length === 0;
    let circling = 0;
    for (const sh of sharks) {
      if (!sh.circle) continue;
      if (!resting || sh.startle > 0.3) sh.circle = null;
      else circling++;
    }
    if (resting && circling === 0 && time > this.nextCircleAt) {
      const free = sharks
        .filter((sh) => !sh.food && !sh.leaving && sh.startle < 0.3)
        .map((sh) => ({ sh, d: Math.hypot(sh.nodes[0] - pointer.x, sh.nodes[1] - pointer.y) }))
        .filter((c) => c.d < CIRCLE_REACH)
        .sort((a, b) => a.d - b.d)
        .slice(0, 2);
      const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
      free.forEach(({ sh }, i) => {
        // The pair goes round the same way on two lanes, so they follow each other rather than collide.
        const radius = Math.max(100, sh.length * 0.27) * (i === 0 ? 1 : 1.4);
        sh.circle = { dir, radius, laps: Math.random() < 0.6 ? 1 : 2, swept: 0, last: NaN };
        sh.target = null;
      });
      circling = free.length;
      if (circling) {
        swirl.dir = dir;
        this.nextCircleAt = Infinity;
      }
    }
    // Once the last of a pair swims off, the next pair waits a while.
    if (circling === 0 && this.nextCircleAt === Infinity) this.nextCircleAt = time + rand(6, 10);

    // The swirl under the cursor fades in while a pair is circling it, and turns the way they swim.
    swirl.strength += ((circling > 0 ? 1 : 0) - swirl.strength) * Math.min(1, dt * 2.5);
    if (circling > 0) {
      swirl.x = pointer.x;
      swirl.y = pointer.y;
    }
    swirl.angle += dt * 1.4 * swirl.dir;
  }

  private stepSharks(dt: number) {
    const { sharks, pointer, width: W, height: H, time } = this;
    const cxW = W / 2;
    const cyW = H / 2;
    // A throw is a fast mouse move; for a moment after one, a swipe isn't a threat.
    const calm = time - this.lastFeed < FEED_CALM;

    for (const sh of sharks) {
      // After a resize, a shark grows or shrinks to its new length over a second or so.
      sh.length += (sh.targetLength - sh.length) * Math.min(1, dt * 1.2);
      const L = sh.length;
      const nodes = sh.nodes;
      const hx = nodes[0];
      const hy = nodes[1];
      const leaving = sh.leaving;
      // On its way out it has no time for food, fish or the cursor.
      if (leaving) {
        sh.food = null;
        sh.target = null;
        sh.circle = null;
      }

      sh.hunger = Math.min(1, sh.hunger + dt * 0.01);

      // Momentum.
      let dx = Math.cos(sh.heading);
      let dy = Math.sin(sh.heading);

      // Wander: a slowly drifting offset on a circle ahead of the snout. With nothing to do, this is
      // all a shark follows, so each one meanders the whole pond on its own line.
      sh.wander = clamp(sh.wander + (Math.random() - 0.5) * dt * 2.4, -0.9, 0.9);
      dx += Math.cos(sh.heading + sh.wander) * 0.6;
      dy += Math.sin(sh.heading + sh.wander) * 0.6;

      // Food first: it's easy, it's at the surface, and it just splashed.
      const hadFood = sh.food !== null;
      const was = sh.food;
      let food = leaving ? null : this.pickFood(sh, hx, hy, Math.max(L * 1.6 + 220, sh.rush > 0 ? RUSH_RANGE : 0));
      if (food !== was) sh.chaseSince = time;
      // Circling a pellet it can't turn into: leave it to the others for a few seconds.
      if (food && time - sh.chaseSince > 4) {
        sh.skip = food;
        sh.skipUntil = time + 3;
        sh.food = food = null;
      }
      // The food's gone: spread back out instead of milling about where it was.
      if (hadFood && !food && this.pellets.length === 0) sh.disperseUntil = time + rand(2.5, 4);
      if (time >= sh.retargetAt && !leaving) {
        sh.target = food || sh.circle ? null : this.findPrey(sh);
        sh.retargetAt = time + 0.45;
      }

      // A fast swipe close by spooks a shark: it bolts, then calms over a couple of seconds.
      // Going for food beats fear.
      const pointerD = Math.hypot(pointer.x - hx, pointer.y - hy);
      if (!food && !calm && pointer.active && pointer.speed > STARTLE_SPEED && pointerD < L * 0.9) {
        sh.startle = 1;
        sh.fleeX = pointer.x;
        sh.fleeY = pointer.y;
      }
      sh.startle = Math.max(0, sh.startle - dt * 0.6);
      const fleeing = sh.startle > 0.3 && !food;
      const dispersing = !food && time < sh.disperseUntil;

      // Keep to the pond. A shark looks a little ahead of its snout; if that point is off the edge, or
      // close to it, it starts turning back toward the middle well before it gets there, harder the
      // further out. One already off-screen turns hardest and beats its tail to get back, so a body
      // slips out for a moment, never for long. Where it goes in between is still its own wander.
      const lookAhead = Math.max(L * 0.45, sh.speed * 1.6);
      const ax = hx + Math.cos(sh.heading) * lookAhead;
      const ay = hy + Math.sin(sh.heading) * lookAhead;
      const margin = Math.min(W, H) * 0.04;
      const outNow = Math.max(-hx, hx - W, -hy, hy - H);
      const outSoon = Math.max(margin - ax, ax - (W - margin), margin - ay, ay - (H - margin));
      const urgency = leaving ? 0 : clamp(Math.max(outSoon / (L * 0.5), outNow > 0 ? 0.6 + outNow / (L * 0.4) : 0), 0, 1);
      // Heading out of the pond: the hunt waits until it's back in.
      if (urgency >= 0.5) sh.target = null;
      const t = sh.target;
      const c = sh.circle;
      let feeding = false;
      let hunting = false;
      let circling = false;
      let closing = 0;
      // How far off the nose the food sits; a shark slows to tighten its turn instead of circling it forever.
      let off = 0;
      if (leaving) {
        // Out through the nearest edge, the shortest way off the screen.
        const edges = [hx, W - hx, hy, H - hy];
        const e = edges.indexOf(Math.min(...edges));
        dx += (e === 0 ? -1 : e === 1 ? 1 : 0) * 4;
        dy += (e === 2 ? -1 : e === 3 ? 1 : 0) * 4;
      } else if (fleeing) {
        const ox = hx - sh.fleeX;
        const oy = hy - sh.fleeY;
        const d = Math.hypot(ox, oy) || 1;
        dx += (ox / d) * 4 * sh.startle;
        dy += (oy / d) * 4 * sh.startle;
      } else if (food) {
        const tx = food.x - hx;
        const ty = food.y - hy;
        const d = Math.hypot(tx, ty) || 1;
        dx += (tx / d) * 3;
        dy += (ty / d) * 3;
        feeding = true;
        closing = clamp(1 - d / (L * 1.2), 0, 1);
        off = clamp(Math.abs(angleDiff(sh.heading, Math.atan2(ty, tx))) / 1.2, 0, 1);
      } else if (c) {
        // Swim to the circle, then go round it: the pull is tangential once on the lane, radial off it.
        const rx = hx - pointer.x;
        const ry = hy - pointer.y;
        const r = Math.hypot(rx, ry) || 1;
        const radial = clamp((c.radius - r) / c.radius, -1, 1);
        dx += ((-ry / r) * c.dir + (rx / r) * radial * 1.6) * 2.4;
        dy += ((rx / r) * c.dir + (ry / r) * radial * 1.6) * 2.4;
        circling = true;
        // Count the laps once it's on the lane.
        const a = Math.atan2(ry, rx);
        if (r < c.radius * 1.6) {
          if (!Number.isNaN(c.last)) c.swept += Math.abs(angleDiff(c.last, a));
          c.last = a;
        }
        if (c.swept >= c.laps * TAU) {
          sh.circle = null;
          sh.disperseUntil = time + rand(1.5, 2.5);
        }
      } else if (t && t.alive && sh.hunger > 0.7) {
        // Pursuit: aim at where the fish is about to be.
        const tx = t.x + t.vx * 0.35 - hx;
        const ty = t.y + t.vy * 0.35 - hy;
        const d = Math.hypot(tx, ty) || 1;
        const w = 1.4 + 2.6 * sh.hunger;
        dx += (tx / d) * w;
        dy += (ty / d) * w;
        hunting = true;
        closing = clamp(1 - d / (L * 0.9), 0, 1);
      }
      const chasing = feeding || hunting;

      // Give other sharks room, and drift loosely the same way as a near neighbour, the way koi
      // idle together. Going for food they jostle in closer, but still keep off each other's backs;
      // spreading back out after, they want more room than usual.
      let cx = 0;
      let cy = 0;
      let crowd = 0;
      let sepX = 0;
      let sepY = 0;
      for (const other of sharks) {
        if (other === sh) continue;
        const ohx = other.nodes[0];
        const ohy = other.nodes[1];
        const reach = (L + other.length) * 1.2;
        if (Math.abs(ohx - hx) > reach || Math.abs(ohy - hy) > reach) continue;
        const range = (L + other.length) * (feeding ? 0.22 : dispersing ? 0.42 : 0.28);
        for (let k = 0; k < SHARK_NODES; k += 3) {
          const ox = hx - other.nodes[k * 2];
          const oy = hy - other.nodes[k * 2 + 1];
          const d = Math.hypot(ox, oy);
          if (d < range && d > 1e-3) {
            const w = (1 - d / range) * 3;
            sepX += (ox / d) * w;
            sepY += (oy / d) * w;
          }
        }
        const apart = Math.hypot(ohx - hx, ohy - hy);
        if (apart < L * 1.6) {
          cx += ohx;
          cy += ohy;
          crowd++;
          if (!chasing && !dispersing && !circling) {
            dx += Math.cos(other.heading) * 0.1;
            dy += Math.sin(other.heading) * 0.1;
          }
        }
      }
      // Making room for a neighbour never shoves a shark out of the pond: near an edge, only the inward part counts.
      const nearEdge = L * 0.6;
      if ((hx < nearEdge && sepX < 0) || (hx > W - nearEdge && sepX > 0)) sepX = 0;
      if ((hy < nearEdge && sepY < 0) || (hy > H - nearEdge && sepY > 0)) sepY = 0;
      dx += sepX;
      dy += sepY;
      if (dispersing && crowd > 0) {
        // Head away from the middle of whoever is still close (but not out of the pond).
        let awayX = hx - cx / crowd;
        let awayY = hy - cy / crowd;
        if ((hx < nearEdge && awayX < 0) || (hx > W - nearEdge && awayX > 0)) awayX = 0;
        if ((hy < nearEdge && awayY < 0) || (hy > H - nearEdge && awayY > 0)) awayY = 0;
        const d = Math.hypot(awayX, awayY) || 1;
        const w = 2 * clamp((sh.disperseUntil - time) / 2, 0, 1);
        dx += (awayX / d) * w;
        dy += (awayY / d) * w;
      }

      // Swim around page content rather than under it; food, prey or the
      // cursor can still pull them across, where the renderer fades them out.
      // Content sits against the screen's edges (the counter, the links), so it
      // never pushes a shark out of the pond: only the inward part of the push counts there.
      if (this.avoid.length && urgency < 0.2) {
        const p = boxPush(this.avoid, hx, hy, L * 0.45, this.push);
        const edge = L * 0.6;
        if ((hx < edge && p.x < 0) || (hx > W - edge && p.x > 0)) p.x = 0;
        if ((hy < edge && p.y < 0) || (hy > H - edge && p.y > 0)) p.y = 0;
        const w = chasing || circling ? 0.6 : 2;
        dx += p.x * w;
        dy += p.y * w;
      }

      if (urgency > 0) {
        const toX = cxW - hx;
        const toY = cyW - hy;
        const d = Math.hypot(toX, toY) || 1;
        dx += (toX / d) * 4 * urgency;
        dy += (toY / d) * 4 * urgency;
      }

      const desired = Math.atan2(dy, dx);
      // A long body can't pivot on the spot: the turning circle grows with length, and a gliding
      // shark only drifts round.
      const agility = Math.max(
        (1 + sh.rush * 0.6) *
          Math.min(
            fleeing ? 3 : feeding ? 1.9 + closing : hunting ? 1.7 + closing : circling ? 1.3 : 0.7,
            // Right on the food a shark lunges round in a tighter turn than it could cruising.
            (sh.speed / L) * (4 + (feeding ? 4 * closing : 0)),
          ),
        // Heading back into the pond (or out of it, when it's leaving), it swings round even from a glide.
        leaving ? 1 : 1.1 * urgency,
      );
      const maxTurn = agility * dt;
      const turned = clamp(angleDiff(sh.heading, desired), -maxTurn, maxTurn);
      sh.heading += turned;
      sh.turn += (turned / dt - sh.turn) * Math.min(1, dt * 3);

      // Burst and coast: a few strong tail beats, then a long glide that bleeds off speed.
      // Fleeing, going for food, circling, spreading out, or closing the last stretch on a fish, the
      // tail beats without a pause; a hunt starts as a slow stalk.
      if (time > sh.nextBurst && time > sh.burstUntil) {
        sh.burstUntil = time + rand(0.7, 1.6);
        sh.nextBurst = sh.burstUntil + rand(1.2, 4);
      }
      const bursting =
        fleeing || feeding || circling || (dispersing && sh.disperseUntil - time > 1) ||
        (hunting && closing > 0.25) || urgency > 0.35 || leaving || time < sh.burstUntil;
      sh.beat += ((bursting ? 1 : 0) - sh.beat) * Math.min(1, dt * 3);
      sh.rush = Math.max(0, sh.rush - dt * 0.6);
      const cruise = (12 + L * 0.05) * this.pace;
      const target =
        fleeing
          ? cruise * 3.2
          : feeding
            ? cruise * (2.3 + closing) * (1 + sh.rush) * (1 - 0.5 * closing * off)
            : hunting
              ? cruise * (1.1 + closing * 2)
              : circling
                ? cruise * 2.3
                : leaving
                  ? cruise * 2.6
                  : urgency > 0.5
                    ? cruise * 1.8
                    : bursting
                      ? cruise * 1.35
                      : cruise * 0.45;
      sh.speed += (target - sh.speed) * Math.min(1, dt * (bursting ? 1.8 + sh.rush * 3 : 0.35));
      sh.phase += dt * (0.6 + sh.beat * (2.2 + sh.speed / 11));
      sh.finPhase += dt * 2.4;
      sh.gulp += ((feeding && closing > 0.55 ? 1 : 0) - sh.gulp) * Math.min(1, dt * 6);

      // Sharks drift between the deep and the surface, and rise for food. An orca
      // heads up to breathe a few seconds before each blow.
      if (time > sh.nextDive) {
        sh.depthTarget = rand(sh.kind === "orca" ? 0.68 : sh.depthMax < 1 ? 0.45 : 0.55, sh.depthMax);
        sh.nextDive = time + rand(8, 20);
      }
      if (sh.kind === "orca" && time > sh.nextBlow - 5) sh.depthTarget = 1;
      const surface = feeding || circling ? Math.max(sh.depthMax, 0.85) : sh.depthTarget;
      sh.depth += (surface - sh.depth) * Math.min(1, dt * (feeding ? 0.8 : 0.15));

      nodes[0] += Math.cos(sh.heading) * sh.speed * dt;
      nodes[1] += Math.sin(sh.heading) * sh.speed * dt;

      // Follow-the-leader spine, with a stiffness limit per joint so the
      // body bends into a C at most and never folds back on itself.
      const seg = L / (SHARK_NODES - 1);
      const maxBend = 0.16;
      let prevAngle = sh.heading + Math.PI;
      for (let k = 1; k < SHARK_NODES; k++) {
        const px = nodes[(k - 1) * 2];
        const py = nodes[(k - 1) * 2 + 1];
        let angle = Math.atan2(nodes[k * 2 + 1] - py, nodes[k * 2] - px);
        angle = prevAngle + clamp(angleDiff(prevAngle, angle), -maxBend, maxBend);
        nodes[k * 2] = px + Math.cos(angle) * seg;
        nodes[k * 2 + 1] = py + Math.sin(angle) * seg;
        prevAngle = angle;
      }

      // The water near the surface shows what the body is doing: each run of tail beats sheds
      // rings behind it, and a hard turn pushes a swirl off the outside of the head.
      if (sh.depth > 0.65) {
        if (sh.beat > 0.6 && time > sh.nextWake) {
          const tail = (SHARK_NODES - 3) * 2;
          this.ripples.push({ x: nodes[tail], y: nodes[tail + 1], born: time, strength: 0.22 + 0.2 * sh.depth });
          sh.nextWake = time + rand(0.8, 1.6) / sh.beat;
        }
        if (Math.abs(sh.turn) > 0.45 && time > sh.nextSwirl) {
          const side = sh.turn > 0 ? -1 : 1;
          const nx = -Math.sin(sh.heading) * side;
          const ny = Math.cos(sh.heading) * side;
          this.ripples.push({ x: nodes[2] + nx * L * 0.07, y: nodes[3] + ny * L * 0.07, born: time, strength: 0.2 });
          sh.nextSwirl = time + rand(0.7, 1.3);
        }
      }

      // An orca breaks the surface to breathe, rarely: a blow of spray over the
      // blowhole, and a ring. Only in open water; under text it waits a moment.
      if (sh.kind === "orca" && sh.depth > 0.9 && time > sh.nextBlow) {
        const hole = 3 * 2;
        const x = nodes[hole];
        const y = nodes[hole + 1];
        const clear = L * SPRAY_REACH + BLOW_MARGIN;
        if (this.clearOf.some((b) => Math.hypot(Math.max(b.left - x, 0, x - b.right), Math.max(b.top - y, 0, y - b.bottom)) < clear)) {
          sh.nextBlow = time + 2;
        } else {
          this.spouts.push({ x, y, born: time, size: L * SPRAY_REACH });
          this.ripples.push({ x, y, born: time, strength: 0.8 });
          sh.nextBlow = time + rand(60, 120);
          sh.depthTarget = rand(0.68, 0.9);
        }
      }

      // Take any floating pellet in reach of the mouth.
      const mx = nodes[0];
      const my = nodes[1];
      const mouthR = L * 0.07 + 10;
      let ate = false;
      for (let i = this.pellets.length - 1; i >= 0; i--) {
        const p = this.pellets[i];
        if (!p.landed || (p.x - mx) ** 2 + (p.y - my) ** 2 > mouthR * mouthR) continue;
        this.pellets.splice(i, 1);
        ate = true;
      }
      if (ate) {
        this.ripples.push({ x: mx, y: my, born: time, strength: 0.6 });
        this.bites.push({ x: mx, y: my, born: time });
        this.events.push({ kind: "bite", x: mx, y: my });
        sh.hunger = Math.max(0, sh.hunger - 0.06);
        sh.nextSurface = time + rand(6, 16);
      } else if (time > sh.nextSurface) {
        // A shark cruising just under the surface breaks it now and then.
        if (sh.depth > 0.8) this.ripples.push({ x: mx, y: my, born: time, strength: 0.3 });
        sh.nextSurface = time + rand(8, 20);
      }

      // Fish.
      if (hunting || sh.hunger > 0.7) {
        const fishR = L * 0.05 + 8;
        for (const f of this.fish) {
          if (!f.alive) continue;
          if ((f.x - mx) ** 2 + (f.y - my) ** 2 < fishR * fishR) {
            f.alive = false;
            f.respawnAt = time + rand(3, 8);
            sh.hunger = Math.max(0, sh.hunger - 0.3);
            this.events.push({ kind: "eat", x: f.x, y: f.y });
          }
        }
      }
    }

    // A shark sent off at this window size goes once the whole of it is out of the pond.
    if (sharks.some((sh) => sh.leaving)) {
      const gone = (sh: Shark) => {
        for (let n = 0; n < SHARK_NODES; n++) {
          const x = sh.nodes[n * 2];
          const y = sh.nodes[n * 2 + 1];
          if (x > -8 && y > -8 && x < W + 8 && y < H + 8) return false;
        }
        return true;
      };
      this.sharks = sharks.filter((sh) => !(sh.leaving && gone(sh)));
    }
  }

  /**
   * The pellet a shark is after. It keeps its current one while that's still
   * floating and within reach, and only gives it up for one at less than half
   * the distance, so a burst of clicks doesn't jerk it from pellet to pellet.
   */
  private pickFood(sh: Shark, x: number, y: number, reach: number) {
    const skip = sh.skip && this.time < sh.skipUntil ? sh.skip : null;
    const closest = this.closestPellet(x, y, reach, skip);
    let chosen = sh.food && sh.food !== skip && this.pellets.includes(sh.food) ? sh.food : null;
    if (!chosen) chosen = closest;
    else {
      const d = Math.hypot(chosen.x - x, chosen.y - y);
      if (d > reach * 1.3) chosen = closest;
      else if (closest && Math.hypot(closest.x - x, closest.y - y) < d * 0.5) chosen = closest;
    }
    sh.food = chosen;
    return chosen;
  }

  /** The nearest pellet that has landed, within `reach` of (x, y). */
  private closestPellet(x: number, y: number, reach: number, skip: Pellet | null = null) {
    let found: Pellet | null = null;
    let limit = reach * reach;
    for (const p of this.pellets) {
      if (!p.landed || p === skip) continue;
      const d2 = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d2 >= limit) continue;
      limit = d2;
      found = p;
    }
    return found;
  }

  /**
   * Pick prey in the shark's forward cone, preferring close fish in sparse
   * buckets (stragglers) over fish buried in a dense school.
   */
  private findPrey(sh: Shark): Fish | null {
    const range = sh.length * 0.9 + 160;
    const hx = sh.nodes[0];
    const hy = sh.nodes[1];
    const fx = Math.cos(sh.heading);
    const fy = Math.sin(sh.heading);
    let best: Fish | null = null;
    let bestScore = Infinity;
    let currentScore = Infinity;

    // Only fish in the pond: one chased past the edge would lead the shark off the screen with it.
    const edge = 30;
    for (const f of this.fish) {
      if (!f.alive) continue;
      if (f.x < edge || f.y < edge || f.x > this.width - edge || f.y > this.height - edge) continue;
      const dx = f.x - hx;
      const dy = f.y - hy;
      const d = Math.hypot(dx, dy);
      if (d > range || d < 1e-3) continue;
      const cos = (dx * fx + dy * fy) / d;
      if (cos < 0.2) continue;
      const crowd = this.bucketCount[this.bucketOf(f.x, f.y)];
      const score = d * (1 + (1 - cos) * 0.8) * (1 + crowd * 0.07);
      if (score < bestScore) {
        bestScore = score;
        best = f;
      }
      if (f === sh.target) currentScore = score;
    }
    // Stick with the current target unless something is clearly better (a target that's left the pond scores nothing).
    if (sh.target && currentScore < bestScore * 1.3) return sh.target;
    return best;
  }

  private respawn() {
    const { time, width: W, height: H } = this;
    const due: Fish[] = [];
    for (const f of this.fish) if (!f.alive && f.respawnAt <= time) due.push(f);
    if (due.length === 0) return;
    if (due.length < 6 && time - this.lastSpawn < 9) return;
    this.lastSpawn = time;

    // A new school swims in from a random edge.
    const side = randInt(0, 3);
    const along = rand(0.15, 0.85);
    const x = side === 0 ? -20 : side === 1 ? W + 20 : along * W;
    const y = side === 2 ? -20 : side === 3 ? H + 20 : along * H;
    const inward = Math.atan2(H / 2 - y, W / 2 - x) + rand(-0.5, 0.5);
    const species = pickSpecies();
    const sp = SPECIES[species];
    const millDir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
    for (const f of due.slice(0, sp.schoolSize[1])) {
      f.alive = true;
      f.species = species;
      f.alarm = 0;
      f.turn = 0;
      f.millDir = millDir;
      f.x = x + rand(-1, 1) * this.perception;
      f.y = y + rand(-1, 1) * this.perception;
      f.vx = Math.cos(inward) * sp.cruise * 1.4;
      f.vy = Math.sin(inward) * sp.cruise * 1.4;
    }
  }

  /** Food in the water, for the on-page counter. */
  get food() {
    return this.pellets.length;
  }
}
