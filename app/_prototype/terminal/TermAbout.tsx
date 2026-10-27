"use client";
// PROTOTYPE — terminal skin of components/AboutModal.tsx: the same content
// (status, bio, focus areas, education, contact, languages, privacy note)
// with the portrait rendered as ASCII.
import { AnimatePresence } from "framer-motion";
import type { AboutModalProps } from "@/components/AboutModal";
import { about, education, profile, sectionLabel } from "@/lib/content";
import AsciiPortrait from "./AsciiPortrait";
import { H1, H2, Meta, Prompt, TermWindow } from "./TermWindow";

export default function TermAbout({ isOpen, onClose }: AboutModalProps) {
  const latest = education[0];
  return (
    <AnimatePresence>
      {isOpen && (
        <TermWindow path="~/about.md" onClose={onClose}>
          <div className="md:flex md:items-start md:gap-12">
            <div className="md:flex-1">
              <Prompt>cat about.md</Prompt>
              <H1>{sectionLabel("about")}</H1>
              {about.status && (
                <p className="flex items-start gap-2.5 text-[12.5px] lowercase text-ink/60" style={{ marginTop: "1.1rem" }}>
                  <span className="relative mt-[0.35em] flex h-2 w-2 shrink-0">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-60" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
                  </span>
                  {about.status}
                </p>
              )}
              <p className="max-w-2xl text-[15px] leading-[1.8] text-ink/80" style={{ marginTop: "1.5rem" }}>{about.bio}</p>
            </div>
            {about.portrait && (
              <div className="mt-8 flex justify-center md:mt-2 md:shrink-0">
                <AsciiPortrait src={about.portrait} alt={profile.name} />
              </div>
            )}
          </div>

          {about.focus && about.focus.length > 0 && (
            <>
              <H2>what i work on</H2>
              <div className="border-t border-ink/15">
                {about.focus.map((f, i) => (
                  <div key={f.label} className="group grid grid-cols-[3rem_1fr] gap-x-4 border-b border-ink/15 py-3 md:grid-cols-[3rem_16rem_1fr]">
                    <span className="text-[12.5px] text-accent">{String(i + 1).padStart(2, "0")}</span>
                    <span className="text-[14px] font-semibold lowercase text-ink transition-colors group-hover:text-accent">{f.label}</span>
                    <span className="col-start-2 text-[13.5px] text-ink/60 md:col-start-auto">{f.detail}</span>
                  </div>
                ))}
              </div>
            </>
          )}

          <div className="grid gap-10 md:grid-cols-3" style={{ marginTop: "0.5rem" }}>
            <div>
              <H2>education</H2>
              <p className="text-[14px] text-ink">{latest.degree}</p>
              <p className="mt-1 text-[13.5px] text-ink/70">@ {latest.school}</p>
              <div className="mt-1.5"><Meta>{latest.period}</Meta></div>
            </div>
            <div>
              <H2>contact</H2>
              <a href={`mailto:${profile.email}`} className="text-[14px] text-ink underline decoration-ink/25 underline-offset-4 hover:text-accent hover:decoration-accent">
                {profile.email}
              </a>
              <div className="mt-1.5"><Meta>{profile.location}</Meta></div>
            </div>
            <div>
              <H2>languages</H2>
              {about.languages.map((l) => (
                <p key={l} className="text-[13.5px] lowercase text-ink/80">{l}</p>
              ))}
            </div>
          </div>

          <p className="text-[11.5px] lowercase leading-relaxed text-ink/35" style={{ marginTop: "2.5rem" }}>
            {"// this site uses cookieless, privacy-first analytics — no cookies, no cross-day tracking, no personal data stored."}
          </p>
        </TermWindow>
      )}
    </AnimatePresence>
  );
}
