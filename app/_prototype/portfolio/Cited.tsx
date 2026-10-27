"use client";
// PROTOTYPE — an underlined mention whose hover card reads
// source · dates / role / one line, in the manner of daoho.dev's citations
// (written fresh here; that repo has no license). Clicking opens the entry.
// A group mention lists several sources and lets you pick one.
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState, type ReactNode } from "react";

export type Source = {
  name: string;
  role: string;
  dates: string;
  summary: string;
  onOpen: () => void;
};

const OPEN_DELAY = 55;
const CLOSE_DELAY = 40;

function Mark({ name }: { name: string }) {
  return (
    <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] text-[10px] leading-none"
      style={{ background: "color-mix(in srgb, var(--ink) 12%, transparent)" }}>
      <span className="opacity-70">{name.charAt(0)}</span>
    </span>
  );
}

export default function Cited({ source, group, children }: { source?: Source; group?: Source[]; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const openTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const show = () => {
    clearTimeout(closeTimer.current);
    openTimer.current = setTimeout(() => setOpen(true), OPEN_DELAY);
  };
  const hide = () => {
    clearTimeout(openTimer.current);
    closeTimer.current = setTimeout(() => setOpen(false), CLOSE_DELAY);
  };

  useEffect(() => () => {
    clearTimeout(openTimer.current);
    clearTimeout(closeTimer.current);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const members = group ?? (source ? [source] : []);
  const activate = () => {
    setOpen(false);
    members[0]?.onOpen();
  };

  return (
    <span className="relative inline-block" data-cited-open={open ? "true" : undefined} onMouseEnter={show} onMouseLeave={hide}>
      <button
        type="button"
        data-cited
        onClick={activate}
        onFocus={show}
        onBlur={hide}
        className={`inline cursor-pointer align-baseline underline decoration-1 underline-offset-[5px] outline-none transition-[text-decoration-color,color] duration-150 ${
          open ? "text-ink decoration-accent" : "decoration-ink/35 hover:text-ink hover:decoration-accent focus-visible:decoration-accent"
        }`}
      >
        {children}
      </button>

      <AnimatePresence>
        {open && (
          <motion.span
            initial={{ opacity: 0, y: 4, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 2, scale: 0.99, transition: { duration: 0.08 } }}
            transition={{ duration: 0.12, ease: "easeOut" }}
            data-pond-ignore
            className="absolute bottom-full left-0 z-50 mb-[10px] flex w-[340px] origin-bottom-left flex-col overflow-hidden rounded-[8px] font-geist-mono text-ink"
            style={{
              background: "color-mix(in srgb, var(--bg) 92%, var(--ink))",
              border: "1px solid color-mix(in srgb, var(--ink) 10%, transparent)",
              boxShadow: "0 1px 2px rgba(0,0,0,0.2), 0 16px 40px -12px rgba(0,0,0,0.45)",
            }}
          >
            <span className="flex flex-col px-[6px] py-[6px]">
              {members.map((m) => (
                <span
                  key={m.name}
                  role="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpen(false);
                    m.onOpen();
                  }}
                  className="flex cursor-pointer flex-col gap-[6px] rounded-[6px] px-[8px] py-[8px] transition-colors hover:bg-ink/[0.06]"
                >
                  <span className="flex items-center gap-[8px] text-[12px] leading-none">
                    <Mark name={m.name} />
                    <span className="truncate opacity-60">{m.name}</span>
                    <span className="ml-auto shrink-0 pl-2 tabular-nums opacity-40">{m.dates}</span>
                  </span>
                  {group ? (
                    <span className="text-[12px] leading-[18px] opacity-60">{m.role}</span>
                  ) : (
                    <>
                      <span className="mt-[2px] text-[13px] leading-[18px]">{m.role}</span>
                      <span className="text-[12px] leading-[18px] opacity-60"
                        style={{ display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                        {m.summary}
                      </span>
                    </>
                  )}
                </span>
              ))}
            </span>
            <span className="flex items-center justify-between px-[14px] py-[8px] text-[11px] leading-none opacity-40"
              style={{ borderTop: "1px solid color-mix(in srgb, var(--ink) 8%, transparent)" }}>
              <span>{group ? "open one" : "open entry"}</span>
              <span aria-hidden>→</span>
            </span>
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}
