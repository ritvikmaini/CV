"use client";
// The pond's live count: how many sharks are in the water and how much food is
// still floating. The food line flashes orange whenever it changes, so a throw
// or a bite visibly ties to the number.
import { motion } from "framer-motion";
import type { CSSProperties } from "react";
import type { PondStats } from "./pond/SharkPond";

export default function PondCounter({
  stats,
  className = "",
  style,
}: {
  stats: PondStats;
  className?: string;
  style?: CSSProperties;
}) {
  if (stats.sharks === 0) return null;
  return (
    <div
      data-pond-avoid
      aria-hidden
      className={`text-[11px] lowercase leading-relaxed tabular-nums ${className}`}
      style={style}
    >
      <div className="opacity-[0.32]">{stats.sharks} sharks</div>
      <motion.div
        key={stats.food}
        initial={{ opacity: 1, color: "var(--accent)" }}
        animate={{ opacity: 0.32, color: "var(--ink)" }}
        transition={{ duration: 0.8, ease: "easeOut" }}
      >
        {stats.food} food
      </motion.div>
    </div>
  );
}
