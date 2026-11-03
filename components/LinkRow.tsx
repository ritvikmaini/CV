"use client";
// The email / LinkedIn / GitHub / résumé links and the theme and music
// switches: bottom-left on desktop (SocialLinks), the bar on small screens
// (MobileLayout). daoho.dev's way: lowercase Geist Mono, a slash between, each
// link underlined thinly, the underline turning orange on hover.
import { profile } from "@/lib/content";
import MusicToggle from "./MusicToggle";
import ThemeToggle from "./ThemeToggle";

const LINKS = [
  { label: "email", href: `mailto:${profile.email}`, external: false },
  { label: "linkedin", href: profile.links.linkedin, external: true },
  { label: "github", href: profile.links.github, external: true },
  { label: "resume", href: profile.links.resume, external: true },
];

const ext = (external: boolean) => (external ? { target: "_blank", rel: "noopener noreferrer" } : {});

/** The links and the switches. `compact` is the small-screen bar; `switches={false}` leaves the switches out. */
export default function LinkRow({ compact = false, switches = true }: { compact?: boolean; switches?: boolean }) {
  const size = compact ? 13 : 14;
  return (
    <span className={`flex flex-wrap items-center font-geist-mono lowercase ${compact ? "text-[12px]" : "text-[13px]"}`}>
      {LINKS.map((l, i) => (
        <span key={l.label}>
          {i > 0 && <span className="mx-2 text-ink/40">/</span>}
          <a
            href={l.href}
            {...ext(l.external)}
            className="tap-area text-ink/65 underline decoration-ink/35 decoration-1 underline-offset-[5px] transition-colors hover:text-ink hover:decoration-accent"
            // Room for the underline inside the link's own box, so a browser repainting the link
            // on hover repaints its underline too (an offset underline otherwise sits just below).
            style={{ paddingBottom: "2px" }}
          >
            {l.label}
          </a>
        </span>
      ))}
      {switches && (
        <span className="ml-5 inline-flex items-center" style={{ gap: compact ? "0.75rem" : "0.9rem" }}>
          <ThemeToggle className="text-ink/50 transition-colors hover:text-accent" size={size} />
          <MusicToggle className="text-ink/50 transition-colors hover:text-accent" labelClassName="text-ink/50" size={size} compact={compact} />
        </span>
      )}
    </span>
  );
}
