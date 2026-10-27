// Single source of truth for everything shown on the site lives in
// `content.json` at the repo root. Edit that file — not this one.
//
// This module just imports the JSON, gives it types, and derives the
// stable arc `slug`s from list position so you never hand-manage them.

import data from "@/content.json";

export interface Profile {
  name: string;
  role: string;
  location: string;
  email: string;
  links: { linkedin: string; github: string; resume: string };
}

/** The track behind the music switch beside the theme toggle. */
export interface Music {
  title: string;
  artist: string;
  /**
   * Path under /public, e.g. "/music/wool-gloves.mp3". While empty, the
   * switch still works but only shows the credit; nothing plays.
   */
  file?: string;
}

export interface Section {
  /** Structural key — drives routing/behaviour. Do NOT rename. */
  id: string;
  /** Display text — rename freely; updates the nav link and panel heading. */
  label: string;
}

export interface EducationEntry {
  degree: string;
  school: string;
  period: string;
  focus: string;
  /** Optional thesis: its title, and an award it won or was nominated for. */
  thesis?: { title: string; award?: string };
}

export interface SkillCategory {
  label: string;
  items: string[];
}

/** One focus area shown in the About "what I work on" band. */
export interface AboutFocus {
  label: string;
  detail: string;
}

export interface About {
  bio: string;
  /** One-line availability/status shown with a pulse dot in the hero. */
  status?: string;
  /** Optional portrait shown in the About header (path under /public). */
  portrait?: string;
  /** Target domains, rendered as numbered cards. */
  focus?: AboutFocus[];
  languages: string[];
}

export interface ExperienceEntry {
  slug: string;
  label: string;
  company: string;
  period: string;
  location: string;
  highlights: string[];
  /** Optional external link shown under the highlights. */
  link?: string;
  /** Display text for `link` (defaults to "Visit →"). */
  linkLabel?: string;
}

export interface ProjectLink {
  label: string;
  href: string;
}

/** A sub-item within a project (e.g. one Kaggle challenge). */
export interface ProjectChallenge {
  name: string;
  /** Shown in the small "period" font — use it for accuracy/score. */
  accuracy?: string;
  description?: string;
  /** Free-text tech/techniques line (a string, not the project-level array). */
  stack?: string;
  links?: ProjectLink[];
}

/** An attachable PDF (preview-thumbnailed, opens in a new tab). */
export interface PdfDoc {
  /** Path under /public, e.g. "/thesis.pdf". */
  file: string;
  /** Caption shown under the thumbnail. */
  label: string;
  /**
   * Optional image to use as the thumbnail instead of auto-rendering the
   * PDF's first page (path under /public, e.g. "/thesis-cover.png").
   */
  thumbnail?: string;
}

export interface ProjectEntry {
  slug: string;
  label: string;
  // All optional: a project is either a single write-up (description/stack/
  // link) or a list of sub-entries (`entries`), or any mix of the two.
  description?: string;
  /** At most two sentences that sell the project, shown under its title on the projects list. */
  caption?: string;
  /** Arrow-bulleted points, rendered like an experience entry's highlights. */
  highlights?: string[];
  period?: string;
  stack?: string[];
  link?: string;
  /** Attached PDFs (1–2), shown as preview cards. PDFs only on projects. */
  pdfs?: PdfDoc[];
  entries?: ProjectChallenge[];
}

export const profile   = data.profile   as Profile;
export const music     = (data as { music?: Music }).music;
export const sections  = data.sections  as Section[];
export const about     = data.about     as About;
export const education = data.education  as EducationEntry[];
export const skills    = data.skills     as SkillCategory[];

// Attach a stable slug derived from position: exp-0, exp-1, …
export const experience: ExperienceEntry[] = data.experience.map((e, i) => ({
  slug: `exp-${i}`,
  ...e,
}));

export const projects: ProjectEntry[] = (
  data.projects as unknown as Omit<ProjectEntry, "slug">[]
).map((p, i) => ({ slug: `proj-${i}`, ...p }));

/** An education entry's notes as one line, for the views that show them inline: its focus, then its thesis. */
export function educationNote(e: EducationEntry): string {
  const thesis = e.thesis && `Thesis: ${e.thesis.title}${e.thesis.award ? ` (${e.thesis.award})` : ""}`;
  return [e.focus, thesis].filter(Boolean).join(" ");
}

/** Resolve a section's editable display label from its structural id. */
export function sectionLabel(id: string): string {
  return sections.find((s) => s.id === id)?.label ?? id;
}
