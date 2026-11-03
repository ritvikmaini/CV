"use client";
// Projects: a vertical scroll of every project, each under its own ASCII
// cover (a motif of what it does, see ascii-covers.ts) that plays as it comes
// into view, then its number, title, caption and year. A project opens its own page.
import { projects, type ProjectEntry } from "@/lib/content";
import AsciiCover from "./AsciiCover";
import ListHeader from "./ListHeader";
import { FRAME, MUTED, PAGE_PAD, shortTitle, tagline } from "./site";
import PageLinks from "./PageLinks";

export default function ProjectsPage({ onOpen }: { onOpen: (id: string) => void }) {
  return (
    <main className={`${FRAME} ${PAGE_PAD} font-geist`}>
      <ListHeader title="Projects" count={projects.length} />

      <div className="mt-14 flex flex-col gap-16 sm:gap-20">
        {projects.map((p, i) => (
          <ProjectCard key={p.slug} project={p} index={i} onOpen={() => onOpen(p.slug)} />
        ))}
      </div>
      <PageLinks placement="end" />
    </main>
  );
}

function ProjectCard({ project: p, index, onOpen }: { project: ProjectEntry; index: number; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group block w-full text-left outline-none"
    >
      <AsciiCover project={p} />
      <div className="mt-5 flex items-baseline gap-3">
        <span className="font-geist-mono text-[12px] text-accent">{String(index + 1).padStart(2, "0")}</span>
        <h2 className="text-[19px] font-medium leading-[1.3] decoration-accent decoration-1 underline-offset-[6px] group-hover:underline group-focus-visible:underline">
          {shortTitle(p.label)}
        </h2>
      </div>
      <p className={`mt-1.5 text-[15px] leading-[1.6] ${MUTED}`}>{p.caption ?? tagline(p)}</p>
      {p.period && <p className={`mt-2 font-geist-mono text-[12px] ${MUTED}`}>{p.period}</p>}
    </button>
  );
}
