"use client";
// PROTOTYPE — a vim/tmux-style status line pinned to the bottom (desktop only):
// the mode, where you are in the arc, the keys that work, the pond's sharks and
// food, the links, and the theme switch. It stays above overlays (mode flips to VIEW while one is open).
import type { ArcChromeProps } from "@/components/ArcSite";
import ThemeToggle from "@/components/ThemeToggle";
import { useTheme } from "@/components/theme";
import { profile } from "@/lib/content";

const LINKS = [
  { label: "email",    href: `mailto:${profile.email}`, external: false },
  { label: "linkedin", href: profile.links.linkedin,    external: true  },
  { label: "github",   href: profile.links.github,      external: true  },
  { label: "resume",   href: profile.links.resume,      external: true  },
];

const SEGMENT = { paddingLeft: "0.8rem", paddingRight: "0.8rem" };

export default function TermStatusBar({ arcView, activeIndex, items, isAnyOpen, stats }: ArcChromeProps) {
  const { theme } = useTheme();
  const item = items[activeIndex];
  const path = arcView === "sections" ? "~" : `~/${arcView}`;
  return (
    <div
      className="fixed inset-x-0 bottom-0 z-[110] hidden md:flex items-stretch font-mono lowercase select-none"
      data-pond-avoid
      style={{ height: "1.75rem", fontSize: "0.72rem", background: "color-mix(in srgb, var(--ink) 6%, var(--bg))" }}
    >
      <span className="flex items-center bg-accent font-semibold uppercase tracking-wider" style={{ ...SEGMENT, color: "var(--bg)" }}>
        {isAnyOpen ? "view" : "normal"}
      </span>
      <span className="flex items-center text-ink/75" style={{ ...SEGMENT, background: "color-mix(in srgb, var(--ink) 11%, var(--bg))" }}>
        {path}
      </span>
      <span className="flex min-w-0 items-center truncate text-ink/55" style={SEGMENT}>
        {item ? item.label.toLowerCase() : ""}
      </span>

      <span className="flex items-center text-ink/40" style={{ ...SEGMENT, marginLeft: "auto", gap: "1.1rem" }}>
        <span>↑↓ scroll</span>
        <span>⏎ open</span>
        <span>esc {arcView === "sections" ? "close" : "back"}</span>
        <span>click feed</span>
      </span>
      <span className="flex items-center tabular-nums text-ink/60" style={SEGMENT}>
        {stats.sharks} sharks · <span key={stats.food} className="food-flash">{stats.food} food</span>
      </span>
      <span className="flex items-center" style={{ ...SEGMENT, gap: "1.1rem", background: "color-mix(in srgb, var(--ink) 11%, var(--bg))" }}>
        {LINKS.map((l) => (
          <a
            key={l.label}
            href={l.href}
            {...(l.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            className="text-ink/75 transition-colors hover:text-accent"
          >
            {l.label}
            {l.external ? " ↗" : ""}
          </a>
        ))}
      </span>
      <span className="flex items-center tabular-nums text-ink/60" style={SEGMENT}>
        {activeIndex + 1}/{items.length}
      </span>
      <span className="flex items-center text-ink/70" style={{ ...SEGMENT, gap: "0.45rem", background: "color-mix(in srgb, var(--ink) 11%, var(--bg))" }}>
        <ThemeToggle className="hover:text-accent" size={12} />
        {theme}
      </span>
    </div>
  );
}
