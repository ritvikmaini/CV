"use client";
// PROTOTYPE — variant C: our content.json in a daoho.dev-style layout (layout
// and feel studied from that site; code written fresh, as its repo has no
// license), kept as close to the original as it can be: it's the reference A
// is compared against. No arc: a centred top nav (pond · experience · projects · about),
// the shark pond as the home page with a short intro whose company names open
// hover cards, a sideways strip of projects, and calm single-column pages.
//
// Pages are URL state (?page=…&project=…&entry=…, pushState) so the browser's
// back button and reloads work, and every view can be linked.
import { AnimatePresence, motion } from "framer-motion";
import { useSearchParams } from "next/navigation";
import { useCallback, useState } from "react";
import SharkPond, { type PondStats } from "@/components/pond/SharkPond";
import ThemeToggle from "@/components/ThemeToggle";
import { useTheme } from "@/components/theme";
import { about, education, experience, profile, projects } from "@/lib/content";
import AboutPage from "./AboutPage";
import Cited, { type Source } from "./Cited";
import ExperiencePage from "./ExperiencePage";
import { firstName, shortPeriod, summaryOf } from "./format";
import ProjectsPage, { ProjectPage, shortTitle } from "./ProjectsPage";

export type Page = "pond" | "experience" | "projects" | "about";
const PAGES: Page[] = ["pond", "experience", "projects", "about"];
export type Go = (page: Page, extra?: { project?: string; entry?: string }) => void;

const SOCIALS = [
  { label: "email", href: `mailto:${profile.email}` },
  { label: "linkedin", href: profile.links.linkedin },
  { label: "github", href: profile.links.github },
  { label: "resume", href: profile.links.resume },
];

const UNDERLINE = "underline decoration-ink/35 decoration-1 underline-offset-[5px] transition-colors hover:decoration-accent hover:text-ink";

export default function PortfolioSite() {
  const params = useSearchParams();
  const page = (PAGES as string[]).includes(params.get("page") ?? "") ? (params.get("page") as Page) : "pond";
  const project = params.get("project");
  const entry = params.get("entry");

  const go: Go = useCallback((next, extra) => {
    const p = new URLSearchParams(window.location.search);
    p.set("page", next);
    p.delete("project");
    p.delete("entry");
    if (extra?.project) p.set("project", extra.project);
    if (extra?.entry) p.set("entry", extra.entry);
    window.history.pushState(null, "", `?${p.toString()}`);
  }, []);

  return (
    <div className="fixed inset-0 bg-bg text-ink">
      <TopNav page={page} go={go} />
      <MobileNav page={page} go={go} />
      <AnimatePresence mode="wait">
        <motion.div
          key={`${page}-${project ?? ""}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="absolute inset-0"
        >
          {page === "pond" && <Home go={go} />}
          {page === "experience" && <ExperiencePage focus={entry} />}
          {page === "projects" && !project && <ProjectsPage go={go} />}
          {page === "projects" && project && <ProjectPage slug={project} go={go} />}
          {page === "about" && <AboutPage />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

// ── navigation ────────────────────────────────────────────────────

function TopNav({ page, go }: { page: Page; go: Go }) {
  return (
    <nav
      data-pond-avoid
      aria-label="Main"
      className="fixed inset-x-0 top-0 z-30 hidden items-center justify-center gap-8 pt-8 font-geist-mono text-[13px] lowercase lg:flex"
    >
      {PAGES.map((p) => (
        <button
          key={p}
          onClick={() => go(p)}
          aria-current={page === p ? "page" : undefined}
          className={`transition-opacity duration-150 hover:opacity-100 ${page === p ? "opacity-100" : "opacity-50"}`}
        >
          {p}
        </button>
      ))}
      {/* Dead space around the toggle, so a near miss doesn't splash the pond behind it. */}
      <span data-pond-ignore className="-m-4 flex p-4">
        <ThemeToggle className="opacity-50 hover:opacity-100 hover:text-accent" size={15} />
      </span>
    </nav>
  );
}

function MobileNav({ page, go }: { page: Page; go: Go }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="lg:hidden">
      <div className="fixed inset-x-[3vw] top-[3vw] z-50">
        <button
          onClick={() => setOpen((v) => !v)}
          className="flex w-full items-center justify-between rounded-full px-[5vw] py-[3.5vw] backdrop-blur-md"
          style={{ background: "color-mix(in srgb, var(--ink) 7%, transparent)" }}
          aria-expanded={open}
        >
          <span className="font-geist text-[17px]">{firstName(profile.name)} {profile.name.split(" ").slice(1).map((w) => w.charAt(0) + w.slice(1).toLowerCase()).join(" ")}</span>
          <span className="font-geist-mono text-[12px] lowercase opacity-60">{open ? "close" : page}</span>
        </button>
      </div>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-40 flex flex-col bg-bg"
          >
            <div className="flex flex-1 flex-col items-center justify-center gap-[1vh]">
              {PAGES.map((p, i) => (
                <motion.button
                  key={p}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.06 + 0.06, duration: 0.25 }}
                  onClick={() => {
                    setOpen(false);
                    go(p);
                  }}
                  className={`font-geist text-[12vw] font-medium capitalize leading-[1.25] ${page === p ? "text-accent" : ""}`}
                >
                  {p}
                </motion.button>
              ))}
            </div>
            <div className="flex items-center justify-center gap-[6vw] pb-[10vh] font-geist-mono text-[3.6vw] lowercase opacity-60">
              {SOCIALS.map((s) => <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer">{s.label}</a>)}
              <ThemeToggle size="4.5vw" />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── home: the pond ────────────────────────────────────────────────

/**
 * A company as it reads mid-sentence: no legal suffix, and the short name an
 * education entry gives the same institution — "Darmstadt University of
 * Applied Sciences (h_da)" makes that employer "h_da".
 */
function shortCompany(c: string) {
  const abbr = education.map((e) => e.school.match(/^(.*?)\s*\(([^)]+)\)$/)).find((m) => m && m[1] === c);
  return abbr ? abbr[2] : c.replace(/\s+GmbH$/, "");
}

function Home({ go }: { go: Go }) {
  const { theme } = useTheme();
  const [stats, setStats] = useState<PondStats>({ sharks: 0, food: 0 });

  // Hover cards, built from the experience/education entries they point at.
  const fromExperience = (i: number): Source => {
    const e = experience[i];
    return {
      name: shortCompany(e.company),
      role: e.label,
      dates: shortPeriod(e.period),
      summary: summaryOf(e.highlights),
      onOpen: () => go("experience", { entry: e.slug }),
    };
  };
  const school = education[0];
  const schoolSource: Source = {
    name: school.school,
    role: school.degree,
    dates: shortPeriod(school.period),
    summary: about.status ?? "",
    onOpen: () => go("about"),
  };
  const projectSource = (i: number): Source => {
    const p = projects[i];
    return {
      name: shortTitle(p.label),
      role: p.stack?.slice(0, 4).join(" · ") ?? "",
      dates: p.period ?? "",
      summary: p.description ?? summaryOf(p.highlights ?? []),
      onOpen: () => go("projects", { project: p.slug }),
    };
  };

  // "AI Engineer studying AI & ML at TU Darmstadt" → role + school mention.
  const [rolePart, schoolPart] = profile.role.split(/\s+at\s+/);
  const earlier = experience.slice(3).map((_, i) => fromExperience(i + 3));

  return (
    <>
      <SharkPond theme={theme} onStats={setStats} className="absolute inset-0 h-full w-full" />

      {/* daoho.dev's counter: the number in the water, then the food floating, which flashes as it changes. */}
      {stats.sharks > 0 && (
        <div data-pond-avoid aria-hidden className="absolute right-6 top-8 z-20 hidden font-geist-mono text-[11px] leading-relaxed tabular-nums lg:right-[20vw] lg:block">
          <div className="opacity-[0.32]">{stats.sharks}</div>
          <motion.div key={stats.food} initial={{ opacity: 1 }} animate={{ opacity: 0.32 }} transition={{ duration: 0.6, ease: "easeOut" }}>
            {stats.food}
          </motion.div>
        </div>
      )}

      <main className="pointer-events-none relative z-20 flex h-full flex-col justify-end gap-8 px-6 pb-12 pt-28 lg:gap-10 lg:px-[20vw] lg:pb-32 lg:pt-32">
        {about.status && (
          <motion.p
            data-pond-avoid
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.6 }}
            transition={{ duration: 0.4 }}
            className="pointer-events-auto self-start font-geist-mono text-[13px] lowercase leading-relaxed tracking-[0.02em] lg:text-[14px]"
          >
            {about.status}
            <span aria-hidden className="caret-blink ml-1 inline-block h-[1em] w-[0.55em] translate-y-[0.15em] bg-accent" />
          </motion.p>
        )}
        <motion.div
          data-pond-avoid
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3, delay: 0.2 }}
          className="cited-prose pointer-events-auto flex max-w-[54rem] flex-col gap-3 self-start font-geist-mono text-[14px] leading-[1.6] lg:block lg:text-[15px] lg:leading-[max(22px,3vh)]"
        >
          <h1>Hi, I&apos;m {firstName(profile.name)}.</h1>
          <p>
            {rolePart}
            {schoolPart && <> @ <Cited source={schoolSource}>{schoolPart}</Cited></>}.
          </p>
          <p>
            Most recently {experience[0].label} @ <Cited source={fromExperience(0)}>{shortCompany(experience[0].company)}</Cited>.
          </p>
          <p>
            Before that, <Cited source={fromExperience(1)}>{shortCompany(experience[1].company)}</Cited>,{" "}
            <Cited source={fromExperience(2)}>{shortCompany(experience[2].company)}</Cited>
            {earlier.length > 0 ? (
              <>, and a few <span className="whitespace-nowrap"><Cited group={earlier}>earlier roles</Cited>.</span></>
            ) : "."}
          </p>
          <p>
            Selected work: <Cited source={projectSource(0)}>{shortTitle(projects[0].label)}</Cited>,{" "}
            <Cited source={projectSource(1)}>{shortTitle(projects[1].label)}</Cited>, and{" "}
            <button onClick={() => go("projects")} className={UNDERLINE}>more</button>.
          </p>
          <p className="mt-[1.5vh] text-ink/60">
            {SOCIALS.map(({ label, href }, i) => (
              <span key={label}>
                {i > 0 && <span className="opacity-40"> / </span>}
                <a href={href} target="_blank" rel="noopener noreferrer" className={UNDERLINE}>{label}</a>
              </span>
            ))}
          </p>
        </motion.div>
      </main>
    </>
  );
}

