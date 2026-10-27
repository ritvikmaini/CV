"use client";
// PROTOTYPE — variant C's projects: on desktop a strip of large tiles that the
// mouse wheel glides sideways (daoho.dev's projects page), on mobile a stacked
// list; each opens a project page in a single centred column.
//
// We have no screenshots, so a tile shows the first page of the project's PDF
// when it has one, otherwise a generated ASCII cover — the same character
// grid as the pond, seeded by the project, so tiles read as one set.
import { useEffect, useMemo, useRef, useState } from "react";
import PdfCard from "@/components/PdfCard";
import { projects, type ProjectEntry } from "@/lib/content";
import type { Go } from "./PortfolioSite";
import { BODY, FRAME, MUTED } from "./ExperiencePage";
import { firstSentence } from "./format";

const GLIDE = 0.18; // share of the remaining distance the strip covers each frame

/** "Identity Resolution via Unsupervised …" → "Identity Resolution". */
export function shortTitle(label: string) {
  return label.split(/\s+via\s+|\s+\(/)[0];
}

function tagline(p: ProjectEntry) {
  if (p.description) return firstSentence(p.description);
  return p.highlights?.[0] ? firstSentence(p.highlights[0]) : "";
}

export default function ProjectsPage({ go }: { go: Go }) {
  return (
    <>
      <DesktopStrip go={go} />
      <MobileList go={go} />
    </>
  );
}

function DesktopStrip({ go }: { go: Go }) {
  const strip = useRef<HTMLDivElement>(null);

  // Vertical wheel anywhere on the page moves the strip sideways, gliding to where it's headed.
  useEffect(() => {
    const el = strip.current;
    if (!el) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let target = el.scrollLeft;
    let raf = 0;
    const glide = () => {
      const gap = target - el.scrollLeft;
      if (Math.abs(gap) < 0.5) {
        el.scrollLeft = target;
        raf = 0;
        return;
      }
      el.scrollLeft += gap * GLIDE;
      raf = requestAnimationFrame(glide);
    };
    const onWheel = (e: WheelEvent) => {
      const sideways = Math.abs(e.deltaX) > Math.abs(e.deltaY);
      if (sideways && el.contains(e.target as Node)) return; // trackpad swipes scroll natively
      const delta = (sideways ? e.deltaX : e.deltaY) * (e.deltaMode === 1 ? 16 : 1);
      if (!raf) target = el.scrollLeft;
      target = Math.max(0, Math.min(el.scrollWidth - el.clientWidth, target + delta));
      if (still) el.scrollLeft = target;
      else if (!raf) raf = requestAnimationFrame(glide);
    };
    window.addEventListener("wheel", onWheel, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("wheel", onWheel);
    };
  }, []);

  return (
    <main className="absolute inset-0 hidden flex-col justify-center pt-12 font-geist lg:flex">
      <div ref={strip} className="no-scrollbar flex gap-3 overflow-x-auto px-[max(1.5rem,calc((100vw-56rem)/2))]">
        {projects.map((p, i) => (
          <button key={p.slug} onClick={() => go("projects", { project: p.slug })} className="group block w-min shrink-0 text-left outline-none">
            <div className="relative aspect-[3/2] h-[min(58vh,38rem)] overflow-hidden bg-ink/[0.05]">
              <Cover project={p} index={i} />
              <span className="pointer-events-none absolute bottom-4 left-4 translate-y-1 rounded-full bg-black/55 px-3 py-1.5 font-geist-mono text-[12px] text-white opacity-0 backdrop-blur-md transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                view project
              </span>
            </div>
            <div className="mt-3 flex items-baseline gap-3">
              <span className="whitespace-nowrap text-[15px]">{shortTitle(p.label)}</span>
              {p.period && <span className={`whitespace-nowrap font-geist-mono text-[12px] ${MUTED}`}>{p.period}</span>}
            </div>
            <p className={`mt-1 line-clamp-2 text-[14px] leading-[1.5] ${MUTED}`}>{tagline(p)}</p>
          </button>
        ))}
      </div>
    </main>
  );
}

function MobileList({ go }: { go: Go }) {
  return (
    <div className="absolute inset-0 overflow-y-auto lg:hidden">
      <main className="flex flex-col px-6 pb-[12vh] pt-[24vw] font-geist">
        {projects.map((p, i) => (
          <article key={p.slug} className="flex flex-col pb-[14vw]">
            <button onClick={() => go("projects", { project: p.slug })} className="relative w-full overflow-hidden rounded-2xl bg-ink/[0.05]" style={{ height: "60vw" }}>
              <Cover project={p} index={i} />
            </button>
            <h2 className="mt-[5vw] text-[20px]">{shortTitle(p.label)}</h2>
            <p className={`mt-1 text-[16px] ${MUTED}`}>{tagline(p)}</p>
            {p.period && <p className={`mt-3 font-geist-mono text-[13px] ${MUTED}`}>{p.period}</p>}
          </article>
        ))}
      </main>
    </div>
  );
}

// ── covers ────────────────────────────────────────────────────────

function Cover({ project, index }: { project: ProjectEntry; index: number }) {
  const pdf = project.pdfs?.[0];
  if (pdf) return <PdfThumb file={pdf.file} thumbnail={pdf.thumbnail} fallback={<AsciiCover seed={index} label={project.label} />} />;
  return <AsciiCover seed={index} label={project.label} />;
}

const RAMP = " .:-=+*#%@";

/** A field of glyphs in soft diagonal bands, seeded per project, with the index stamped on top. */
function AsciiCover({ seed, label }: { seed: number; label: string }) {
  const text = useMemo(() => {
    const cols = 180;
    const rows = 52;
    const a = 0.18 + (seed % 5) * 0.05;
    const b = 0.35 + (seed % 3) * 0.12;
    const out: string[] = [];
    for (let y = 0; y < rows; y++) {
      let row = "";
      for (let x = 0; x < cols; x++) {
        const v = 0.5 + 0.5 * Math.sin(x * a + y * b + seed * 1.7) * Math.cos(y * 0.21 - x * 0.07 + seed);
        const fade = Math.min(1, (rows - y) / 10);
        row += RAMP[Math.min(RAMP.length - 1, Math.floor(v * v * fade * RAMP.length))];
      }
      out.push(row);
    }
    return out.join("\n");
  }, [seed]);
  return (
    <div className="absolute inset-0 overflow-hidden">
      <pre aria-hidden className="absolute inset-0 select-none font-mono text-[11px] leading-[1.05] text-ink/25">{text}</pre>
      <div className="absolute inset-x-6 bottom-6 font-geist-mono">
        <p className="text-[12px] text-accent">{String(seed + 1).padStart(2, "0")}</p>
        <p className="mt-1 max-w-[80%] text-[20px] leading-[1.25] text-ink">{shortTitle(label)}</p>
      </div>
    </div>
  );
}

/** First page of a PDF as a cover image, rendered client-side with pdf.js. */
function PdfThumb({ file, thumbnail, fallback }: { file: string; thumbnail?: string; fallback: React.ReactNode }) {
  const [src, setSrc] = useState<string | null>(thumbnail ?? null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (thumbnail) return;
    let cancelled = false;
    let destroy: (() => void) | undefined;
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
        const task = pdfjs.getDocument(file);
        destroy = () => task.destroy();
        const page = await (await task.promise).getPage(1);
        const base = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: (1100 / base.width) * Math.min(window.devicePixelRatio || 1, 2) });
        const canvas = document.createElement("canvas");
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("no 2d context");
        await page.render({ canvasContext: ctx, viewport }).promise;
        if (!cancelled) setSrc(canvas.toDataURL("image/png"));
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
      destroy?.();
    };
  }, [file, thumbnail]);

  if (failed) return <>{fallback}</>;
  if (!src) return <div className="absolute inset-0 animate-pulse bg-ink/[0.04]" />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.03]" draggable={false} />;
}

// ── one project ───────────────────────────────────────────────────

export function ProjectPage({ slug, go }: { slug: string; go: Go }) {
  const at = projects.findIndex((p) => p.slug === slug);
  const project = projects[at];
  if (!project) return null;
  const prev = projects[(at - 1 + projects.length) % projects.length];
  const next = projects[(at + 1) % projects.length];
  const paragraphs = [...(project.description ? [project.description] : []), ...(project.highlights ?? [])];

  return (
    <div className="absolute inset-0 overflow-y-auto">
      <main className={`${FRAME} pb-40 pt-28 font-geist lg:pt-40`}>
        <button onClick={() => go("projects")} className={`text-[14px] ${MUTED} transition-colors hover:text-ink`}>← Projects</button>
        <h1 className="mt-10 text-[28px] font-medium leading-[1.2] tracking-[-0.015em]">{project.label}</h1>
        <p className={`mt-1 text-[16px] ${MUTED}`}>{[project.period, project.stack?.slice(0, 3).join(" · ")].filter(Boolean).join("  —  ")}</p>

        {paragraphs.map((t, i) => <p key={i} className={`${BODY} ${i === 0 ? "mt-8" : "mt-5"}`}>{t}</p>)}

        {project.link && (
          <p className="mt-6 text-[14px]">
            <a href={project.link} target="_blank" rel="noopener noreferrer" className="underline decoration-ink/30 underline-offset-4 hover:text-accent hover:decoration-accent">
              {project.link.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")} ↗
            </a>
          </p>
        )}

        {project.pdfs && project.pdfs.length > 0 && (
          <div className="mt-12 flex flex-wrap gap-5">
            {project.pdfs.slice(0, 2).map((d, i) => <PdfCard key={d.file} doc={d} index={i} />)}
          </div>
        )}

        {project.stack && project.stack.length > 0 && (
          <div className="mt-12">
            <h2 className={`font-geist-mono text-[12px] lowercase ${MUTED}`}>stack</h2>
            <p className="mt-2 font-geist-mono text-[13px] leading-[1.9] text-ink/80">{project.stack.join(" · ")}</p>
          </div>
        )}

        {project.entries && project.entries.length > 0 && (
          <div className="mt-12">
            {project.entries.map((c, i) => (
              <div key={i} className="border-t border-ink/10 py-6">
                <div className="flex flex-wrap items-baseline gap-x-3">
                  <h3 className="text-[16px] font-medium">{c.name}</h3>
                  {c.accuracy && <span className={`font-geist-mono text-[12px] ${MUTED}`}>{c.accuracy}</span>}
                </div>
                {c.description && <p className={`${BODY} mt-2 text-[15px]`}>{c.description}</p>}
                {c.stack && <p className={`mt-2 font-geist-mono text-[12px] ${MUTED}`}>{c.stack}</p>}
                {c.links && c.links.length > 0 && (
                  <p className="mt-2 flex flex-wrap gap-x-4 font-geist-mono text-[13px]">
                    {c.links.map((l, j) => (
                      <a key={j} href={l.href} target="_blank" rel="noopener noreferrer" className="underline decoration-ink/30 underline-offset-4 hover:text-accent">{l.label} ↗</a>
                    ))}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}

        <nav className="mt-24 flex justify-between gap-6 border-t border-ink/10 pt-6 text-[14px]">
          <button onClick={() => go("projects", { project: prev.slug })} className={`text-left ${MUTED} hover:text-ink`}>← {shortTitle(prev.label)}</button>
          <button onClick={() => go("projects", { project: next.slug })} className={`text-right ${MUTED} hover:text-ink`}>{shortTitle(next.label)} →</button>
        </nav>
      </main>
    </div>
  );
}
