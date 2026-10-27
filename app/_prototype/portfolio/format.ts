// PROTOTYPE — small text helpers for the daoho.dev-style variant, which shows
// content.json in shorter forms (card dates, one-line taglines).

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

/** The first sentence of a paragraph. */
export function firstSentence(text: string) {
  const m = text.match(/^.*?[.!?](?=\s+[A-Z(]|$)/);
  return (m ? m[0] : text).trim();
}

/**
 * A one-line summary of an experience entry for its hover card: the first
 * highlight's opening sentence, unless that's only scene-setting ("When I
 * joined…"), in which case the next one, which says what was built.
 */
export function summaryOf(highlights: string[]) {
  if (highlights.length === 0) return "";
  const lead = firstSentence(highlights[0]);
  return /^when i joined/i.test(lead) && highlights[1] ? firstSentence(highlights[1]) : lead;
}

export const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

/** "RITVIK MAINI" → "Ritvik". */
export function firstName(name: string) {
  const w = name.split(" ")[0] ?? name;
  return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
}
