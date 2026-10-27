"use client";
// PROTOTYPE — the terminal skin's overlay: a full-screen layer holding one
// framed "window" with a path in its title bar and [esc] to close, plus the
// small type primitives every terminal panel is built from.
import { motion } from "framer-motion";
import type { ReactNode } from "react";

export function TermWindow({ path, onClose, children }: { path: string; onClose: () => void; children: ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      className="term-overlay fixed inset-0 z-[100] overflow-y-auto font-mono"
    >
      <div style={{ padding: "clamp(1rem, 4vh, 3rem) clamp(1rem, 4vw, 3.5rem) calc(clamp(1rem, 4vh, 3rem) + 1.75rem)" }}>
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.05 }}
          className="relative mx-auto max-w-6xl border border-ink/20"
          style={{ background: "color-mix(in srgb, var(--bg) 92%, transparent)" }}
        >
          {/* ASCII corners over the frame */}
          {["-left-[0.3em] -top-[0.62em]", "-right-[0.3em] -top-[0.62em]", "-left-[0.3em] -bottom-[0.62em]", "-right-[0.3em] -bottom-[0.62em]"].map((pos) => (
            <span key={pos} aria-hidden className={`absolute ${pos} text-[13px] leading-none text-accent`}>+</span>
          ))}

          {/* Title bar */}
          <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-ink/15 px-4 py-2.5 text-[12px] lowercase"
            style={{ background: "color-mix(in srgb, var(--ink) 4%, var(--bg))" }}>
            <span className="min-w-0 truncate text-ink/60">
              <span className="text-accent">●</span>&nbsp; {path}
            </span>
            <button
              onClick={onClose}
              className="shrink-0 text-ink/55 transition-colors hover:text-accent"
              aria-label="Close"
            >
              [esc] close ✕
            </button>
          </div>

          <div style={{ padding: "clamp(1.5rem, 4vw, 3.25rem)" }}>{children}</div>
        </motion.div>
      </div>
    </motion.div>
  );
}

/** `$ command` — the line that "produced" the page below it. */
export function Prompt({ children }: { children: ReactNode }) {
  return (
    <p className="text-[13px] lowercase text-ink/45" style={{ marginBottom: "1.25rem" }}>
      <span className="text-accent">~</span> $ {children}
    </p>
  );
}

export function H1({ children }: { children: ReactNode }) {
  return (
    <h2 className="text-[1.75rem] font-bold leading-[1.15] tracking-tight text-ink md:text-[2.6rem] lowercase"
      style={{ marginBottom: "0.9rem" }}>
      <span className="text-accent"># </span>
      {children}
    </h2>
  );
}

export function H2({ children, first = false }: { children: ReactNode; first?: boolean }) {
  return (
    <h3 className="text-[13px] font-semibold lowercase text-ink/70" style={{ marginTop: first ? 0 : "2rem", marginBottom: "0.75rem" }}>
      <span className="text-accent">## </span>
      {children}
    </h3>
  );
}

/** Dimmed `// comment` line for dates, places and other metadata. */
export function Meta({ children }: { children: ReactNode }) {
  return <p className="text-[12.5px] lowercase text-ink/45">{"// "}{children}</p>;
}

export function Arrows({ items }: { items: string[] }) {
  return (
    <div className="max-w-3xl">
      {items.map((h, i) => (
        <p key={i} className="flex gap-3 text-[14.5px] leading-[1.75] text-ink/75" style={{ marginTop: i === 0 ? 0 : "0.75rem" }}>
          <span className="shrink-0 text-accent">-&gt;</span>
          <span>{h}</span>
        </p>
      ))}
    </div>
  );
}

/** `[ item ]` chips, wrapping. */
export function Tags({ items, small = false }: { items: string[]; small?: boolean }) {
  return (
    <div className="flex flex-wrap" style={{ gap: small ? "0.3rem 0.5rem" : "0.45rem 0.65rem" }}>
      {items.map((t) => (
        <span key={t} className={`whitespace-nowrap text-ink/80 transition-colors hover:text-accent ${small ? "text-[12px]" : "text-[13px]"}`}>
          <span className="text-ink/30">[</span>
          {t.toLowerCase()}
          <span className="text-ink/30">]</span>
        </span>
      ))}
    </div>
  );
}

export function OpenLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer"
      className="inline-block text-[13px] lowercase text-ink/60 underline decoration-ink/25 underline-offset-4 transition-colors hover:text-accent hover:decoration-accent">
      <span className="text-ink/35">$ open </span>
      {children} ↗
    </a>
  );
}
