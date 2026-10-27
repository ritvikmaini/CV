// Which projects each skill was used in, read from the projects' stacks in
// content.json (a project made of entries, like the Kaggle one, counts its
// entries' stacks), most recent first as the projects are listed. A skill used
// in up to three projects cites them all; in more, it's everywhere and cites
// none. Names are matched loosely, so a stack can say "GCP BigQuery",
// "RandomForest" or "stacking ensemble" for the skills "BigQuery", "Random
// Forest" and "Stacking Ensembles".
import { projects, type ProjectEntry } from "@/lib/content";

/** More projects than this and a skill is too common to cite. */
const MAX_CITED = 3;
/** Vendor words a stack may put before a name ("GCP BigQuery", "Google Cloud Functions"). */
const VENDOR = new Set(["gcp", "google"]);

/** A name's words, lowercase, plurals folded ("Ensembles" → "ensemble"), vendor words dropped. */
function words(name: string) {
  return name
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w && !VENDOR.has(w))
    .map((w) => (w.length > 3 ? w.replace(/s$/, "") : w));
}

/** The same tool, written either run together ("LinearRegression") or in another word order. */
function same(a: string, b: string) {
  const x = words(a);
  const y = words(b);
  return x.join("") === y.join("") || [...new Set(x)].sort().join(" ") === [...new Set(y)].sort().join(" ");
}

function stackOf(p: ProjectEntry) {
  return [...(p.stack ?? []), ...(p.entries ?? []).flatMap((e) => (e.stack ?? "").split(","))]
    .map((s) => s.trim())
    .filter(Boolean);
}

export type Citation = { number: string; project: ProjectEntry };

/** The projects that used `skill`, most recent first, numbered as on the projects page; none if it's too common. */
export function citationsFor(skill: string): Citation[] {
  const used = projects.map((p, i) => [p, i] as const).filter(([p]) => stackOf(p).some((s) => same(s, skill)));
  if (used.length > MAX_CITED) return [];
  return used.map(([project, i]) => ({ number: String(i + 1).padStart(2, "0"), project }));
}
