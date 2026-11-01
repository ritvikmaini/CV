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
import { useArcScroll } from "@/components/useArcScroll";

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

// The site: the arc home, with daoho.dev-style pages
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
  const [openSection,  setOpenSection]  = useState<string | null>(null);
  const [aboutOpen,    setAboutOpen]    = useState(false);
  const [stats,        setStats]        = useState<PondStats>({ sharks: 0, food: 0 });

  const currentItems =
    arcView === "experience" ? EXPERIENCE_ARC
    : arcView === "projects" ? PROJECTS_ARC
    : SECTIONS_ARC;
  const isAnyOpen = openSection !== null || aboutOpen;

  // The arc's scroll (wheel, trackpad, touch, keys): `pos` is where the arc
  // is, between items while it moves; `activeIndex` the item it rests on.
  // Every crossing onto another item shoves the water the other way.
  const arc = useArcScroll({
    count: currentItems.length,
    enabled: !isAnyOpen,
    onStep: (dir, speed) => pondRef.current?.surge(-dir, Math.min(1.4, 0.7 + 0.1 * speed)),
  });
  const activeIndex = arc.index;
  const setActiveIndex = arc.goTo;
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

  // Escape closes a page (or steps back out of a branch); Enter or Space opens the active item.
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (isAnyOpen) { setOpenSection(null); setAboutOpen(false); }
        else if (arcView !== "sections") handleHome();
        return;
      }
      if (isAnyOpen) return;
      // Space or Enter on a focused button is that button's own click.
      if ((e.key === "Enter" || e.key === " ") && !(e.target instanceof HTMLButtonElement || e.target instanceof HTMLAnchorElement)) {
        e.preventDefault();
        handleArcClickRef.current(activeIndex);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  });

  return (
    // On the home view every drag is the arc's (useArcScroll), so the browser
    // mustn't pan, zoom or pull-to-refresh under it; a page lets touch scroll it again.
    <div className="min-h-screen app-bg" style={{ touchAction: isAnyOpen ? undefined : "none" }}>
      {/* Paused under an overlay: it covers the page, so there's nothing to animate. */}
      <SharkPond ref={pondRef} theme={theme} paused={isAnyOpen} onStats={setStats} className="fixed inset-0 z-0 h-full w-full" />

      <Arc
        items={currentItems}
        pos={arc.pos}
        activeIndex={activeIndex}
        onTravel={arc.setTravel}
        onSelect={handleArcClick}
        onFocusItem={arc.goTo}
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
        pos={arc.pos}
        activeIndex={activeIndex}
        onTravel={arc.setTravel}
        onFocusItem={arc.goTo}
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
