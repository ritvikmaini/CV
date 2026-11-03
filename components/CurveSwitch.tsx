"use client";
// Development only: compare the phone arc's curve presets on a real phone with
// ?curve=softer|subtle and a small pill that flips between them. In production
// the shipped preset (CURVE in MobileLayout) always wins and nothing renders.
import { useSyncExternalStore } from "react";
import { CURVES, type CurvePreset } from "./arc-motion";

const DEV = process.env.NODE_ENV !== "production";
const EVENT = "curve-preset";

const read = (): CurvePreset | null => {
  const v = new URLSearchParams(window.location.search).get("curve");
  return v && v in CURVES ? (v as CurvePreset) : null;
};
const subscribe = (onChange: () => void) => {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("popstate", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("popstate", onChange);
  };
};

/** The curve to draw: the URL's preset while developing, otherwise `fallback`. */
export function useCurvePreset(fallback: CurvePreset): CurvePreset {
  const fromUrl = useSyncExternalStore(subscribe, read, () => null);
  return (DEV && fromUrl) || fallback;
}

export default function CurveSwitch({ preset }: { preset: CurvePreset }) {
  if (!DEV) return null;
  const next = () => {
    const names = Object.keys(CURVES) as CurvePreset[];
    const url = new URL(window.location.href);
    url.searchParams.set("curve", names[(names.indexOf(preset) + 1) % names.length]);
    window.history.replaceState(window.history.state, "", url);
    window.dispatchEvent(new Event(EVENT));
  };
  return (
    <button
      type="button"
      data-pond-ignore
      onClick={next}
      className="fixed left-1/2 z-[200] h-11 -translate-x-1/2 rounded-full bg-[#2563eb] px-4 font-sans text-[13px] text-white"
      style={{ top: "max(0.5rem, env(safe-area-inset-top))" }}
    >
      curve: {preset} (dev)
    </button>
  );
}
