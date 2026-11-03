"use client";
// Chrome over the arc site, modelled on daoho.dev's top layout:
//  • a small lowercase page nav across the top — home plus the site's sections —
//    shown whenever you're off the home view (drilled into a branch, or on any
//    page), so every page links to every other and back home;
//  • the pond's counter in the top-left corner, on the views that show the pond.
// It sits above the page overlays; on a page, a fade from the page colour
// keeps scrolled content from running under the nav.
import { AnimatePresence, motion } from "framer-motion";
import type { ArcChromeProps } from "@/components/ArcSite";
import PondCounter from "@/components/PondCounter";
import { SITE_SECTIONS } from "@/components/pages/site";
import { sectionLabel } from "@/lib/content";

const PAGES = [{ id: "home", label: "home" }, ...SITE_SECTIONS.map((id) => ({ id, label: sectionLabel(id) }))];

export default function SiteChrome({ page, isAnyOpen, stats, onGo }: ArcChromeProps) {
  return (
    <>
      {!isAnyOpen && (
        <PondCounter
          stats={stats}
          className="fixed z-40 hidden font-geist-mono md:block"
          style={{ top: "2rem", left: "clamp(1.5rem, 4vw, 3rem)" }}
        />
      )}

      <AnimatePresence>
        {page !== "home" && (
          <motion.nav
            key="page-nav"
            aria-label="Pages"
            data-pond-avoid
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-x-0 top-0 z-[110] flex flex-wrap items-center justify-center gap-x-[0.8rem] gap-y-1 px-4 pt-[max(1.1rem,calc(env(safe-area-inset-top)+0.6rem))] font-geist-mono text-[12px] lowercase md:gap-x-8 md:pt-8 md:text-[13px]"
          >
            {isAnyOpen && (
              <span
                aria-hidden
                className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[4.5rem] md:h-[6rem]"
                style={{ background: "linear-gradient(to bottom, var(--bg) 55%, transparent)" }}
              />
            )}
            {PAGES.map(({ id, label }) => {
              const active = id === page;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onGo(id)}
                  aria-current={active ? "page" : undefined}
                  className={`tap-area text-ink transition-opacity duration-150 hover:opacity-100 focus-visible:opacity-100 ${
                    active ? "opacity-100" : "opacity-50"
                  }`}
                  style={{ paddingBottom: "2px" }}
                >
                  {label}
                  {/* The underline is a line inside the button's own box, not text-decoration: an
                      offset underline paints below the box, and some browsers don't repaint there
                      when it's removed, leaving it on the tab you just left. */}
                  {active && (
                    <span
                      aria-hidden
                      className="pointer-events-none absolute inset-x-0 bottom-0"
                      style={{ height: "1px", background: "var(--accent)" }}
                    />
                  )}
                </button>
              );
            })}
          </motion.nav>
        )}
      </AnimatePresence>

      {/* On a page the socials stay on top in the bottom-right; this fade keeps scrolled content from running under them. */}
      {isAnyOpen && (
        <div
          aria-hidden
          className="pointer-events-none fixed inset-x-0 bottom-0 z-[105] hidden h-[7rem] md:block"
          style={{ background: "linear-gradient(to top, var(--bg) 40%, transparent)" }}
        />
      )}
    </>
  );
}
