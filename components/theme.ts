"use client";
// The theme lives on <html data-theme>, set before first paint by the inline
// script in app/layout.tsx. That attribute *is* the store: this hook just
// subscribes to it, so every reader (toggle, shark pond) stays in step with no
// provider, and the CSS tokens in globals.css switch with it.
import { useCallback, useEffect, useSyncExternalStore } from "react";

export type Theme = "dark" | "light";

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

const read = (): Theme => (document.documentElement.dataset.theme === "light" ? "light" : "dark");

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, read, () => "dark" as Theme);
  // The browser's own toolbar (theme-color) takes the page's colour.
  useEffect(() => {
    const bg = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", bg);
  }, [theme]);
  const toggle = useCallback(() => {
    const next: Theme = read() === "light" ? "dark" : "light";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("theme", next);
    } catch {
      // Private mode / blocked storage: the switch still applies for this visit.
    }
  }, []);
  return { theme, toggle };
}
