"use client";
// PROTOTYPE — variant C's experience page: one calm column, an entry per role
// with its opening paragraph, and the rest behind "read more". Arriving from a
// hover card (?entry=exp-N) scrolls to that role and opens it.
import { useEffect, useRef, useState } from "react";
import { experience } from "@/lib/content";
import { shortPeriod } from "./format";

export const FRAME = "mx-auto w-full max-w-[56rem] px-6";
export const MUTED = "text-ink/55";
export const BODY = "text-[16px] leading-[1.7] [text-wrap:pretty]";

export default function ExperiencePage({ focus }: { focus: string | null }) {
  const scroller = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<Set<string>>(() => new Set(focus ? [focus] : []));

  useEffect(() => {
    if (!focus) return;
    document.getElementById(focus)?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [focus]);

  const toggle = (slug: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });

  return (
    <div ref={scroller} className="absolute inset-0 overflow-y-auto">
      <main className={`${FRAME} pb-40 pt-28 font-geist lg:pt-40`}>
        <h1 className="text-[28px] font-medium leading-[1.2] tracking-[-0.015em]">Experience</h1>
        <p className={`mt-1 text-[16px] ${MUTED}`}>{experience.length} roles, most recent first.</p>

        <div className="mt-14">
          {experience.map((e) => {
            const expanded = open.has(e.slug);
            const [lead, ...rest] = e.highlights;
            return (
              <article key={e.slug} id={e.slug} className="scroll-mt-28 border-t border-ink/10 py-8">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h2 className="text-[17px] font-medium">{e.company}</h2>
                  <span className={`font-geist-mono text-[12px] ${MUTED}`}>{shortPeriod(e.period)}</span>
                </div>
                <p className={`mt-1 text-[15px] ${MUTED}`}>
                  {e.label} · {e.location}
                </p>
                {lead && <p className={`${BODY} mt-4`}>{lead}</p>}
                {expanded && rest.map((h, i) => <p key={i} className={`${BODY} mt-4`}>{h}</p>)}
                <div className="mt-4 flex flex-wrap items-center gap-5 font-geist-mono text-[13px]">
                  {rest.length > 0 && (
                    <button onClick={() => toggle(e.slug)} className={`${MUTED} transition-colors hover:text-accent`}>
                      {expanded ? "show less ↑" : `read more (${rest.length}) ↓`}
                    </button>
                  )}
                  {e.link && (
                    <a href={e.link} target="_blank" rel="noopener noreferrer"
                      className="underline decoration-ink/30 underline-offset-4 transition-colors hover:text-accent hover:decoration-accent">
                      {(e.linkLabel ?? "visit").replace(/\s*↗$/, "")} ↗
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </main>
    </div>
  );
}
