"use client";
// About, in the same calm column as the other pages: the portrait, name and one
// line on who I am; the intro; what I work on; contact and languages; and the
// skills (as drawers) last. Education has a page of its own.
import { Fragment, useEffect, useRef, useState } from "react";
import type { AboutModalProps } from "@/components/AboutModal";
import { about, profile } from "@/lib/content";
import { PageLayer, PageScroll } from "./SitePages";
import SkillDrawers from "./SkillDrawers";
import { BODY, FRAME, H1, H2, LINK, MUTED, PAGE_PAD } from "./site";
import PageLinks from "./PageLinks";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-16">
      <h2 className={H2}>{title}</h2>
      <div className="mt-6">{children}</div>
    </section>
  );
}

/** A small button that copies `text`, and says so for a moment. */
function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // No clipboard API (an old browser, a non-secure page): copy through a hidden field instead.
      const field = Object.assign(document.createElement("textarea"), { value: text });
      document.body.append(field);
      field.select();
      document.execCommand("copy");
      field.remove();
    }
    setCopied(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied(false), 1600);
  };
  return (
    <button
      type="button"
      onClick={copy}
      aria-label={copied ? `${label} copied` : `Copy ${label}`}
      className={`inline-flex items-center gap-1.5 transition-colors ${copied ? "text-accent" : "text-ink/40 hover:text-accent"}`}
    >
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {copied ? (
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        ) : (
          <>
            <rect x="8.5" y="8.5" width="11" height="11" rx="2.5" />
            <path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5" />
          </>
        )}
      </svg>
      <span aria-live="polite" className="font-geist-mono text-[12px]">{copied ? "copied" : ""}</span>
    </button>
  );
}

/** Items in one row with the site's spaced dot between them, each dot glued to the item before it, so a wrap never starts a line with one. */
function Dotted({ items }: { items: string[] }) {
  return items.map((item, i) => (
    <Fragment key={item}>
      {i > 0 && " "}
      <span className="whitespace-nowrap">
        {item}
        {i < items.length - 1 && (
          <>
            {" "}
            <span style={{ margin: "0 0.35em" }}>·</span>
          </>
        )}
      </span>
    </Fragment>
  ));
}

export default function AboutPage({ isOpen, onOpen }: AboutModalProps) {
  return (
    <PageLayer open={isOpen}>
      <PageScroll id="about">
        <main className={`${FRAME} ${PAGE_PAD} font-geist`}>
          <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:gap-7">
            {about.portrait && (
              // A circle with a hairline ring a few pixels out, the way the site draws its edges.
              <span className="shrink-0 rounded-full border border-ink/15 p-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={about.portrait}
                  alt={profile.name}
                  className="block rounded-full object-cover"
                  style={{ width: "clamp(5.5rem, 14vw, 7.5rem)", height: "clamp(5.5rem, 14vw, 7.5rem)", filter: "saturate(0.9)" }}
                />
              </span>
            )}
            <div>
              <h1 className={`${H1} capitalize`}>{profile.name.toLowerCase()}</h1>
              <p className={`mt-1 text-[16px] ${MUTED}`}>
                <Dotted items={profile.role.split(" · ")} />
              </p>
              <PageLinks placement="under-role" />
            </div>
          </div>

          <p className={`${BODY} mt-10`}>{about.bio}</p>

          {about.focus && about.focus.length > 0 && (
            <Section title="What I work on">
              {/* A two-by-two of areas, each under a hairline with a short orange stroke at its start. */}
              <div className="grid sm:grid-cols-2 sm:gap-x-10">
                {about.focus.map((f) => (
                  <div key={f.label} className="relative border-t border-ink/10 pb-8 pt-5">
                    <span aria-hidden className="absolute left-0" style={{ top: -1, width: 24, height: 1, background: "var(--accent)" }} />
                    <p className="text-[17px] font-medium leading-[1.3]">{f.label}</p>
                    <p className={`mt-1.5 text-[15px] leading-[1.6] ${MUTED}`}>{f.detail}</p>
                  </div>
                ))}
              </div>
            </Section>
          )}

          <div className="mt-12 grid gap-x-10 gap-y-6 sm:grid-cols-2">
            <div>
              <p className="text-[15px] font-medium">Contact</p>
              <p className="flex flex-wrap items-center gap-x-3">
                <a href={`mailto:${profile.email}`} className={`text-[15px] ${LINK}`}>{profile.email}</a>
                <CopyButton text={profile.email} label="email" />
              </p>
              <p className={`text-[15px] ${MUTED}`}>{profile.location}</p>
            </div>
            <div>
              <p className="text-[15px] font-medium">Languages</p>
              <p className={`text-[15px] ${MUTED}`}>
                <Dotted items={about.languages} />
              </p>
            </div>
          </div>

          <div className="mt-16">
            <SkillDrawers onOpen={onOpen} />
          </div>

          <p className="mt-16 text-[12px] leading-relaxed text-ink/65">
            This site uses cookieless, privacy-first analytics — no cookies, no cross-day tracking, no personal data stored.
          </p>
          <PageLinks placement="end" />
        </main>
      </PageScroll>
    </PageLayer>
  );
}
