"use client";
// PROTOTYPE — the About portrait drawn as text. The photo is sampled onto a
// character grid; each cell's glyph density is how far that pixel sits from
// the (plain, bright) wall behind the subject, so the person draws in dense
// glyphs and the wall drops out — on a dark page and a light one alike. The
// grid is cut to a circle that fades out at the shoulders, like the classic
// portrait's mask.
import { useEffect, useState } from "react";

const RAMP = " .,:;i1tfLCG08@";
const COLS = 62;
// A monospace cell is ~0.6em × 1em at line-height 1, so 62 × 36 cells draw a square.
const ROWS = 36;

export default function AsciiPortrait({ src, alt }: { src: string; alt: string }) {
  const [lines, setLines] = useState<string[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      const canvas = document.createElement("canvas");
      canvas.width = COLS;
      canvas.height = ROWS;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, COLS, ROWS);
      const { data } = ctx.getImageData(0, 0, COLS, ROWS);
      const lum = (i: number) => (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;

      // The wall: the average of the top rows, which are all background.
      let wall = 0;
      const top = Math.round(ROWS * 0.15);
      for (let i = 0; i < top * COLS; i++) wall += lum(i * 4);
      wall /= top * COLS;

      const out: string[] = [];
      for (let y = 0; y < ROWS; y++) {
        let row = "";
        for (let x = 0; x < COLS; x++) {
          const dx = (x + 0.5) / COLS - 0.5;
          const dy = (y + 0.5) / ROWS - 0.5;
          const r = Math.hypot(dx, dy) * 2;
          const rim = Math.min(1, Math.max(0, (1 - r) / 0.12));
          const fade = Math.min(1, Math.max(0, (0.98 - (y + 0.5) / ROWS) / 0.2));
          const away = Math.abs(lum((y * COLS + x) * 4) - wall) / Math.max(0.2, wall * 0.8);
          const ink = Math.pow(Math.min(1, away), 0.8) * rim * fade;
          row += RAMP[Math.min(RAMP.length - 1, Math.floor(ink * RAMP.length))];
        }
        out.push(row);
      }
      setLines(out);
    };
    img.src = src;
    return () => {
      cancelled = true;
    };
  }, [src]);

  return (
    <pre
      role="img"
      aria-label={alt}
      className="select-none font-mono text-ink/85"
      style={{ fontSize: "clamp(5.5px, 0.62vw, 8.5px)", lineHeight: 1.0, letterSpacing: "0.02em" }}
    >
      {lines ? lines.join("\n") : Array.from({ length: ROWS }, () => " ".repeat(COLS)).join("\n")}
    </pre>
  );
}
