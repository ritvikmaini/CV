"use client";
// PROTOTYPE — terminal skin of the name block (still the home button) and the
// under-name nav. Same slots and props as components/HeroName.tsx; it sits a
// line higher to clear the status bar.
import { motion } from "framer-motion";
import type { HeroNameProps } from "@/components/HeroName";
import { profile, sections } from "@/lib/content";

const BRANCHES = new Set(["experience", "projects"]);
const STATUS_BAR = "1.75rem";

export default function TermHero({ onHome, onAbout, onNavigate, arcView, showNav }: HeroNameProps) {
  return (
    <>
      {/* Prompt + name — desktop only */}
      <section className="fixed inset-0 pointer-events-none z-10 hidden md:flex flex-col justify-end">
        <motion.div
          initial={{ opacity: 0, x: -30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.8, delay: 0.3, ease: [0.25, 0.46, 0.45, 0.94] }}
          className="pointer-events-auto self-start"
          data-pond-avoid
          style={{
            marginLeft: "clamp(1.5rem, 4vw, 3rem)",
            marginBottom: `calc(clamp(10rem, 22vh, 13rem) + ${STATUS_BAR})`,
          }}
        >
          <p className="font-mono text-ink/45" style={{ fontSize: "clamp(0.75rem, 0.95vw, 1rem)", marginBottom: "0.6rem" }}>
            <span className="text-accent">~</span>
            {arcView !== "sections" && <span className="text-ink/70">/{arcView}</span>}
            {" $ "}
            {arcView === "sections" ? "whoami" : "ls"}
          </p>
          <h1
            onClick={onHome}
            className="font-mono font-bold text-ink leading-[0.95] tracking-tight lowercase cursor-pointer hover:opacity-80 transition-opacity"
            style={{ fontSize: "clamp(3rem, 6.2vw, 6.25rem)" }}
            title="cd ~"
          >
            {/* No caret here: the one cursor on the page sits on the active arc item. */}
            {profile.name.toLowerCase().split(" ").map((word, i) => (
              <div key={i}>{word}</div>
            ))}
          </h1>
        </motion.div>
      </section>

      {/* Comment lines + nav — desktop only */}
      <motion.div
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.6, delay: 0.4 }}
        className="fixed z-50 hidden md:block font-mono lowercase"
        data-pond-avoid
        style={{ bottom: `calc(clamp(1rem, 3vh, 2.25rem) + ${STATUS_BAR})`, left: "clamp(1.5rem, 4vw, 3rem)" }}
      >
        <p className="text-ink/60" style={{ fontSize: "clamp(0.7rem, 0.95vw, 1rem)" }}>
          <span className="text-ink/35"># </span>{profile.role}
        </p>
        <p className="text-ink/45" style={{ fontSize: "clamp(0.65rem, 0.85vw, 0.9rem)", marginTop: "0.2rem", marginBottom: "0.7rem" }}>
          <span className="text-ink/35"># </span>{profile.location}
        </p>

        {/* Directory listing — only while drilled into a branch */}
        {showNav && (
          <div className="flex items-center flex-wrap" style={{ gap: "0.35rem 0.9rem", fontSize: "clamp(0.65rem, 0.85vw, 0.9rem)" }}>
            {sections.map((item) => {
              const current = item.id === arcView;
              return (
                <button
                  key={item.id}
                  onClick={() => (item.id === "about" ? onAbout() : onNavigate(item.id))}
                  className={`transition-colors ${current ? "text-accent" : "text-ink/55 hover:text-ink"}`}
                >
                  {current ? "> " : ""}
                  {item.label}
                  {BRANCHES.has(item.id) ? "/" : ""}
                </button>
              );
            })}
          </div>
        )}
      </motion.div>
    </>
  );
}
