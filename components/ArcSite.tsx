"use client";
// The arc site: the two-level arc, its scroll/keyboard/touch engine, and the
// overlays, over the ASCII shark pond. All state lives here (see CLAUDE.md,
// "State + the two-level arc"). What it *looks* like is a swappable skin: the
// classic skin is the components in this folder; a skin only replaces
// presentation and receives the same props, so the layout and every
// interaction stay identical across skins.
import { useState, useEffect, useMemo, useRef, type ComponentType } from "react";
import ArcNav, { type ArcNavProps } from "@/components/ArcNav";
import HeroName, { type HeroNameProps } from "@/components/HeroName";
import SocialLinks from "@/components/SocialLinks";
import MobileLayout, { type MobileLayoutProps } from "@/components/MobileLayout";
import { type AboutModalProps } from "@/components/AboutModal";
import { type SectionPanelProps } from "@/components/SectionPanel";
import SiteChrome from "@/components/SiteChrome";
import SitePages from "@/components/pages/SitePages";
import AboutPage from "@/components/pages/AboutPage";
import { SITE_SECTIONS } from "@/components/pages/site";
import SharkPond, { type PondHandle, type PondStats } from "@/components/pond/SharkPond";
import { useTheme } from "@/components/theme";
import { sections, experience, projects } from "@/lib/content";

// Two-level arc:
//  • "sections" (top / home)  → the five sections themselves
//  • "experience" / "projects" → that branch's entries (drilled in)
export type ArcView = "sections" | "experience" | "projects";

/** Extra chrome a skin draws over the page: a page nav, the pond's counter, a terminal status bar. */
export interface ArcChromeProps {
  arcView: ArcView;
  activeIndex: number;
  items: { label: string; subtitle?: string; slug?: string }[];
  isAnyOpen: boolean;
  /** Where you are: "home", or a section id (an entry's page counts as its branch). */
  page: string;
  /** The pond's live count of sharks and floating food. */
  stats: PondStats;
  /** Go straight to "home" or any section, from anywhere. */
  onGo: (id: string) => void;
}

export interface ArcSkin {
  Arc: ComponentType<ArcNavProps>;
  Hero: ComponentType<HeroNameProps>;
  Social: ComponentType;
  Mobile: ComponentType<MobileLayoutProps>;
  About: ComponentType<AboutModalProps>;
  Panel: ComponentType<SectionPanelProps>;
  Chrome?: ComponentType<ArcChromeProps>;
  /** Which section ids the top level of the arc lists (default: every section). */
  sections?: readonly string[];
  /**
   * Experience and projects open a page of their own that lists every entry
   * (the experience list, the projects scroll), from the arc and the page nav
   * alike, instead of drilling the arc into a second level of entries.
   */
  listPages?: boolean;
}

// The direction being developed: the arc home, with daoho.dev-style pages
// (calm single columns) for everything you open from it. The arc is one level:
// the four sections (skills live inside About); each opens its page.
export const CLASSIC_SKIN: ArcSkin = {
  Arc: ArcNav,
  Hero: HeroName,
  Social: SocialLinks,
  Mobile: MobileLayout,
  About: AboutPage,
  Panel: SitePages,
  Chrome: SiteChrome,
  sections: SITE_SECTIONS,
  listPages: true,
};

// Top level: the sections become arc items. slug = the section id,
// which is how a click is routed (leaf → page, branch → drill in).
const ALL_SECTIONS_ARC = sections.map((s) => ({
  label: s.label,
  slug: s.id,
}));

// Branch levels, derived from the content source.
// Experience shows the company as a subtitle; projects show the title alone.
const EXPERIENCE_ARC = experience.map((e) => ({
  label: e.label,
  subtitle: e.company,
  slug: e.slug,
}));

const PROJECTS_ARC = projects.map((p) => ({
  label: p.label,
  slug: p.slug,
}));

// Sections that drill into a sub-list rather than opening a page directly.
const BRANCHES = new Set(["experience", "projects"]);

export default function ArcSite({ skin = CLASSIC_SKIN }: { skin?: ArcSkin }) {
  const { Arc, Hero, Social, Mobile, About, Panel, Chrome, listPages = false } = skin;
  const SECTIONS_ARC = useMemo(
    () => (skin.sections ? ALL_SECTIONS_ARC.filter((s) => skin.sections?.includes(s.slug)) : ALL_SECTIONS_ARC),
    [skin.sections],
  );
  const { theme } = useTheme();
  // The pond reacts to every arc step: the water surges against the scroll.
  const pondRef = useRef<PondHandle>(null);
  const [arcView,      setArcView]      = useState<ArcView>("sections");
  const [activeIndex,  setActiveIndex]  = useState(0);
  const [openSection,  setOpenSection]  = useState<string | null>(null);
  const [aboutOpen,    setAboutOpen]    = useState(false);
  const [stats,        setStats]        = useState<PondStats>({ sharks: 0, food: 0 });

  const currentItems =
    arcView === "experience" ? EXPERIENCE_ARC
    : arcView === "projects" ? PROJECTS_ARC
    : SECTIONS_ARC;
  const isAnyOpen = openSection !== null || aboutOpen;
  const page = aboutOpen ? "about"
    : openSection?.startsWith("exp-") ? "experience"
    : openSection?.startsWith("proj-") ? "projects"
    : openSection ?? (arcView !== "sections" ? arcView : "home");

  // Remembered so that clicking the name (→ home) re-highlights the section
  // you drilled in from, rather than snapping back to the first item.
  const drilledFromIndex = useRef(0);

  // Open one of the section ids: about → modal, education/skills → panel,
  // experience/projects → their list page, or (without list pages) drill the
  // arc into that branch.
  const openSectionId = (id: string, fromIndex?: number) => {
    if (typeof fromIndex === "number") drilledFromIndex.current = fromIndex;
    if (id === "about") { setAboutOpen(true); return; }
    if (BRANCHES.has(id) && !listPages) {
      setArcView(id as ArcView);
      setActiveIndex(0);
      setOpenSection(null);
      return;
    }
    setOpenSection(id); // education, skills, and experience/projects with list pages
  };

  // Arc item click. At the top level the slug is a section id; inside a
  // branch it's an entry slug whose detail page we open.
  const handleArcClick = (i: number) => {
    if (arcView === "sections") {
      setActiveIndex(i);
      openSectionId(currentItems[i].slug, i);
      return;
    }
    setActiveIndex(i);
    setOpenSection(currentItems[i].slug);
  };

  // Under-name nav (only visible when drilled in). Mirrors arc routing but
  // jumps from a section id, re-deriving the home-return highlight.
  const handleNavigate = (id: string) => {
    const idx = SECTIONS_ARC.findIndex((s) => s.slug === id);
    openSectionId(id, idx >= 0 ? idx : undefined);
  };

  // Clicking the name returns to the top level (home).
  const handleHome = () => {
    setArcView("sections");
    setActiveIndex(drilledFromIndex.current);
    setOpenSection(null);
    setAboutOpen(false);
  };

  // The page nav: go straight to home or any section from wherever you are.
  // With list pages, experience and projects open theirs. Without, a branch
  // you're already in just closes the entry page over it, so "experience"
  // from an entry returns to the list on that same entry.
  const goTo = (id: string) => {
    if (id === "home") { handleHome(); return; }
    const idx = SECTIONS_ARC.findIndex((s) => s.slug === id);
    if (idx >= 0) drilledFromIndex.current = idx;
    setAboutOpen(false);
    setOpenSection(null);
    if (BRANCHES.has(id) && !listPages && arcView === id) return;
    openSectionId(id);
  };

  // A page asking for another page (a project from the list, the next project, …).
  const openPage = (id: string) => {
    if (id === "about") { setOpenSection(null); setAboutOpen(true); return; }
    setAboutOpen(false);
    setOpenSection(id);
  };

  // Live ref so the keyboard listener always calls the latest router
  // (Enter activates the focused item) without re-binding on every render.
  const handleArcClickRef = useRef(handleArcClick);
  useEffect(() => { handleArcClickRef.current = handleArcClick; });

  // Cookieless analytics: emit a virtual pageview whenever the visible view
  // changes (about modal, a section panel, or drilling into a branch). The
  // beacon in /analytics.js listens for this and posts it to /px.
  useEffect(() => {
    const view = aboutOpen
      ? "about"
      : openSection
        ? openSection
        : arcView !== "sections"
          ? arcView
          : null;
    if (view && typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("analytics:view", { detail: { section: view } }));
    }
  }, [openSection, aboutOpen, arcView]);

  // Scroll-state refs persist across re-renders (never reset by setActiveIndex).
  // The touch refs are load-bearing for live dragging: the scroll effect
  // re-runs on every step (activeIndex change), so any per-gesture state kept
  // in a local/useState would reset mid-drag and the next move would jump.
  const wheelAccum  = useRef(0); // delta accumulated toward the next step (carries over)
  const lastStepAt  = useRef(0); // timestamp of the last committed step
  const lastWheelAt = useRef(0); // timestamp of the last wheel event (idle detection)
  const touchAccum  = useRef(0); // finger travel accumulated toward the next step
  const touchLastY  = useRef(0); // last touch Y, for per-move deltas (live dragging)

  // The arc is the primary interaction — tuned for a smooth, playful scroll:
  // a gentle nudge advances one item, a hard flick carries through several.
  // The leftover delta is NOT zeroed on a step (only the consumed amount is
  // subtracted), so total travel ≈ scroll distance ÷ STEP_DISTANCE.
  const STEP_DISTANCE = 90;  // px of wheel delta per step (↑ = heavier / fewer)
  const IDLE_RESET    = 130; // ms of silence → fresh gesture (drop leftover momentum)
  const STEP_INTERVAL = 55;  // ms min between commits — paces a fast burst into a glide
  const MAX_PER_EVENT = 2;   // most steps a single input event may fire (rest come next)
  const TOUCH_STEP    = 120; // px of finger travel per step — stepped LIVE during a drag,
                             // so a normal swipe ≈ one item and you see each step happen

  // Scroll / swipe / keyboard cycles the arc without opening panels
  useEffect(() => {
    const len = currentItems.length;
    const clamp = (i: number) => Math.max(0, Math.min(len - 1, i));

    // Advance `count` items in `dir` (±1) in a single render — the spring
    // then glides (and bounces) straight to the destination.
    const stepBy = (count: number, dir: number) => {
      if (count <= 0) return;
      setActiveIndex((prev) => clamp(prev + dir * count));
      lastStepAt.current = Date.now();
      // Scrolling down moves the arc up, so the water is pushed up with it.
      pondRef.current?.surge(-dir, Math.min(1.4, 0.7 + 0.3 * count));
    };

    const handleWheel = (e: WheelEvent) => {
      if (isAnyOpen) return;
      const now = Date.now();

      // Normalize delta units (Firefox can report lines/pages instead of pixels)
      let dy = e.deltaY;
      if (e.deltaMode === 1) dy *= 16;
      else if (e.deltaMode === 2) dy *= window.innerHeight;

      // A pause since the last event starts a fresh gesture; reversing
      // direction is intentional. Either way, drop the leftover momentum.
      if (now - lastWheelAt.current > IDLE_RESET) wheelAccum.current = 0;
      if (wheelAccum.current !== 0 && Math.sign(dy) !== Math.sign(wheelAccum.current))
        wheelAccum.current = 0;
      lastWheelAt.current = now;
      wheelAccum.current += dy;

      if (now - lastStepAt.current < STEP_INTERVAL) return; // pace bursts into a glide

      // Consume the accumulator in STEP_DISTANCE chunks (carry the remainder),
      // so a gentle nudge yields one step and a hard flick yields several.
      const dir = Math.sign(wheelAccum.current);
      let n = 0;
      while (Math.abs(wheelAccum.current) >= STEP_DISTANCE && n < MAX_PER_EVENT) {
        wheelAccum.current -= dir * STEP_DISTANCE;
        n++;
      }
      if (n > 0) stepBy(n, dir);
    };

    const handleKey = (e: KeyboardEvent) => {
      // Escape: close an open panel, or step back out of a branch to home.
      if (e.key === "Escape") {
        if (isAnyOpen) { setOpenSection(null); setAboutOpen(false); }
        else if (arcView !== "sections") handleHome();
        return;
      }
      if (isAnyOpen) return;
      if (e.key === "ArrowDown" || e.key === "ArrowRight") {
        setActiveIndex((prev) => Math.min(prev + 1, len - 1));
        pondRef.current?.surge(-1, 0.7);
      } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
        setActiveIndex((prev) => Math.max(prev - 1, 0));
        pondRef.current?.surge(1, 0.7);
      }
      else if (e.key === "Enter" || e.key === " ")
        handleArcClickRef.current(activeIndex);
    };

    // Mobile: step LIVE as the finger moves (not at lift), so the arc tracks
    // the drag. Each TOUCH_STEP of travel commits one step and carries the
    // remainder — a normal swipe advances one item, a long drag several, with
    // each step visible mid-drag so it never overshoots by surprise.
    const handleTouchStart = (e: TouchEvent) => {
      touchLastY.current = e.touches[0].clientY;
      touchAccum.current = 0;
    };
    const handleTouchMove = (e: TouchEvent) => {
      if (isAnyOpen) return;
      const y = e.touches[0].clientY;
      const dy = touchLastY.current - y; // finger up → positive → advance forward
      touchLastY.current = y;
      // Reversing direction is intentional → reset for an instant flip.
      if (touchAccum.current !== 0 && Math.sign(dy) !== Math.sign(touchAccum.current))
        touchAccum.current = 0;
      touchAccum.current += dy;

      const dir = Math.sign(touchAccum.current);
      let n = 0;
      while (Math.abs(touchAccum.current) >= TOUCH_STEP && n < MAX_PER_EVENT) {
        touchAccum.current -= dir * TOUCH_STEP;
        n++;
      }
      if (n > 0) stepBy(n, dir);
    };
    const handleTouchEnd = () => { touchAccum.current = 0; };

    window.addEventListener("wheel",      handleWheel,      { passive: true });
    window.addEventListener("keydown",    handleKey);
    window.addEventListener("touchstart", handleTouchStart, { passive: true });
    window.addEventListener("touchmove",  handleTouchMove,  { passive: true });
    window.addEventListener("touchend",   handleTouchEnd);
    return () => {
      window.removeEventListener("wheel",      handleWheel);
      window.removeEventListener("keydown",    handleKey);
      window.removeEventListener("touchstart", handleTouchStart);
      window.removeEventListener("touchmove",  handleTouchMove);
      window.removeEventListener("touchend",   handleTouchEnd);
    };
  }, [isAnyOpen, activeIndex, currentItems, arcView]);

  return (
    <div className="min-h-screen app-bg">
      {/* Paused under an overlay: it covers the page, so there's nothing to animate. */}
      <SharkPond ref={pondRef} theme={theme} paused={isAnyOpen} onStats={setStats} className="fixed inset-0 z-0 h-full w-full" />

      <Arc
        items={currentItems}
        activeIndex={activeIndex}
        onSelect={handleArcClick}
        arcKey={arcView}
        variant={arcView === "experience" ? "experience" : arcView === "projects" ? "project" : "section"}
      />

      <Hero
        onHome={handleHome}
        onAbout={() => setAboutOpen(true)}
        onNavigate={handleNavigate}
        arcView={arcView}
        showNav={arcView !== "sections"}
      />

      <Social />

      <Mobile
        items={currentItems}
        activeIndex={activeIndex}
        arcView={arcView}
        arcKey={arcView}
        showNav={arcView !== "sections"}
        onSelect={handleArcClick}
        onHome={handleHome}
        onAbout={() => setAboutOpen(true)}
        onNavigate={handleNavigate}
      />

      {Chrome && (
        <Chrome
          arcView={arcView}
          activeIndex={activeIndex}
          items={currentItems}
          isAnyOpen={isAnyOpen}
          page={page}
          stats={stats}
          onGo={goTo}
        />
      )}

      <About  isOpen={aboutOpen}    onClose={() => setAboutOpen(false)} onOpen={openPage} />
      <Panel  section={openSection} onClose={() => setOpenSection(null)} onOpen={openPage} />
    </div>
  );
}
