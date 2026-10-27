"use client";
// PROTOTYPE — the floating bar that flips between the home-page variants.
// Not part of any design being evaluated; hidden in production builds.
//
// Keys: [ and ] cycle variants (the arrow keys belong to the arc), t flips the theme.
import { useCallback, useEffect } from "react";
import { useTheme } from "@/components/theme";
import { ThemeIcon } from "@/components/ThemeToggle";

export const VARIANTS = [
  { key: "A", name: "Arc home + daoho-style pages" },
  { key: "B", name: "A + terminal skin" },
  { key: "C", name: "daoho.dev, as the original" },
] as const;

export type VariantKey = (typeof VARIANTS)[number]["key"];

export default function PrototypeSwitcher({ current }: { current: VariantKey }) {
  const { theme, toggle } = useTheme();
  const index = VARIANTS.findIndex((v) => v.key === current);

  const go = useCallback(
    (step: number) => {
      const next = VARIANTS[(index + step + VARIANTS.length) % VARIANTS.length];
      const params = new URLSearchParams(window.location.search);
      params.set("variant", next.key);
      // Integrates with useSearchParams, so the page re-renders without a reload.
      window.history.replaceState(null, "", `?${params.toString()}`);
    },
    [index],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement as HTMLElement | null;
      if (el && (el.matches("input, textarea") || el.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "]") go(1);
      else if (e.key === "[") go(-1);
      else if (e.key === "t") toggle();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, toggle]);

  if (process.env.NODE_ENV === "production") return null;

  const v = VARIANTS[index];
  return (
    <div
      data-pond-ignore
      className="fixed bottom-10 left-1/2 z-[200] flex -translate-x-1/2 items-center gap-1 rounded-full px-1.5 py-1.5 text-[12px] shadow-[0_8px_30px_rgba(0,0,0,0.35)]"
      style={{ background: "#ff3d7f", color: "#fff", fontFamily: "ui-sans-serif, system-ui, sans-serif" }}
    >
      <button type="button" onClick={() => go(-1)} aria-label="Previous variant"
        className="rounded-full px-2.5 py-1 hover:bg-white/20">←</button>
      <span className="select-none whitespace-nowrap px-2 font-medium tabular-nums">
        {v.key} <span className="opacity-80">· {v.name}</span>
      </span>
      <button type="button" onClick={() => go(1)} aria-label="Next variant"
        className="rounded-full px-2.5 py-1 hover:bg-white/20">→</button>
      <span className="mx-1 h-4 w-px bg-white/40" />
      <button type="button" onClick={toggle} aria-label="Toggle theme" title="Toggle theme (t)"
        className="flex items-center gap-1.5 rounded-full px-2.5 py-1 hover:bg-white/20">
        <ThemeIcon light={theme === "light"} size={13} />
        <span>{theme}</span>
      </button>
    </div>
  );
}
