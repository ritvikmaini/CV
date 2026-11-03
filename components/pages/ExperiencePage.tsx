"use client";
// Experience: one calm column, a role per entry with its opening paragraph and
// the rest behind "read more". Opening a role from the arc lands here scrolled
// to it, already expanded.
import { useEffect, useState } from "react";
import { experience } from "@/lib/content";
import ListHeader from "./ListHeader";
import { BODY, FRAME, LINK, MUTED, PAGE_PAD, yearPeriod } from "./site";
import PageLinks from "./PageLinks";

export default function ExperiencePage({ focus }: { focus: string | null }) {
  const [open, setOpen] = useState<Set<string>>(() => new Set(focus ? [focus] : []));
  // A new role asked for while the page is already open: expand it too.
  const [seen, setSeen] = useState(focus);
  if (focus !== seen) {
    setSeen(focus);
    if (focus && !open.has(focus)) setOpen(new Set(open).add(focus));
  }

  useEffect(() => {
    if (!focus) return;
    // After the page has faded in, so the jump isn't lost under the transition.
    const id = setTimeout(() => document.getElementById(focus)?.scrollIntoView({ block: "start", behavior: "smooth" }), 260);
    return () => clearTimeout(id);
  }, [focus]);

  const toggle = (slug: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });

  return (
    <main className={`${FRAME} ${PAGE_PAD} font-geist`}>
      <ListHeader title="Experience" count={experience.length} />

      <div className="mt-14">
        {experience.map((e) => {
          const expanded = open.has(e.slug);
          const [lead, ...rest] = e.highlights;
          return (
            <article key={e.slug} id={e.slug} className="scroll-mt-28 border-t border-ink/10 py-8">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h2 className="text-[17px] font-medium">{e.company}</h2>
                <span className={`font-geist-mono text-[12px] ${MUTED}`}>{yearPeriod(e.period)}</span>
              </div>
              {/* A wider gap round the dot (its spaces plus a margin): titles can hold commas of
                  their own ("Working Student, AI, …"), so a plain " · " doesn't show where the
                  title ends. The dot is glued to the title's last word, so a wrap never starts a
                  line with it, and the location never breaks. */}
              <p className={`mt-1 text-[15px] ${MUTED}`}>
                {e.label}
                {"\u00a0"}
                <span style={{ margin: "0 0.35em" }}>·</span>{" "}
                <span className="whitespace-nowrap">{e.location}</span>
              </p>
              {lead && <p className={`${BODY} mt-4`}>{lead}</p>}
              {expanded && rest.map((h, i) => <p key={i} className={`${BODY} mt-4`}>{h}</p>)}
              {(rest.length > 0 || e.link) && (
                <div className="mt-4 flex flex-wrap items-center gap-5 font-geist-mono text-[13px]">
                  {rest.length > 0 && (
                    <button onClick={() => toggle(e.slug)} className={`${MUTED} transition-colors hover:text-accent`}>
                      {expanded ? "show less ↑" : `read more (${rest.length}) ↓`}
                    </button>
                  )}
                  {e.link && (
                    <a href={e.link} target="_blank" rel="noopener noreferrer" className={LINK}>
                      {(e.linkLabel ?? "visit").replace(/\s*[↗→]$/, "")} ↗
                    </a>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
      <PageLinks placement="end" />
    </main>
  );
}
