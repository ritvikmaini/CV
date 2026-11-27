// ASCII cover art for the projects, drawn on the same kind of character grid
// as the shark pond. Each project gets a motif that shows what it does, in
// pictures, not words: quarterly earnings and their forecast fan, faces
// clustered into identities, a model's joints found and the photo cropped at
// the hip, a packshot coming out of a noisy photo, one product written up in
// five languages, a catalog checked by rules, touches tracked across a sensor,
// notebooks and cross-validation folds, a chat answer whose citations lead to
// passages, one passage's reference leading to the next, a square picked on a
// city map and a school built in it. The motif is picked
// from the project's title, so a new project gets a matching cover with no
// extra content, and falls back to a quiet generated field.
//
// A motif draws one frame for a time t in seconds, or a still composition
// when t is null. Tones: 1 faint … 4 strong, 5 the orange accent.
import type { ProjectEntry } from "@/lib/content";

export const COLS = 100;
export const ROWS = 26;

export type Tone = 0 | 1 | 2 | 3 | 4 | 5;

export class Grid {
  readonly cols: number;
  readonly rows: number;
  readonly ch: string[];
  readonly tone: Uint8Array;

  constructor(cols = COLS, rows = ROWS) {
    this.cols = cols;
    this.rows = rows;
    this.ch = new Array(cols * rows).fill(" ");
    this.tone = new Uint8Array(cols * rows);
  }

  /** Put a glyph at (x, y); `under` leaves stronger marks already there alone. */
  set(x: number, y: number, c: string, t: Tone, under = false) {
    const cx = Math.round(x);
    const cy = Math.round(y);
    if (cx < 0 || cy < 0 || cx >= this.cols || cy >= this.rows) return;
    const i = cy * this.cols + cx;
    if (under && this.tone[i] >= t) return;
    this.ch[i] = c;
    this.tone[i] = t;
  }

  text(x: number, y: number, s: string, t: Tone) {
    for (let k = 0; k < s.length; k++) if (s[k] !== " ") this.set(x + k, y, s[k], t);
  }

  /** A straight stroke, each cell drawn with the glyph that runs the way the line does on screen. */
  line(x0: number, y0: number, x1: number, y1: number, t: Tone, glyph?: string, under = false) {
    const steps = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    const c = glyph ?? stroke(x1 - x0, y1 - y0);
    for (let k = 0; k <= steps; k++) {
      const f = k / steps;
      this.set(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, c, t, under);
    }
  }

  /** Rows as runs of same-tone text, ready to render as spans. */
  runs() {
    const out: { text: string; tone: Tone }[][] = [];
    for (let y = 0; y < this.rows; y++) {
      const row: { text: string; tone: Tone }[] = [];
      for (let x = 0; x < this.cols; x++) {
        const i = y * this.cols + x;
        const tone = (this.ch[i] === " " ? 0 : this.tone[i]) as Tone;
        const last = row[row.length - 1];
        if (last && last.tone === tone) last.text += this.ch[i];
        else row.push({ text: this.ch[i], tone });
      }
      out.push(row);
    }
    return out;
  }
}

/** Cells are about twice as tall as they are wide; this is the glyph a direction reads as. */
function stroke(dx: number, dy: number) {
  const s = (dy * 1.9) / (Math.abs(dx) || 1e-6);
  if (Math.abs(dx) < 1e-6 || Math.abs(s) > 2.6) return "|";
  if (Math.abs(s) < 0.45) return "-";
  return (s > 0) === dx > 0 ? "\\" : "/";
}

/** A small seeded random source, so a cover is the same on every visit. */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gauss(rnd: () => number) {
  return Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(2 * Math.PI * rnd());
}

const RAMP = " .:-=+*#%@";

type Motif = (g: Grid, t: number | null, rnd: () => number, p: ProjectEntry) => void;

// ── motifs ────────────────────────────────────────────────────────

/**
 * A series drawn one glyph per column, the way a terminal chart is: flat
 * stretches as - or _ by where they sit in the cell, climbs and drops as / or \,
 * with the cells between filled so steep moves stay joined.
 */
function series(g: Grid, from: number, to: number, f: (x: number) => number, t: Tone) {
  for (let x = from; x <= to; x++) {
    const y = f(x);
    const dy = y - f(x - 1);
    if (Math.abs(dy) < 0.45) {
      const r = Math.floor(y);
      const frac = y - r;
      if (frac < 0.33) g.set(x, r, "-", t);
      else if (frac < 0.75) g.set(x, r, "_", t);
      else g.set(x, r + 1, "-", t);
      continue;
    }
    const c = dy < 0 ? "/" : "\\";
    const a = Math.round(y - dy);
    const b = Math.round(y);
    for (let yy = Math.min(a, b); yy <= Math.max(a, b); yy++) g.set(x, yy, c, t);
  }
}

/** Eases 0 → 1 as `now` runs from `a` to `b` (0 before, 1 after). */
function ease(now: number, a: number, b: number) {
  const f = Math.min(1, Math.max(0, (now - a) / (b - a)));
  return 0.5 - 0.5 * Math.cos(f * Math.PI);
}

/**
 * A company's quarterly earnings as an area chart, a dotted column at every
 * quarter: growth with a strong fourth quarter each year and one sharp dip it
 * recovers from. Past the "now" line the forecast carries the same pattern on
 * inside a widening fan of uncertainty, its median drawn in as it's forecast.
 */
const forecast: Motif = (g, t, rnd) => {
  const base = 23;
  const Q = 6; // columns per quarter
  const x0 = 4;
  const now = x0 + 9 * Q; // nine quarters of history
  for (let x = x0; x <= 96; x++) g.set(x, base, (x - x0) % Q === 0 ? "+" : "-", 1);
  for (const y of [7, 12, 17]) for (let x = 6; x < 96; x += 3) g.set(x, y, ".", 1);

  // Earnings per quarter: about 3% growth a quarter, the same shape each year (Q4 strongest),
  // a dip and its recovery, and a little noise in what actually happened.
  const season = [0.93, 1, 0.96, 1.16];
  const dip = [1, 1, 1, 0.7, 0.78, 0.9];
  const eps = Array.from({ length: 17 }, (_, k) => {
    const actual = k <= 9 ? 1 + (rnd() - 0.5) * 0.06 : 1;
    return 1.03 ** k * season[k % 4] * (dip[k] ?? 1) * actual;
  });
  const lo = Math.min(...eps);
  const hi = Math.max(...eps);
  const value = (x: number) => {
    const k = Math.max(0, (x - x0) / Q);
    const a = Math.min(15, Math.floor(k));
    const v = eps[a] + (eps[a + 1] - eps[a]) * (k - a);
    return 21 - ((v - lo) / (hi - lo)) * 13;
  };

  for (let x = x0 + Q; x < now; x += Q) for (let y = Math.round(value(x)) + 1; y < base; y++) g.set(x, y, ":", 1);
  series(g, x0, now, value, 3);
  for (let y = 3; y < base; y++) g.set(now, y, ":", 2, true);

  for (let x = now + 1; x <= 96; x++) {
    const spread = 0.28 * Math.pow(x - now, 0.8);
    const m = value(x);
    for (let y = Math.max(3, Math.round(m - spread)); y <= Math.min(base - 1, Math.round(m + spread)); y++) {
      const edge = Math.abs(y - m) > spread - 1;
      g.set(x, y, edge ? "." : ":", edge ? 1 : 2);
    }
  }
  const reveal = t === null ? 36 : (t * 9) % 42;
  series(g, now + 1, Math.min(96, now + Math.floor(reveal)), value, 5);
};

/** Faces as points in an embedding space, grouped into identities; one lit at a time, with its outline and its centroid (@). */
const clusters: Motif = (g, t, rnd) => {
  const centres = [
    [15, 7], [40, 15], [63, 6], [84, 16], [19, 20], [62, 20],
  ].map(([x, y]) => [x + (rnd() - 0.5) * 3, y + (rnd() - 0.5) * 1.2]);
  const lit = t === null ? 2 : Math.floor(t / 1.6) % centres.length;
  // A few faces that belong to no one: the noise a density clusterer leaves out.
  for (let k = 0; k < 12; k++) g.set(4 + rnd() * 92, 3 + rnd() * 20, ".", 1);
  const [lx, ly] = centres[lit];
  for (let a = 0; a < 60; a++) {
    if (a % 3 === 2) continue;
    const th = (a / 60) * Math.PI * 2;
    g.set(lx + Math.cos(th) * 8.5, ly + Math.sin(th) * 3.4, ".", 3);
  }
  // The lit identity draws in a little toward its centre and back.
  const pull = t === null ? 1 : 0.92 + 0.08 * Math.cos(t * 2.4);
  const clamp = (v: number) => Math.max(-2, Math.min(2, v));
  centres.forEach(([cx, cy], c) => {
    const s = c === lit ? pull : 1;
    for (let k = 0; k < 22; k++) {
      const dx = clamp(gauss(rnd)) * 2.6;
      const dy = clamp(gauss(rnd)) * 1;
      g.set(cx + dx * s, cy + dy * s, "o", c === lit ? 5 : 2);
    }
  });
  g.set(lx, ly, "@", 5);
};

/** A model in a top and trousers, as a stick figure; fills mark the clothes ("=" the top, ":" the trousers). */
const FIGURE = [
  "       .-.       ",
  "      (   )      ",
  "       '-'       ",
  "    .--| |--.    ",
  "   /|=======|\\   ",
  "  / |=======| \\  ",
  " /  |=======|  \\ ",
  " |  |=======|  | ",
  " |  |=======|  | ",
  "    |=======|    ",
  "    |=======|    ",
  "    |-------|    ",
  "    |:::|:::|    ",
  "    |:::|:::|    ",
  "    |:::|:::|    ",
  "    |:::|:::|    ",
  "    |:::|:::|    ",
  "    |:::|:::|    ",
  "   (___) (___)   ",
];
/** Where the pose model finds the joints on FIGURE, top to bottom: nose, shoulders, elbows, wrists, hips, knees, ankles. */
const JOINTS = [
  [8, 1], [4, 3], [12, 3], [1, 6], [15, 6], [1, 8], [15, 8],
  [5, 11], [11, 11], [6, 14], [10, 14], [6, 17], [10, 17],
];

/**
 * A studio photo cropped for the shop: the model, the joints found one by one,
 * then two crops closing in from the photo's corners, split at the hip, one
 * for the top and one for the trousers, which finally part as two product images.
 */
const crop: Motif = (g, t) => {
  const now = t === null ? 5.2 : t % 10;
  const FX = 42;
  const FY = 3;
  const photo = new Grid();
  FIGURE.forEach((line, r) => {
    for (let c = 0; c < line.length; c++) {
      const ch = line[c];
      if (ch !== " ") photo.set(FX + c, FY + r, ch, ch === "=" || ch === ":" ? 2 : r < 3 ? 4 : 3);
    }
  });
  const found = now < 1 ? 0 : Math.min(JOINTS.length, Math.floor(((now - 1) / 1.8) * JOINTS.length) + 1);
  for (const [x, y] of JOINTS.slice(0, found)) photo.set(FX + x, FY + y, "o", 5);

  // Each crop at 4:5 (a cell is about half as wide as it is tall), meeting at the hip.
  const hip = FY + 11;
  const frame = [6, 2, 94, 24];
  const boxes = [
    { box: [41, 2, 59, hip], to: [-18, 5] },
    { box: [43, hip, 57, 23], to: [18, -5] },
  ];
  const split = ease(now, 5.8, 7);
  const drawBox = ([l, tp, r, b]: number[]) => {
    for (let x = l + 1; x < r; x++) {
      g.set(x, tp, "-", 3, true);
      g.set(x, b, "-", 3, true);
    }
    for (let y = tp + 1; y < b; y++) {
      g.set(l, y, "|", 3, true);
      g.set(r, y, "|", 3, true);
    }
    for (const [x, y] of [[l, tp], [r, tp], [l, b], [r, b]]) g.set(x, y, "+", 5);
  };

  if (split > 0) {
    // The two crops as product images of their own.
    for (const { box: [l, tp, r, b], to: [dx, dy] } of boxes) {
      const ox = Math.round(dx * split);
      const oy = Math.round(dy * split);
      for (let y = tp; y <= b; y++) {
        for (let x = l; x <= r; x++) {
          const i = y * photo.cols + x;
          if (photo.ch[i] !== " ") g.set(x + ox, y + oy, photo.ch[i], photo.tone[i] as Tone);
        }
      }
      drawBox([l + ox, tp + oy, r + ox, b + oy]);
    }
    return;
  }

  const [L, T, R, B] = frame;
  for (let x = L; x <= R; x++) {
    g.set(x, T, ".", 1);
    g.set(x, B, ".", 1);
  }
  for (let y = T; y <= B; y++) {
    g.set(L, y, ".", 1);
    g.set(R, y, ".", 1);
  }
  for (let i = 0; i < photo.ch.length; i++) if (photo.ch[i] !== " ") g.set(i % photo.cols, Math.floor(i / photo.cols), photo.ch[i], photo.tone[i] as Tone);
  if (now < 3) return;
  // The crops close in from the photo's corners; what falls outside both is cut away.
  const close = ease(now, 3, 4.6);
  const live = boxes.map(({ box }) => box.map((v, i) => Math.round(frame[i] + (v - frame[i]) * close)));
  for (let y = T + 1; y < B; y++) {
    for (let x = L + 1; x < R; x++) {
      if (live.some(([l, tp, r, b]) => x >= l && x <= r && y >= tp && y <= b)) continue;
      if ((x + y * 2) % 5 === 0) g.set(x, y, "/", 1, true);
    }
  }
  live.forEach(drawBox);
};

/** A model photo turning into a clean packshot: clutter behind the sweep, the bare garment ahead of it. */
const packshot: Motif = (g, t, rnd) => {
  const cx = 50;
  const top = 4;
  // A flat-lay tee, in on-screen units (a cell is 0.6 wide and 1.15 tall): body, scooped neck, and
  // a sleeve angled down off each shoulder.
  const inShirt = (x: number, y: number) => {
    const X = Math.abs(x - cx) * 0.6;
    const Y = (y - top) * 1.15;
    if (Y < 0 || Y > 20.7) return false;
    if ((X / 2.6) ** 2 + ((Y - 0.4) / 1.9) ** 2 < 1) return false;
    if (X <= 7) return Y >= 0.5 + 0.12 * X;
    const sx = X - 7;
    const sy = Y - 1.4;
    const along = sx * 0.883 + sy * 0.469;
    const across = -sx * 0.469 + sy * 0.883;
    return along >= 0 && along <= 6.4 && across >= 0 && across <= 4.4;
  };
  const sweep = t === null ? 46 : 6 + ((t * 11) % 92);
  const noise = "%#&@$*?!";
  for (let y = 3; y < 24; y++) {
    for (let x = 4; x < 97; x++) {
      const inside = inShirt(x, y);
      const edge =
        inside && (!inShirt(x - 1, y) || !inShirt(x + 1, y) || !inShirt(x, y - 1) || !inShirt(x, y + 1));
      if (x < sweep) {
        // The photo: the garment's shape still shows through the clutter of the shoot.
        if (edge) g.set(x, y, noise[Math.floor(rnd() * noise.length)], 3);
        else if (inside) g.set(x, y, noise[Math.floor(rnd() * noise.length)], 2);
        else if (rnd() < 0.18) g.set(x, y, noise[Math.floor(rnd() * noise.length)], 1);
      } else if (edge) {
        // The packshot: a clean outline, its strokes following the cut.
        const gx = (inShirt(x + 1, y) ? 1 : 0) - (inShirt(x - 1, y) ? 1 : 0);
        const gy = (inShirt(x, y + 1) ? 1 : 0) - (inShirt(x, y - 1) ? 1 : 0);
        g.set(x, y, gx === 0 ? (gy > 0 ? "_" : "-") : gy === 0 ? "|" : gx * gy > 0 ? "/" : "\\", 4);
      } else if (inside) {
        // A soft fold down the middle, lighter toward the sides.
        const X = Math.abs(x - cx) * 0.6;
        g.set(x, y, X < 1.4 || (x + y) % 2 === 0 ? ":" : ".", X < 3 ? 2 : 1);
      }
    }
  }
  // The packshot's soft shadow on the white sweep.
  for (let x = cx - 9; x <= cx + 9; x++) if (x >= sweep) g.set(x, top + 19, x % 2 ? "." : "_", 1);
  for (let y = 2; y < 24; y++) g.set(sweep, y, "|", 5);
  g.set(sweep + 1, 2, ">", 5);
};

/** A small tee, the product being written up. */
const TEE = [
  "  __/`---'\\__  ",
  " /__       __\\ ",
  "    |     |    ",
  "    |     |    ",
  "    |_____|    ",
];
/** Each language's own letters, the ones that show it's that language. */
const LANGS: [string, string[]][] = [
  ["EN", []],
  ["DE", ["ä", "ö", "ü", "ß"]],
  ["FR", ["é", "è", "ç", "à"]],
  ["NL", ["ë", "é", "ij"]],
  ["SV", ["å", "ä", "ö"]],
];

/**
 * One product written up in five languages: each description drawn as lines of
 * words (no real text), lit with that language's own letters, and written out
 * one language after another from the product on the left.
 */
const languages: Motif = (g, t, rnd) => {
  TEE.forEach((line, r) => g.text(6, 10 + r, line, 3));
  for (let x = 9; x <= 18; x++) if (x % 2) g.set(x, 16, ".", 1);
  const at = t === null ? 1 : Math.floor(t * 0.5) % LANGS.length;
  const typed = t === null ? 1 : Math.min(1, ((t * 0.5) % 1) * 1.25);

  LANGS.forEach(([code, letters], i) => {
    const y = 4 + i * 4;
    const current = i === at;
    for (let x = 22; x <= 38; x += 2) g.set(x, 12 + ((y - 12) * (x - 22)) / 16, ".", current ? 3 : 1);
    g.text(41, y, code, current ? 5 : 3);
    // Two lines of words: German runs long, the rest a little shorter; about every
    // other word carries one of the language's letters.
    const lines: { ch: string; lit: boolean }[][] = [];
    for (const width of [44, 26 + Math.floor(rnd() * 12)]) {
      const cells: { ch: string; lit: boolean }[] = [];
      while (cells.length < width) {
        const len = (code === "DE" ? 5 : 3) + Math.floor(rnd() * (code === "DE" ? 8 : 6));
        const mark = letters.length && rnd() < 0.55 ? Math.floor(rnd() * len) : -1;
        for (let k = 0; k < len && cells.length < width; k++) {
          if (k === mark) {
            const l = letters[Math.floor(rnd() * letters.length)];
            for (const ch of l) cells.push({ ch, lit: true });
          } else cells.push({ ch: "-", lit: false });
        }
        if (cells.length < width) cells.push({ ch: " ", lit: false });
      }
      lines.push(cells);
    }
    const total = lines[0].length + lines[1].length;
    let budget = current ? Math.floor(typed * total) : total;
    lines.forEach((cells, row) => {
      const shown = cells.slice(0, Math.max(0, budget));
      budget -= cells.length;
      shown.forEach(({ ch, lit }, k) => {
        if (ch !== " ") g.set(46 + k, y + row, ch, lit ? (current ? 5 : 3) : current ? 3 : 2);
      });
      if (current && shown.length < cells.length && shown.length > 0) g.set(46 + shown.length, y + row, "_", 5);
    });
  });
};

/**
 * A catalog checked by its rules, product by product: as the scan reaches a
 * product its checks are ticked off one by one (+ passes, x fails), and it
 * goes live or comes down. Live products are filed into their category, one of
 * the five stacks of the assortment on the right.
 */
const governance: Motif = (g, t, rnd) => {
  const RULES = 10;
  const products = Array.from({ length: 10 }, () => {
    const down = rnd() < 0.3;
    const fails = new Set<number>();
    if (down) {
      fails.add(Math.floor(rnd() * RULES));
      if (rnd() < 0.35) fails.add(Math.floor(rnd() * RULES));
    }
    return { down, fails, category: Math.floor(rnd() * 5) };
  });
  const assortment = Array.from({ length: 5 }, () => 3 + Math.floor(rnd() * 4));

  const step = t === null ? 5.6 : (t * 1.4) % 13;
  const at = Math.floor(step);
  const filed = [0, 0, 0, 0, 0];
  let flash = -1;
  products.forEach((p, r) => {
    const y = 4 + r * 2;
    const current = r === at;
    const shown = r < at ? RULES : current ? Math.min(RULES, Math.floor((step - at) * 1.3 * RULES)) : 0;
    const decided = shown === RULES;
    if (current) g.set(3, y, ">", 5);
    g.text(6, y, shown ? "[##]" : "[::]", decided && p.down ? 1 : shown ? 3 : 2);
    for (let i = 0; i < RULES; i++) {
      const fail = p.fails.has(i);
      if (i < shown) g.set(14 + i * 3, y, fail ? "x" : "+", fail ? 5 : current ? 4 : 3);
      else g.set(14 + i * 3, y, ".", 1);
    }
    if (!decided) return;
    g.text(47, y, p.down ? "down" : "live", p.down ? 5 : 3);
    if (p.down) return;
    filed[p.category]++;
    if (current || (r === at - 1 && step - at < 0.3)) flash = p.category;
  });

  [62, 69, 76, 83, 90].forEach((x, c) => {
    const n = assortment[c] + filed[c];
    for (let k = 0; k < n; k++) {
      const fresh = k >= assortment[c];
      g.text(x, 22 - k, "[##]", fresh && k === n - 1 && c === flash ? 5 : fresh ? 3 : 2);
    }
  });
};

/** Fingertips on a sensor: blobs found in the camera feed, each tracked with an id and a trail. */
const touch: Motif = (g, t) => {
  for (let x = 4; x <= 96; x++) {
    g.set(x, 3, ".", 1);
    g.set(x, 24, ".", 1);
  }
  for (let y = 3; y <= 24; y++) {
    g.set(4, y, ".", 1);
    g.set(96, y, ".", 1);
  }
  const time = t === null ? 2.3 : t;
  const paths = [
    [22, 11, 9, 5, 0.6, 0.9, 0],
    [48, 9, 12, 3, 0.45, 0.7, 2],
    [76, 13, 10, 6, 0.7, 0.5, 4],
    [55, 19, 14, 2, 0.9, 1.1, 1],
  ];
  const at = (p: number[], tt: number) => [p[0] + p[2] * Math.sin(p[4] * tt + p[6]), p[1] + p[3] * Math.sin(p[5] * tt + p[6] * 1.7)];
  paths.forEach((p, id) => {
    for (let k = 14; k > 0; k--) {
      const [x, y] = at(p, time - k * 0.16);
      g.set(x, y, ".", k > 8 ? 1 : 2, true);
    }
    const [x, y] = at(p, time);
    for (let yy = -2; yy <= 2; yy++) {
      for (let xx = -5; xx <= 5; xx++) {
        const d = Math.hypot(xx / 5, yy / 2.2);
        if (d > 1) continue;
        g.set(x + xx, y + yy, RAMP[Math.max(1, Math.round((1 - d) * 9))], id === 0 ? 5 : 3);
      }
    }
    g.set(x, y, "+", 4);
    g.text(x + 6, y - 2, `#${id + 1}`, id === 0 ? 5 : 2);
  });
};

/**
 * Notebooks and honest validation: cells run one after another on the left, and
 * on the right the data split into train and a held-out test set, with the
 * train part cross-validated fold by fold, each fold's validation slice lit as its cell runs.
 */
const notebook: Motif = (g, t, rnd) => {
  const step = t === null ? 4.99 : (t / 1.1) % 7;
  const current = Math.floor(step);
  for (let c = 0; c < 5; c++) {
    const y = 4 + c * 4;
    const active = c === current;
    const done = c < current || (active && step - current > 0.45);
    g.text(4, y, done ? `[${c + 1}]` : active ? "[*]" : "[ ]", active ? 5 : done ? 3 : 2);
    if (active) for (const yy of [y, y + 1]) g.set(2, yy, "|", 5);
    // Two lines shaped like code, every name a run of dashes: `x = m.f(a, b)`, then `x.g(a)`.
    const w = (lo: number, hi: number) => "-".repeat(lo + Math.floor(rnd() * (hi - lo + 1)));
    const code = [`${w(3, 6)} = ${w(2, 4)}.${w(4, 8)}(${w(2, 5)}, ${w(2, 5)})`, `${w(3, 6)}.${w(3, 7)}(${w(2, 6)})`];
    code.forEach((line, row) => g.text(9, y + row, line, active ? 3 : 2));
  }

  // The data: train on the left, the held-out test set apart on the right.
  for (let x = 50; x <= 88; x++) g.set(x, 4, "=", 2);
  for (let x = 91; x <= 96; x++) g.set(x, 4, ":", 3);
  // Five folds over the train part, each run as its cell runs; the lit slice is that fold's validation.
  for (let f = 0; f < 5 && f <= Math.min(current, 4); f++) {
    const y = 8 + f * 3;
    for (let s = 0; s < 5; s++) {
      const val = s === f;
      for (let x = 50 + s * 8; x <= 56 + s * 8; x++) g.set(x, y, val ? "#" : "=", val ? (f === current ? 5 : 4) : 2);
    }
  }
};

/** A run of dash "words" `w` glyphs long: text without letters. */
function dashes(rnd: () => number, w: number) {
  let s = "";
  while (s.length < w) s += "-".repeat(2 + Math.floor(rnd() * 6)) + " ";
  return s.slice(0, w).trimEnd();
}

function box(g: Grid, l: number, t: number, r: number, b: number, tone: Tone) {
  g.text(l, t, "." + "-".repeat(r - l - 1) + ".", tone);
  g.text(l, b, "'" + "-".repeat(r - l - 1) + "'", tone);
  for (let y = t + 1; y < b; y++) {
    g.set(l, y, "|", tone);
    g.set(r, y, "|", tone);
  }
}

/**
 * A chat answered from its sources. The question is typed and sent; while the
 * assistant thinks, a scan runs down the source document on the right. The
 * answer streams in, and as each [n] is written, a leader runs to the passage
 * it rests on, which fills in. Passage [2] names another section (§ --): the
 * hop follows it down the margin and that section becomes [3], references
 * leading to references.
 */
const citations: Motif = (g, t, rnd) => {
  const LOOP = 15;
  const now = t === null ? LOOP - 0.4 : t % LOOP;
  const L = 56;
  const R = 96;
  const SECTIONS = [{ head: 4, body: [6, 7, 8, 9] }, { head: 11, body: [13, 14, 15, 16] }, { head: 18, body: [19, 20, 21] }];
  const CITED = [[8, 9], [14], [20]]; // each citation's passage rows; its leader lands on the first
  const heads = SECTIONS.map(() => dashes(rnd, 14));
  const body = new Map<number, string>();
  for (const s of SECTIONS) {
    for (const y of s.body) {
      const w = 26 + Math.floor(rnd() * 8);
      body.set(y, CITED.flat().includes(y) ? "=".repeat(w) : dashes(rnd, w));
    }
  }
  body.set(14, "=".repeat(26)); // passage [2] ends on its reference, drawn after it
  const question = `${dashes(rnd, 24)} ?`;
  const paras = [0, 1, 2].map(() => [
    dashes(rnd, 34 + Math.floor(rnd() * 9)),
    dashes(rnd, 30 + Math.floor(rnd() * 11)),
    dashes(rnd, 22 + Math.floor(rnd() * 9)),
  ]);

  // The question: typed into the input box, then sent up as the user's message.
  const SEND = 1.6;
  const ANSWER = 3;
  box(g, 4, 20, 50, 22, 2);
  g.set(6, 21, ">", now < SEND ? 4 : 2);
  if (now < SEND) {
    const typed = Math.floor(question.length * Math.min(1, now / 1.4));
    g.text(8, 21, question.slice(0, typed), 3);
    g.set(8 + typed, 21, "_", 5);
  } else {
    const l = 50 - question.length - 3;
    box(g, l, 2, 50, 4, 3);
    g.text(l + 2, 3, question, 4);
  }
  if (now >= SEND && now < ANSWER) g.text(4, 6, ". . .".slice(0, 1 + 2 * (Math.floor(now * 4) % 3)), 3);

  // When each paragraph starts and its [n] lands; the hop runs between [2] and the third paragraph.
  const RATE = 50;
  let clock = ANSWER;
  const times = paras.map((p, k) => {
    const start = clock;
    const at = start + (p.join("").length + 4) / RATE;
    clock = at + (k === 1 ? 2.1 : 1.1);
    return { start, at };
  });
  const hop = times[1].at + 1.1;
  const current = times.filter((x) => x.at <= now).length - 1;
  const fill = (k: number) => (now < times[k].at + 0.4 ? 0 : Math.min(1, (now - times[k].at - 0.4) / 0.6));

  // The source document, scanned top to bottom while the assistant thinks.
  const scan = now >= SEND && now < ANSWER ? Math.round(3 + 19 * ease(now, SEND + 0.1, ANSWER - 0.1)) : -1;
  box(g, L, 2, R, 23, 2);
  SECTIONS.forEach((s, i) => {
    g.text(L + 3, s.head, `§ --  ${heads[i]}`, s.head === scan ? 4 : 3);
    for (const y of s.body) {
      const line = body.get(y)!;
      const k = CITED.findIndex((rows) => rows.includes(y));
      if (k < 0) {
        g.text(L + 3, y, line, y === scan ? 3 : 2);
        continue;
      }
      const f = fill(k);
      const lit: Tone = k === current ? 5 : 4;
      g.text(L + 3, y, dashes(seeded(y), line.length), y === scan ? 3 : 2);
      g.text(L + 3, y, line.slice(0, Math.round(line.length * f)), lit);
      const pulled = k === 2 && now >= hop + 0.6;
      if (f > 0 || pulled) g.set(L + 1, y, "[", f > 0 ? lit : 3);
    }
  });
  if (scan >= 0) g.set(L + 1, scan, ">", 5);

  // The reference inside passage [2], and the hop it triggers.
  const hopping = now >= hop && current === 1;
  g.text(L + 30, 14, "§ --", hopping ? 5 : now >= hop ? 4 : 2);
  if (now >= hop) {
    const path: [number, number, string][] = [[R + 1, 14, "-"], [R + 2, 14, "."]];
    for (let y = 15; y < 20; y++) path.push([R + 2, y, ":"]);
    path.push([R + 2, 20, "'"], [R + 1, 20, "<"]);
    const shown = Math.ceil(path.length * Math.min(1, (now - hop) / 0.6));
    path.slice(0, shown).forEach(([x, y, c]) => g.set(x, y, c, hopping ? 5 : 2));
  }

  // The answer, streamed under the question, each [n] with its leader to its passage.
  paras.forEach((p, k) => {
    const y0 = 6 + k * 4;
    let chars = Math.max(0, Math.floor((now - times[k].start) * RATE));
    p.forEach((s, r) => {
      const shown = s.slice(0, Math.max(0, chars));
      g.text(4, y0 + r, shown, 3);
      if (shown.length > 0 && shown.length < s.length) g.set(4 + shown.length, y0 + r, "_", 5);
      chars -= s.length;
    });
    if (now < times[k].at) return;
    const row = y0 + 2;
    const x = 4 + p[2].length + 1;
    g.text(x, row, `[${k + 1}]`, k === current ? 5 : 4);
    // Along the row to the gutter, down it if the passage sits lower, into the passage's margin.
    const prow = CITED[k][0];
    const cells: [number, number, string][] = [];
    for (let xx = x + 4; xx <= 53; xx++) cells.push([xx, row, "."]);
    for (let yy = row + 1; yy <= prow; yy++) cells.push([53, yy, yy === prow ? "'" : ":"]);
    cells.push([54, prow, ">"]);
    const shown = Math.ceil(cells.length * Math.min(1, (now - times[k].at) / 0.4));
    cells.slice(0, shown).forEach(([cx, cy, c]) => g.set(cx, cy, c, k === current ? 5 : 2));
  });
};

// ── Agentic Geo-Toolbox ───────────────────────────────────────────
//
// A neighbourhood beside a chat. A square is selected on the map; it lifts out as its
// layers, and each layer reaches the chat as context. After the reply a school rises in
// the square, and its reach spreads along the streets to the buildings around it.

/** Writes as much of `s` as is typed by `now` (from `from`, `rate` glyphs a second), with a cursor while typing. */
function typeOut(g: Grid, x: number, y: number, s: string, from: number, now: number, rate: number, tone: Tone) {
  const n = Math.max(0, Math.min(s.length, Math.floor((now - from) * rate)));
  g.text(x, y, s.slice(0, n), tone);
  if (n > 0 && n < s.length) g.set(x + n, y, "_", 5);
}

/** A chat bubble around one line of text, its left edge at `l`. */
function bubble(g: Grid, l: number, y: number, text: string, tone: Tone, edge: Tone) {
  box(g, l, y, l + text.length + 3, y + 2, edge);
  g.text(l + 2, y + 1, text, tone);
}

/** A building in oblique 2.5D: the front face from (x, base - h) to (x + w, base), roof and side receding one cell up and right. Clears what it covers, so nearer buildings hide farther ones. */
function building(g: Grid, x: number, base: number, w: number, h: number, tone: Tone) {
  const top = base - h;
  for (let k = 0; k <= 1; k++) for (let y = top - k; y <= base - k; y++) for (let c = x + k; c <= x + w + k; c++) g.set(c, y, " ", 0);
  g.text(x + 1, top - 1, "." + "-".repeat(w - 1) + ".", tone);
  for (let y = top; y < base - 1; y++) g.set(x + w + 1, y, "|", tone);
  g.set(x + w + 1, base - 1, "+", tone);
  g.text(x, top, "+" + "-".repeat(w - 1) + "+", tone);
  g.text(x, base, "+" + "-".repeat(w - 1) + "+", tone);
  for (let y = top + 1; y < base; y++) {
    g.set(x, y, "|", tone);
    g.set(x + w, y, "|", tone);
    if ((y - top) % 2 === 1) for (let c = x + 2; c < x + w - 1; c += 2) g.set(c, y, ".", 1);
  }
}

const BASES = [5, 10, 15, 20]; // the rows the buildings stand on, back to front
const STREETS = BASES.map((b) => b + 1);
const AVES = [2, 19, 45, 60]; // the avenues, kept clear of buildings
const PLAZA = { l: 21, t: 12, r: 43, b: 21 }; // the selected square, two rows of the city deep
const LAYERS = ["[~~]", "[[]]", "[-+]"]; // the square's layers as chips: terrain, buildings, streets
const LIFT = [2.2, 3, 3.8]; // when each layer starts to lift
const STACKED = [8, 4, 0]; // each layer's top row once lifted
const SHEET = 20;

type House = { x: number; base: number; w: number; h: number };

/** The neighbourhood: rows of small buildings, leaving the avenues and the square free. */
function neighbourhood(rnd: () => number) {
  const out: House[] = [];
  BASES.forEach((base, row) => {
    for (let x = 3 + (row % 2) * 2; x < 58; ) {
      const w = 3 + Math.floor(rnd() * 2);
      const h = rnd() < 0.2 ? 3 : 1 + Math.floor(rnd() * 2);
      const square = base > PLAZA.t && base < PLAZA.b && x + w + 2 >= PLAZA.l && x - 1 <= PLAZA.r;
      if (!square && !AVES.some((a) => a >= x - 1 && a <= x + w + 2)) out.push({ x, base, w, h });
      x += w + 3 + (rnd() < 0.3 ? 2 : 0);
    }
  });
  return out;
}

const cell = (x: number, y: number) => y * 100 + x;
const inSquare = (x: number, y: number) => x > PLAZA.l && x < PLAZA.r && y > PLAZA.t && y < PLAZA.b;

/** Walking distance along the streets from `sources`, cheapest first; a row counts double, it's about two columns long on screen. */
function walkFrom(sources: number[]) {
  const street = new Set<number>();
  for (const y of STREETS) for (let x = 2; x <= 61; x++) if (!inSquare(x, y)) street.add(cell(x, y));
  for (const x of AVES) for (let y = STREETS[0]; y <= STREETS[STREETS.length - 1]; y++) street.add(cell(x, y));
  const dist = new Map<number, number>(sources.map((s) => [s, 0]));
  const buckets: number[][] = [sources];
  for (let d = 0; d < buckets.length; d++) {
    for (const c of buckets[d] ?? []) {
      if (dist.get(c) !== d) continue;
      for (const [step, cost] of [[1, 1], [-1, 1], [100, 2], [-100, 2]]) {
        const n = c + step;
        if (!street.has(n) || d + cost >= (dist.get(n) ?? Infinity)) continue;
        dist.set(n, d + cost);
        (buckets[d + cost] ??= []).push(n);
      }
    }
  }
  return dist;
}

/** One of the square's layers, lifted out above the map: a slanted sheet with its content on it. */
function layerSheet(g: Grid, k: number, top: number, tone: Tone) {
  const l = PLAZA.l + 1;
  for (let r = 0; r < 3; r++) for (let c = l - r + 1; c <= l + SHEET + 3 - r; c++) g.set(c, top + r, " ", 0);
  g.text(l + 2, top, "." + "-".repeat(SHEET) + ".", tone);
  g.set(l + 1, top + 1, "/", tone);
  g.set(l + SHEET + 2, top + 1, "/", tone);
  g.text(l, top + 2, "'" + "-".repeat(SHEET) + "'", tone);
  for (let c = l + 2; c < l + SHEET + 2; c++) {
    const u = c - l;
    if (k === 0 && u % 4 < 2) g.set(c, top + 1, "~", 2);
    if (k === 1 && u % 5 < 2 && Math.floor(u / 5) % 3 !== 2) g.set(c, top + 1, u % 5 === 0 ? "[" : "]", 2);
    if (k === 2) g.set(c, top + 1, u % 6 === 0 ? "+" : "-", 2);
  }
}

const geoToolbox: Motif = (g, t) => {
  const rnd = seeded(7); // a fixed seed: the neighbourhood this cover was approved with
  const LOOP = 16;
  const now = t === null ? 14.6 : t % LOOP;
  const city = neighbourhood(rnd);
  const q = `${dashes(rnd, 6)} ?`;
  const reply = dashes(rnd, 16);
  const TYPING = 5.2;
  const sent = TYPING + q.length / 22 + 0.2;
  const answered = sent + 0.8;
  const SETTLE = 7.6; // the layers sink back into the square
  const BUILD = 8.4;
  const built = ease(now, BUILD, BUILD + 1.8);
  const LIMIT = 22;
  const walked = Math.min(LIMIT, Math.max(0, (now - 10.4) * 8));
  const spreading = walked > 0 && walked < LIMIT;
  const lifted = now >= LIFT[0] && now < SETTLE + 0.7;

  // The streets, and how far the walk from the square has reached along them.
  for (const y of STREETS) for (let x = 2; x <= 61; x += 2) if (!inSquare(x, y)) g.set(x, y, ".", 1);
  for (const x of AVES) for (let y = 4; y < 21; y++) if (!STREETS.includes(y)) g.set(x, y, ":", 1);
  const sources: number[] = [];
  for (let x = PLAZA.l; x <= PLAZA.r; x++) sources.push(cell(x, PLAZA.t - 1), cell(x, PLAZA.b));
  const dist = walkFrom(sources);
  for (const [c, d] of dist) {
    if (d > walked || walked === 0) continue;
    const y = Math.floor(c / 100);
    g.set(c % 100, y, STREETS.includes(y) ? "-" : ":", spreading && d > walked - 3 ? 5 : 4);
  }
  for (const h of city) {
    const reached = walked > 0 && Array.from({ length: h.w + 1 }, (_, i) => dist.get(cell(h.x + i, h.base + 1)) ?? Infinity).some((d) => d <= walked);
    building(g, h.x, h.base, h.w, h.h, reached ? (spreading ? 5 : 4) : 2);
  }
  // Trees in the gaps between the buildings, and the river with a bridge from the square.
  for (const base of BASES) {
    for (let x = 4; x <= 58; x += 3) {
      const square = base > PLAZA.t && base < PLAZA.b && x >= PLAZA.l && x <= PLAZA.r;
      if (!square && g.ch[base * g.cols + x] === " " && g.ch[(base - 1) * g.cols + x] === " ") g.set(x, base, "^", 2);
    }
  }
  const flow = Math.floor(now * 3);
  for (const y of [23, 24]) for (let x = 2; x <= 62; x++) if ((x + flow + y * 2) % 5 < 2) g.set(x, y, "~", 2);
  for (let y = 22; y <= 25; y++) {
    g.set(31, y, "|", 3);
    g.text(32, y, "==", 2);
    g.set(34, y, "|", 3);
  }

  // The selection: traced in orange around the square, marching while it's live, then hatched across.
  const { l, t: top, r, b } = PLAZA;
  const live = now < BUILD;
  const edge: [number, number][] = [];
  for (let x = l; x < r; x++) edge.push([x, top]);
  for (let y = top; y < b; y++) edge.push([r, y]);
  for (let x = r; x > l; x--) edge.push([x, b]);
  for (let y = b; y > top; y--) edge.push([l, y]);
  const traced = ease(now, 0.3, 1.4) * edge.length;
  const march = Math.floor(now * 6);
  edge.forEach(([x, y], i) => {
    if (i >= traced) return;
    const corner = (x === l || x === r) && (y === top || y === b);
    const gap = live && (i + march) % 3 === 0;
    g.set(x, y, corner ? "+" : gap ? " " : y === top || y === b ? "-" : ":", live ? 5 : 3);
  });
  if (now < LIFT[0]) {
    const hatch = ease(now, 1.4, 2) * (r - l);
    for (let y = top + 1; y < b; y++) for (let x = l + 1; x < r; x++) if (x - l < hatch && (x + y * 2) % 4 === 0) g.set(x, y, "/", 5);
  }

  // The new school, rising from the square, its flag raised once it stands.
  if (built > 0) {
    const h = Math.max(1, Math.round(4 * built));
    building(g, 25, b - 1, 13, h, built < 1 ? 5 : 4);
    if (built === 1) g.text(32, b - 1 - h - 2, "|>", 5);
  }

  // The square's layers, lifted out one by one, then sinking back in.
  if (lifted) {
    const sink = ease(now, SETTLE, SETTLE + 0.7);
    LAYERS.forEach((_, k) => {
      if (now < LIFT[k]) return;
      const up = ease(now, LIFT[k], LIFT[k] + 0.7) * (1 - sink);
      layerSheet(g, k, Math.round(top - (top - STACKED[k]) * up), now < LIFT[k] + 1.3 ? 5 : 3);
    });
  }

  // The chat: each layer arrives as a chip in the input, then the question, the reply.
  chatFrame(g, 65);
  if (now >= TYPING && now < sent) typeOut(g, 86, 21, q, TYPING, now, 22, 3);
  if (now >= sent) {
    const text = `${LAYERS.join(" ")} ${q}`;
    const bl = 92 - text.length;
    bubble(g, bl, 2, text, 4, 3);
    LAYERS.forEach((chip, k) => g.text(bl + 2 + k * 5, 3, chip, 5));
  }
  if (now >= sent + 0.2 && now < answered) thinking(g, 69, 7, now);
  if (now >= answered) {
    box(g, 67, 6, 67 + reply.length + 3, 8, 2);
    typeOut(g, 69, 7, reply, answered, now, 30, 3);
  }
  LAYERS.forEach((chip, k) => {
    const flies = LIFT[k] + 0.7;
    const [fx, fy, tx] = [l + SHEET + 6, STACKED[k] + 1, 71 + k * 5];
    if (now >= flies && now < flies + 0.6) {
      const f = ease(now, flies, flies + 0.6);
      for (let s = 0; s < f; s += 0.07) g.set(fx + (tx - fx) * s, fy + (21 - fy) * s, ".", 2);
      g.text(Math.round(fx + (tx - fx) * f), Math.round(fy + (21 - fy) * f), chip, 5);
    } else if (now >= flies + 0.6 && now < sent) g.text(tx, 21, chip, 5);
  });
};

/** The side chat: a faint frame from column `l` to the card's right edge, its input box along the bottom. */
function chatFrame(g: Grid, l: number) {
  box(g, l, 1, 97, 24, 1);
  box(g, l + 2, 20, 95, 22, 2);
  g.set(l + 4, 21, ">", 2);
}

function thinking(g: Grid, x: number, y: number, now: number) {
  g.text(x, y, ". . .".slice(0, 1 + 2 * (Math.floor(now * 4) % 3)), 3);
}

/** No matching motif: a quiet field of glyphs in soft diagonal bands, seeded per project. */
const field: Motif = (g, t, rnd) => {
  const a = 0.14 + rnd() * 0.12;
  const b = 0.35 + rnd() * 0.3;
  const s = rnd() * 10 + (t ?? 0) * 0.6;
  for (let y = 0; y < g.rows; y++) {
    for (let x = 0; x < g.cols; x++) {
      const v = 0.5 + 0.5 * Math.sin(x * a + y * b + s) * Math.cos(y * 0.21 - x * 0.07 + s);
      const k = Math.floor(v * v * RAMP.length);
      if (k > 0) g.set(x, y, RAMP[Math.min(RAMP.length - 1, k)], k > 7 ? 3 : k > 4 ? 2 : 1);
    }
  }
};

// The first match wins, so the RAG motif goes first: its titles can mention "rules" or "generation".
const MOTIFS: [RegExp, Motif][] = [
  [/geo-?toolbox|geospatial|geodata/i, geoToolbox],
  [/\brag\b|retrieval|study.rules|regulation/i, citations],
  [/forecast|predict/i, forecast],
  [/cluster|embedding|face|identity/i, clusters],
  [/crop|pose/i, crop],
  [/generat|packshot|image/i, packshot],
  [/multilingual|language|translat|description/i, languages],
  [/governance|catalog|rules/i, governance],
  [/touch|blob|tracking|multitouch/i, touch],
  [/kaggle|challenge|competition/i, notebook],
];

function motifFor(p: ProjectEntry): Motif {
  return MOTIFS.find(([re]) => re.test(p.label))?.[1] ?? field;
}

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Draw a project's cover for time t (null: the still composition). */
export function drawCover(p: ProjectEntry, t: number | null) {
  const g = new Grid();
  motifFor(p)(g, t, seeded(hash(p.label)), p);
  return g.runs();
}
