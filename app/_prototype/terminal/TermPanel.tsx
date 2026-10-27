"use client";
// PROTOTYPE — terminal skin of components/SectionPanel.tsx. Same routing by
// slug (education / skills / exp-N / proj-N) and the same content, in the
// same order; each page is a framed window "printed" by a shell command.
import { AnimatePresence } from "framer-motion";
import type { SectionPanelProps } from "@/components/SectionPanel";
import PdfCard from "@/components/PdfCard";
import { education, educationNote, experience, projects, sectionLabel, skills } from "@/lib/content";
import { Arrows, H1, H2, Meta, OpenLink, Prompt, Tags, TermWindow } from "./TermWindow";

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

function pathFor(section: string) {
  if (section.startsWith("exp-")) {
    const e = experience.find((x) => x.slug === section);
    return `~/experience/${slugify(e?.company ?? section)}.md`;
  }
  if (section.startsWith("proj-")) {
    const p = projects.find((x) => x.slug === section);
    return `~/projects/${slugify(p?.label ?? section)}.md`;
  }
  return `~/${section}.md`;
}

export default function TermPanel({ section, onClose }: SectionPanelProps) {
  return (
    <AnimatePresence>
      {section && (
        <TermWindow key={section} path={pathFor(section)} onClose={onClose}>
          <Prompt>cat {pathFor(section).replace("~/", "")}</Prompt>
          {section === "education" && <Education />}
          {section === "skills" && <Skills />}
          {section.startsWith("exp-") && <ExperienceEntry slug={section} />}
          {section.startsWith("proj-") && <ProjectEntry slug={section} />}
        </TermWindow>
      )}
    </AnimatePresence>
  );
}

function Education() {
  return (
    <>
      <H1>{sectionLabel("education")}</H1>
      <div style={{ marginTop: "1.75rem" }}>
        {education.map((e, i) => (
          <div key={i} className="border-l border-ink/20 pl-5" style={{ marginTop: i === 0 ? 0 : "1.6rem" }}>
            <p className="text-[16px] font-semibold text-ink md:text-[18px]">{e.degree}</p>
            <p className="mt-1 text-[14px] text-ink/70">@ {e.school}</p>
            <div className="mt-1.5"><Meta>{e.period}</Meta></div>
            {educationNote(e) && <p className="mt-2 max-w-3xl text-[13.5px] leading-[1.7] text-ink/60">{educationNote(e)}</p>}
          </div>
        ))}
      </div>
    </>
  );
}

function Skills() {
  return (
    <>
      <H1>{sectionLabel("skills")}</H1>
      <div style={{ marginTop: "1.5rem" }}>
        {skills.map((cat, i) => (
          <div key={cat.label}>
            <H2 first={i === 0}>{cat.label}</H2>
            <Tags items={cat.items} />
          </div>
        ))}
      </div>
    </>
  );
}

function ExperienceEntry({ slug }: { slug: string }) {
  const entry = experience.find((e) => e.slug === slug);
  if (!entry) return null;
  return (
    <>
      <H1>{entry.label}</H1>
      <p className="text-[15px] text-ink/75">@ {entry.company}</p>
      <div className="mt-2 space-y-0.5">
        <Meta>{entry.period}</Meta>
        <Meta>{entry.location}</Meta>
      </div>
      {entry.highlights.length > 0 && (
        <>
          <H2>log</H2>
          <Arrows items={entry.highlights} />
        </>
      )}
      {entry.link && (
        <div style={{ marginTop: "1.5rem" }}>
          <OpenLink href={entry.link}>{(entry.linkLabel ?? "link").replace(" ↗", "")}</OpenLink>
        </div>
      )}
    </>
  );
}

function ProjectEntry({ slug }: { slug: string }) {
  const entry = projects.find((p) => p.slug === slug);
  if (!entry) return null;
  return (
    <>
      <H1>{entry.label}</H1>
      {entry.period && <Meta>{entry.period}</Meta>}
      {entry.description && (
        <p className="max-w-3xl text-[14.5px] leading-[1.75] text-ink/75" style={{ marginTop: "1.25rem" }}>{entry.description}</p>
      )}
      {entry.highlights && entry.highlights.length > 0 && (
        <>
          <H2>readme</H2>
          <Arrows items={entry.highlights} />
        </>
      )}
      {entry.stack && entry.stack.length > 0 && (
        <>
          <H2>stack</H2>
          <Tags items={entry.stack} />
        </>
      )}
      {entry.link && (
        <div style={{ marginTop: "1.5rem" }}>
          <OpenLink href={entry.link}>{entry.link.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}</OpenLink>
        </div>
      )}
      {entry.pdfs && entry.pdfs.length > 0 && (
        <>
          <H2>attachments</H2>
          <div className="flex flex-wrap" style={{ gap: "1.25rem" }}>
            {entry.pdfs.slice(0, 2).map((d, i) => <PdfCard key={d.file} doc={d} index={i} />)}
          </div>
        </>
      )}
      {entry.entries && entry.entries.length > 0 && (
        <>
          <H2>entries</H2>
          <div>
            {entry.entries.map((c, i) => (
              <div key={i} className="border-l border-ink/20 pl-5" style={{ marginTop: i === 0 ? 0 : "1.5rem" }}>
                <p className="text-[15px] font-semibold text-ink">{c.name}</p>
                {c.accuracy && <div className="mt-1"><Meta>{c.accuracy}</Meta></div>}
                {c.description && <p className="mt-2 max-w-3xl text-[13.5px] leading-[1.7] text-ink/65">{c.description}</p>}
                {c.stack && (
                  <div className="mt-2.5">
                    <Tags small items={c.stack.split(",").map((s) => s.trim()).filter(Boolean)} />
                  </div>
                )}
                {c.links && c.links.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
                    {c.links.map((l, j) => <OpenLink key={j} href={l.href}>{l.label}</OpenLink>)}
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}
