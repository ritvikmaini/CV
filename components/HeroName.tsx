"use client";
import { motion } from "framer-motion";
import { profile } from "@/lib/content";

// The props every skin's hero receives. This one only needs onHome: moving
// between sections is the page nav's job (SiteChrome), across the top.
export interface HeroNameProps {
  onHome: () => void;
  onAbout: () => void;
  onNavigate: (section: string) => void;
  arcView: "sections" | "experience" | "projects";
  showNav: boolean;
}

// Role and location live on the About page; the bottom-left corner holds the links (SocialLinks).
const NAME = profile.name;

export default function HeroName({ onHome }: HeroNameProps) {
  return (
    <>
      {/* Big name — desktop only */}
      <section className="fixed inset-0 pointer-events-none z-10 hidden md:flex flex-col justify-end">
        <motion.div
          initial={{ opacity: 0, x: -50 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 1, delay: 0.3, ease: [0.25, 0.46, 0.45, 0.94] }}
          className="pointer-events-auto"
          style={{
            paddingLeft: "clamp(1.5rem, 4vw, 3rem)",
            // Sits just above the links in the corner, so the name and the links read as one group.
            paddingBottom: "clamp(7rem, 17vh, 10rem)",
          }}
        >
          <h1
            data-pond-avoid
            data-pond-ignore
            onClick={onHome}
            // w-fit: only the name itself is the home button (and the box sharks steer around), not the full-width band it sits in.
            className="w-fit font-display font-black text-ink leading-[0.85] tracking-tighter uppercase cursor-pointer hover:opacity-80 transition-opacity"
            style={{ fontSize: "clamp(4rem, 8vw, 7.5rem)" }}
            title="Back to top"
          >
            {NAME.split(" ").map((word, i) => (
              <div key={i}>{word}</div>
            ))}
          </h1>
        </motion.div>
      </section>
    </>
  );
}
