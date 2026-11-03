"use client";
// The pages you land on from the arc, as one layer over it: education, the
// experience list (an entry opens it scrolled to that role, expanded), the
// projects list and each project. Calm single columns on the page colour,
// after daoho.dev; the page nav across the top (SiteChrome) moves between
// them, and Escape returns to the arc.
import { AnimatePresence, motion } from "framer-motion";
import type { SectionPanelProps } from "@/components/SectionPanel";
import EducationPage from "./EducationPage";
import ExperiencePage from "./ExperiencePage";
import ProjectPage from "./ProjectPage";
import ProjectsPage from "./ProjectsPage";

/** Every page fade's ease: quick to start, long to settle. */
const CALM = [0.16, 1, 0.3, 1] as const;

/** The opaque layer a page scrolls in, fading in and out as it opens and closes. */
export function PageLayer({ open, children }: { open: boolean; children: React.ReactNode }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5, ease: CALM }}
          className="fixed inset-0 z-[100] bg-bg text-ink"
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** One page's scroll area, cross-faded when the page changes. */
export function PageScroll({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={id}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.4, ease: CALM }}
        className="absolute inset-0 overflow-y-auto overscroll-contain"
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

/** The page for a section id or an entry's slug, or null when none is open. */
function pageFor(section: string | null, open: (id: string) => void) {
  if (section === null) return null;
  if (section === "education") return <EducationPage />;
  if (section === "experience") return <ExperiencePage focus={null} />;
  if (section.startsWith("exp-")) return <ExperiencePage focus={section} />;
  if (section === "projects") return <ProjectsPage onOpen={open} />;
  if (section.startsWith("proj-")) return <ProjectPage slug={section} onOpen={open} />;
  return null;
}

export default function SitePages({ section, onOpen }: SectionPanelProps) {
  const page = pageFor(section, (id) => onOpen?.(id));
  return (
    <PageLayer open={page !== null}>
      <PageScroll id={section?.startsWith("exp-") ? "experience" : section ?? ""}>{page}</PageScroll>
    </PageLayer>
  );
}
