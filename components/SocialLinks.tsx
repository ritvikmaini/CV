"use client";
import { motion } from "framer-motion";
import LinkRow from "./LinkRow";

// The links and the theme switch, bottom-left under the name (desktop), above
// the page overlays so they stay in the corner on every page.
export default function SocialLinks() {
  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.6, delay: 0.5 }}
      className="fixed z-[110] hidden md:flex items-center"
      data-pond-avoid
      style={{
        bottom: "clamp(1.5rem, 4vh, 3rem)",
        left:   "clamp(1.5rem, 4vw, 3rem)",
      }}
    >
      <LinkRow />
    </motion.div>
  );
}
