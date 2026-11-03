"use client";
// One project: its cover, then the write-up in a single calm column, its
// link, documents, stack and (for Kaggle) the challenges, with the previous
// and next project at the foot.
import { Fragment } from "react";
import PdfCard from "@/components/PdfCard";
import { projects } from "@/lib/content";
import AsciiCover from "./AsciiCover";
import { BODY, FRAME, H1, LABEL, LINK, MUTED, PAGE_PAD, bareUrl, shortTitle } from "./site";
import PageLinks from "./PageLinks";

export default function ProjectPage({ slug, onOpen }: { slug: string; onOpen: (id: string) => void }) {
  const at = projects.findIndex((p) => p.slug === slug);
  const project = projects[at];
  if (!project) return null;
  const prev = projects[(at - 1 + projects.length) % projects.length];
  const next = projects[(at + 1) % projects.length];
  const paragraphs = [...(project.description ? [project.description] : []), ...(project.highlights ?? [])];

  return (
    <main className={`${FRAME} ${PAGE_PAD} font-geist`}>
      <button onClick={() => onOpen("projects")} className={`text-[14px] ${MUTED} transition-colors hover:text-ink`}>
        ← Projects
      </button>

      <div className="mt-8">
        <AsciiCover project={project} />
      </div>

      <h1 className={`${H1} mt-10`}>{project.label}</h1>
      {(project.period || project.stack?.length) && (
        <p className={`mt-1 text-[16px] ${MUTED}`}>
          {project.period}
          {project.period && project.stack?.length ? "  —  " : null}
          <Unbroken items={project.stack?.slice(0, 3) ?? []} />
        </p>
      )}

      {paragraphs.map((t, i) => (
        <p key={i} className={`${BODY} ${i === 0 ? "mt-8" : "mt-5"}`}>{t}</p>
      ))}

      {project.link && (
        <p className="mt-6 text-[14px]">
          <a href={project.link} target="_blank" rel="noopener noreferrer" className={LINK}>
            {bareUrl(project.link)} ↗
          </a>
        </p>
      )}

      {project.pdfs && project.pdfs.length > 0 && (
        <section className="mt-12">
          <h2 className={LABEL}>documents</h2>
          <div className="mt-4 flex flex-wrap gap-5">
            {project.pdfs.slice(0, 2).map((d, i) => <PdfCard key={d.file} doc={d} index={i} />)}
          </div>
        </section>
      )}

      {project.stack && project.stack.length > 0 && (
        <section className="mt-12">
          <h2 className={LABEL}>stack</h2>
          <p className="mt-2 font-geist-mono text-[13px] leading-[1.9] text-ink/80"><Unbroken items={project.stack} /></p>
        </section>
      )}

      {project.entries && project.entries.length > 0 && (
        <section className="mt-12">
          {project.entries.map((c, i) => (
            <div key={i} className="border-t border-ink/10 py-6">
              <div className="flex flex-wrap items-baseline gap-x-3">
                <h3 className="text-[16px] font-medium">{c.name}</h3>
                {c.accuracy && <span className={`font-geist-mono text-[12px] ${MUTED}`}>{c.accuracy}</span>}
              </div>
              {c.description && <p className={`${BODY} mt-2 text-[15px]`}>{c.description}</p>}
              {c.stack && <p className={`mt-2 font-geist-mono text-[12px] ${MUTED}`}><Unbroken items={c.stack.split(", ")} sep=", " /></p>}
              {c.links && c.links.length > 0 && (
                <p className="mt-2 flex flex-wrap gap-x-4 font-geist-mono text-[13px]">
                  {c.links.map((l, j) => (
                    <a key={j} href={l.href} target="_blank" rel="noopener noreferrer" className={LINK}>
                      {l.label} ↗
                    </a>
                  ))}
                </p>
              )}
            </div>
          ))}
        </section>
      )}

      <nav className="mt-24 flex justify-between gap-6 border-t border-ink/10 pt-6 text-[14px]">
        <button onClick={() => onOpen(prev.slug)} className={`text-left ${MUTED} transition-colors hover:text-ink`}>
          ← {shortTitle(prev.label)}
        </button>
        <button onClick={() => onOpen(next.slug)} className={`text-right ${MUTED} transition-colors hover:text-ink`}>
          {shortTitle(next.label)} →
        </button>
      </nav>
      <PageLinks placement="end" />
    </main>
  );
}

/** Items joined by `sep`, each kept whole: "scikit-learn" never breaks at its hyphen. */
function Unbroken({ items, sep = " · " }: { items: string[]; sep?: string }) {
  return items.map((item, i) => (
    <Fragment key={item}>
      {i > 0 && sep}
      <span className="whitespace-nowrap">{item}</span>
    </Fragment>
  ));
}
