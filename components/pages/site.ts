// Shared bits of the site's pages (the calm single-column pages, after
// daoho.dev, that everything opened from the arc lands on): which sections
// the arc and the page nav list, the column and type styles every page uses,
// and small helpers that show content.json in shorter forms.
import type { ProjectEntry } from "@/lib/content";

/** The sections the arc and the page nav list. Skills live inside About. */
export const SITE_SECTIONS = ["about", "education", "experience", "projects"] as const;

/** The reading column every page sits in. */
export const FRAME = "mx-auto w-full max-w-[56rem] px-6";
/** The top and bottom room every page leaves: clear of the page nav, and of the links in the corner. */
export const PAGE_PAD = "pb-40 pt-28 lg:pt-40";
export const MUTED = "text-ink/65";
export const BODY = "max-w-[58ch] text-[16px] leading-[1.7] [text-wrap:pretty]";
export const H1 = "font-display italic text-[28px] font-medium leading-[1.2] tracking-[-0.015em]";
/** A section title within a page (About's "What I work on", "Skills"): a step below the page title. */
export const H2 = "text-[19px] font-medium leading-[1.3] tracking-[-0.015em]";
export const LABEL = "font-geist-mono text-[12px] lowercase text-ink/65";
export const LINK = "underline decoration-ink/30 underline-offset-4 transition-colors hover:text-accent hover:decoration-accent";

const MONTHS: Record<string, string> = {
  january: "Jan", february: "Feb", march: "Mar", april: "Apr", may: "May", june: "Jun",
  july: "Jul", august: "Aug", september: "Sep", october: "Oct", november: "Nov", december: "Dec",
};

/** "November 2025 - July 2026" → "Nov 2025 – Jul 2026". */
export function shortPeriod(period: string) {
  return period
    .replace(/\b([A-Za-z]+)\b/g, (w) => MONTHS[w.toLowerCase()] ?? w)
    .replace(/\s+-\s+/g, " – ");
}

/** "October 2020 - March 2025" → "2020 – 2025"; "April 2025 - Present" → "2025 – Present"; within one year → "2024". */
export function yearPeriod(period: string) {
  const [from, to] = period.split(/\s+-\s+/).map((end) => end.match(/\d{4}/)?.[0] ?? end.trim());
  return !to || to === from ? from : `${from} – ${to}`;
}

/** The first sentence of a paragraph. */
export function firstSentence(text: string) {
  const m = text.match(/^.*?[.!?](?=\s+[A-Z(]|$)/);
  return (m ? m[0] : text).trim();
}

/** "Identity Resolution via Unsupervised …" → "Identity Resolution"; "… Pipeline (GCP)" → "… Pipeline". */
export function shortTitle(label: string) {
  return label.split(/\s+via\s+|\s+\(/)[0];
}

/** A project's one-line pitch: its description, else the opening sentence of its first highlight. */
export function tagline(p: ProjectEntry) {
  if (p.description) return firstSentence(p.description);
  if (p.highlights?.[0]) return firstSentence(p.highlights[0]);
  if (p.entries?.length) return `${p.entries.length} challenges: ${p.entries.map((e) => e.name.split(" - ")[0]).join(", ")}.`;
  return "";
}

/** "https://github.com/ritvikmaini/x/" → "github.com/ritvikmaini/x". */
export const bareUrl = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
