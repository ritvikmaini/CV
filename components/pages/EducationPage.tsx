"use client";
// Education: the same calm column as experience, a school per entry, dated in years.
// A thesis takes two lines: its title, then a quieter line saying it's the thesis and
// its award, like the role · location line under a job on the experience page.
import { education } from "@/lib/content";
import ListHeader from "./ListHeader";
import { BODY, FRAME, MUTED, PAGE_PAD, yearPeriod } from "./site";
import PageLinks from "./PageLinks";

export default function EducationPage() {
  return (
    <main className={`${FRAME} ${PAGE_PAD} font-geist`}>
      <ListHeader title="Education" count={education.length} />

      <div className="mt-14">
        {education.map((e, i) => (
          <article key={i} className="border-t border-ink/10 py-8">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h2 className="text-[17px] font-medium">{e.school}</h2>
              <span className={`font-geist-mono text-[12px] ${MUTED}`}>{yearPeriod(e.period)}</span>
            </div>
            <p className={`mt-1 text-[15px] ${MUTED}`}>{e.degree}</p>
            {e.focus && <p className={`${BODY} mt-4`}>{e.focus}</p>}
            {e.thesis && (
              <div className="mt-4">
                <p className={BODY}>{e.thesis.title}</p>
                <p className={`mt-1 text-[14px] ${MUTED}`}>{["Thesis", e.thesis.award].filter(Boolean).join(" · ")}</p>
              </div>
            )}
          </article>
        ))}
      </div>
      <PageLinks placement="end" />
    </main>
  );
}
