"use client";
// Skills as drawers: each category is one quiet row (its name, how many
// skills it holds, the first few as a preview) that opens to the full list.
// A search field finds a skill across every drawer: matching drawers open,
// the rest step back, and the match is marked in orange, so "do you know
// BigQuery?" is one word away. A skill used in three projects or fewer carries
// small citations: the numbers of the projects that used it, newest first (as
// on the projects page), each naming its project on hover and opening it on a click.
import { AnimatePresence, motion } from "framer-motion";
import { Fragment, useMemo, useState } from "react";
import { skills } from "@/lib/content";
import { citationsFor, type Citation } from "./skill-citations";
import { H2, MUTED, shortTitle } from "./site";

const EASE = [0.22, 1, 0.36, 1] as const;

/** `text` with the first case-insensitive match of `q` marked. */
function Marked({ text, q }: { text: string; q: string }) {
  const at = q ? text.toLowerCase().indexOf(q) : -1;
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <span className="text-accent">{text.slice(at, at + q.length)}</span>
      {text.slice(at + q.length)}
    </>
  );
}

/** A skill's citations: its projects' numbers, quiet until hovered, each naming its project in a small label above. */
function Cites({ skill, onOpen }: { skill: string; onOpen?: (id: string) => void }) {
  const cites = citationsFor(skill);
  if (cites.length === 0) return null;
  return (
    <span className="font-geist-mono tabular-nums" style={{ fontSize: "10px", position: "relative", top: "-0.6em", marginLeft: "0.3em" }}>
      {cites.map((c, k) => (
        <Fragment key={c.number}>
          {k > 0 && <span className="text-ink/25">,</span>}
          <Cite cite={c} onOpen={onOpen} />
        </Fragment>
      ))}
    </span>
  );
}

function Cite({ cite: c, onOpen }: { cite: Citation; onOpen?: (id: string) => void }) {
  const [hover, setHover] = useState(false);
  const title = shortTitle(c.project.label);
  return (
    <button
      type="button"
      onClick={() => onOpen?.(c.project.slug)}
      onPointerEnter={(e) => e.pointerType === "mouse" && setHover(true)}
      onPointerLeave={() => setHover(false)}
      onFocus={(e) => e.currentTarget.matches(":focus-visible") && setHover(true)}
      onBlur={() => setHover(false)}
      aria-label={`Used in project ${c.number}, ${title}`}
      className={`relative leading-none transition-colors ${hover ? "text-accent" : "text-ink/40"}`}
    >
      {c.number}
      <AnimatePresence>
        {hover && (
          <motion.span
            aria-hidden
            initial={{ opacity: 0, y: 2 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.15 } }}
            exit={{ opacity: 0, transition: { duration: 0.1 } }}
            className="rounded border border-ink/15 bg-bg px-2 py-1 text-[11px] text-ink/80"
            style={{ position: "absolute", left: 0, bottom: "calc(100% + 6px)", whiteSpace: "nowrap", pointerEvents: "none", zIndex: 1 }}
          >
            {c.number} · {title}
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}

export default function SkillDrawers({ onOpen }: { onOpen?: (id: string) => void }) {
  const [open, setOpen] = useState<Set<number>>(() => new Set());
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();

  // While searching, a drawer shows only its matches, and opens if it has any.
  const shown = useMemo(
    () => skills.map((c) => (q ? c.items.filter((it) => it.toLowerCase().includes(q)) : c.items)),
    [q],
  );
  const total = shown.reduce((n, items) => n + items.length, 0);
  const isOpen = (i: number) => (q ? shown[i].length > 0 : open.has(i));
  const allOpen = open.size === skills.length;

  const toggle = (i: number) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });

  return (
    <div>
      <div className="flex items-baseline justify-between gap-6">
        <h2 className={H2}>Skills</h2>
        {!q && (
          <button
            type="button"
            onClick={() => setOpen(allOpen ? new Set() : new Set(skills.map((_, i) => i)))}
            className={`font-geist-mono text-[12px] ${MUTED} transition-colors hover:text-accent`}
          >
            {allOpen ? "collapse all" : "expand all"}
          </button>
        )}
      </div>

      <label className="mt-4 flex items-center gap-3 border-b border-ink/15 pb-2 transition-colors focus-within:border-accent">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="shrink-0 text-ink/40" aria-hidden>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            // Escape clears the search instead of leaving the page.
            if (e.key === "Escape" && query) {
              e.stopPropagation();
              setQuery("");
            }
          }}
          placeholder="find a skill — python, pytorch, bigquery…"
          aria-label="Find a skill"
          className="w-full bg-transparent font-geist-mono text-[13px] text-ink outline-none placeholder:text-ink/35"
        />
        {q && (
          <span className={`shrink-0 font-geist-mono text-[12px] tabular-nums ${total ? "text-accent" : MUTED}`}>
            {total ? `${total} found` : "none"}
          </span>
        )}
      </label>

      <div className="mt-2">
        {skills.map((cat, i) => {
          const items = shown[i];
          const expanded = isOpen(i);
          const dimmed = q !== "" && items.length === 0;
          const preview = cat.items.slice(0, 3).join(" · ");
          return (
            <div key={cat.label} className={`border-b border-ink/10 transition-opacity duration-200 ${dimmed ? "opacity-35" : ""}`}>
              <button
                type="button"
                onClick={() => !q && toggle(i)}
                aria-expanded={expanded}
                aria-controls={`skills-${i}`}
                className="group grid w-full grid-cols-[1fr_auto_auto] items-baseline gap-x-5 py-4 text-left sm:grid-cols-[minmax(0,16rem)_1fr_auto_auto]"
              >
                <span className="text-[15px] font-medium transition-colors group-hover:text-accent">{cat.label}</span>
                <span
                  className={`hidden truncate font-geist-mono text-[12px] ${MUTED} transition-opacity duration-200 sm:block ${expanded ? "opacity-0" : ""}`}
                >
                  {preview}
                  {cat.items.length > 3 && <span className="text-ink/35"> +{cat.items.length - 3}</span>}
                </span>
                <span className={`font-geist-mono text-[12px] tabular-nums ${q && items.length ? "text-accent" : MUTED}`}>
                  {q ? `${items.length}/${cat.items.length}` : cat.items.length}
                </span>
                {/* A plus that turns into a cross as the drawer opens. */}
                <span aria-hidden className={`relative h-[11px] w-[11px] self-center transition-transform duration-300 ${expanded ? "rotate-45 text-accent" : "text-ink/45"}`}>
                  <span className="absolute left-0 top-1/2 h-px w-full -translate-y-1/2 bg-current" />
                  <span className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-current" />
                </span>
              </button>

              <AnimatePresence initial={false}>
                {expanded && (
                  <motion.div
                    id={`skills-${i}`}
                    key="items"
                    // Clipped only while it opens or closes, so a citation's label can rise above the first row.
                    initial={{ height: 0, opacity: 0, overflow: "hidden" }}
                    animate={{ height: "auto", opacity: 1, transitionEnd: { overflow: "visible" } }}
                    exit={{ height: 0, opacity: 0, overflow: "hidden" }}
                    transition={{ duration: 0.32, ease: EASE }}
                  >
                    <ul className="grid grid-cols-2 gap-x-6 gap-y-2.5 pb-6 pt-1 sm:grid-cols-3">
                      {items.map((it, k) => (
                        <motion.li
                          key={it}
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: Math.min(k, 16) * 0.018, duration: 0.25 }}
                          className="group/item flex items-baseline gap-2.5 text-[14px] leading-[1.45] text-ink/80"
                        >
                          <span className="h-1 w-1 shrink-0 translate-y-[-0.2em] rounded-full bg-ink/25 transition-colors group-hover/item:bg-accent" />
                          <span>
                            <Marked text={it} q={q} />
                            <Cites skill={it} onOpen={onOpen} />
                          </span>
                        </motion.li>
                      ))}
                    </ul>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </div>
  );
}
