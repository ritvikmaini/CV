"use client";
// PROTOTYPE — variant C's about page: everything the classic About overlay and
// the education/skills panels hold, as one quiet column.
import { about, education, educationNote, profile, skills } from "@/lib/content";
import { BODY, FRAME, MUTED } from "./ExperiencePage";
import { shortPeriod } from "./format";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-16">
      <h2 className={`font-geist-mono text-[12px] lowercase ${MUTED}`}>{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export default function AboutPage() {
  return (
    <div className="absolute inset-0 overflow-y-auto">
      <main className={`${FRAME} pb-40 pt-28 font-geist lg:pt-40`}>
        <div className="flex items-center gap-5">
          {about.portrait && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={about.portrait} alt={profile.name} className="h-16 w-16 rounded-full object-cover" style={{ filter: "saturate(0.9)" }} />
          )}
          <div>
            <h1 className="text-[28px] font-medium capitalize leading-[1.2] tracking-[-0.015em]">{profile.name.toLowerCase()}</h1>
            <p className={`text-[16px] ${MUTED}`}>{profile.role}</p>
          </div>
        </div>
        {about.status && (
          <p className="mt-8 flex items-center gap-2.5 font-geist-mono text-[13px] text-ink/70">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
            {about.status}
          </p>
        )}
        <p className={`${BODY} mt-6`}>{about.bio}</p>

        {about.focus && about.focus.length > 0 && (
          <Section title="what i work on">
            <div className="grid gap-x-10 gap-y-5 sm:grid-cols-2">
              {about.focus.map((f) => (
                <div key={f.label}>
                  <p className="text-[15px] font-medium">{f.label}</p>
                  <p className={`mt-0.5 text-[15px] ${MUTED}`}>{f.detail}</p>
                </div>
              ))}
            </div>
          </Section>
        )}

        <Section title="education">
          {education.map((e, i) => (
            <div key={i} className="border-t border-ink/10 py-4">
              <div className="flex flex-wrap items-baseline gap-x-3">
                <p className="text-[15px] font-medium">{e.degree}</p>
                <span className={`font-geist-mono text-[12px] ${MUTED}`}>{shortPeriod(e.period)}</span>
              </div>
              <p className={`text-[15px] ${MUTED}`}>{e.school}</p>
              {educationNote(e) && <p className="mt-1 text-[14px] leading-[1.6] text-ink/70">{educationNote(e)}</p>}
            </div>
          ))}
        </Section>

        <Section title="skills">
          {skills.map((c) => (
            <div key={c.label} className="border-t border-ink/10 py-4 sm:grid sm:grid-cols-[13rem_1fr] sm:gap-6">
              <p className="text-[14px] font-medium">{c.label}</p>
              <p className={`mt-1 font-geist-mono text-[12.5px] leading-[1.9] sm:mt-0 ${MUTED}`}>{c.items.join(" · ")}</p>
            </div>
          ))}
        </Section>

        <Section title="elsewhere">
          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <p className="text-[15px] font-medium">Contact</p>
              <a href={`mailto:${profile.email}`} className="text-[15px] underline decoration-ink/30 underline-offset-4 hover:text-accent">{profile.email}</a>
              <p className={`text-[15px] ${MUTED}`}>{profile.location}</p>
            </div>
            <div>
              <p className="text-[15px] font-medium">Languages</p>
              {about.languages.map((l) => <p key={l} className={`text-[15px] ${MUTED}`}>{l}</p>)}
            </div>
          </div>
        </Section>

        <p className="mt-16 text-[12px] leading-relaxed text-ink/35">
          This site uses cookieless, privacy-first analytics — no cookies, no cross-day tracking, no personal data stored.
        </p>
      </main>
    </div>
  );
}
