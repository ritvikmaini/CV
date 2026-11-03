"use client";
// The music switch beside the theme switch: a pair of notes, struck through
// while muted, which is how every visit starts. Unmuting plays `music.file`
// from content.json on repeat, with a short fade in and out. The credit
// ("Wool Gloves by INKY!") shows only while the switch is hovered or
// keyboard-focused, or for a moment after a tap on a touch screen.
//
// The switch must never show "off" while music plays (or "on" in silence), so:
//  • The audio element decides what the switch shows. Whatever starts or stops
//    it (this switch, a keyboard media key, the system's Now Playing controls,
//    headphones, another app taking the sound on an iPad) ends in its play or
//    pause event, and the switch follows that.
//  • There's one player per page, kept on window, so code that runs again (a
//    hot reload on the dev server) finds the track already playing instead of
//    losing hold of it and starting a second.
//  • Every way of turning it off ends in a real pause, and every fade runs on
//    timers rather than animation frames, which stop in a background tab.
//  • Leaving the tab (another tab, another app, a minimised window) turns it
//    off: a page can't see what else plays on the device, but it can see it's
//    no longer looked at. Nothing starts it in a background tab or at phone size.
//  • Once a second, a last check makes the audio match the switch.
// Keyboard media keys and the system's Now Playing controls (which name the
// track) work through the Media Session API; the browser marks the tab as
// playing sound on its own.
//
// The state is shared, not per component: the desktop corner and the
// small-screen bar are both mounted (one hidden by breakpoint) and must agree.
//
// Phones get no music: the switch only shows on an open foldable, an iPad, a
// laptop or a monitor (see ROOMY). Shrinking the window to phone size turns the
// music off; growing it again brings the switch back, muted.
import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { music } from "@/lib/content";

const FADE_IN = 0.6; // s
const FADE_OUT = 0.4; // s
const PEEK = 2200; // ms the credit stays up after a tap, where there's no hover
const CHECK_EVERY = 1000; // ms between the last-resort checks

type Player = {
  /** What the switch shows; kept true to the audio. */
  on: boolean;
  listeners: Set<() => void>;
  audio: HTMLAudioElement | null;
  /** A play() still on its way (loading), so a paused element isn't a stop yet. */
  starting: boolean;
  /** Fading out, the pause timer set, so a playing element isn't a mismatch yet. */
  stopping: boolean;
  fade: number;
  stopTimer: number | undefined;
  wired: boolean;
};

/** The page's one player, on window, so a module that runs again picks it up. */
function player(): Player {
  const w = window as unknown as { __music?: Player };
  return (w.__music ??= {
    on: false,
    listeners: new Set(),
    audio: null,
    starting: false,
    stopping: false,
    fade: 0,
    stopTimer: undefined,
    wired: false,
  });
}

/** The system's Now Playing controls show what the audio is actually doing. */
function syncSession() {
  const a = player().audio;
  if (a && "mediaSession" in navigator) navigator.mediaSession.playbackState = a.paused ? "paused" : "playing";
}

function setOn(next: boolean) {
  const p = player();
  if (p.on === next) return;
  p.on = next;
  p.listeners.forEach((l) => l());
}

/**
 * Glide the volume to `to`, on a timer that keeps running in a background tab
 * (animation frames don't) and lands exactly on `to` however late its ticks come.
 * Where the volume is fixed (iPadOS), there's simply no glide.
 */
function fadeTo(a: HTMLAudioElement, to: number, seconds: number) {
  const p = player();
  window.clearInterval(p.fade);
  const from = a.volume;
  const start = performance.now();
  const step = () => {
    const f = Math.min(1, (performance.now() - start) / (seconds * 1000));
    a.volume = from + (to - from) * f;
    if (f === 1) window.clearInterval(p.fade);
  };
  p.fade = window.setInterval(step, 30);
  step();
}

/** Stop: a short fade, then a real pause on a timer. `now` skips the fade (a hidden tab, an error). */
function stopTrack(now = false) {
  const p = player();
  const a = p.audio;
  if (!a) return;
  window.clearTimeout(p.stopTimer);
  if (now || a.paused) {
    window.clearInterval(p.fade);
    p.stopping = false;
    a.pause();
    return;
  }
  p.stopping = true;
  fadeTo(a, 0, FADE_OUT);
  p.stopTimer = window.setTimeout(() => {
    p.stopping = false;
    a.pause();
  }, FADE_OUT * 1000);
}

function startTrack(file: string, title: string, artist: string) {
  const p = player();
  const a = p.audio ?? createAudio(file, title, artist);
  window.clearTimeout(p.stopTimer);
  p.stopping = false;
  if (a.paused) a.volume = 0;
  fadeTo(a, 1, FADE_IN);
  p.starting = true;
  a.play().then(
    () => {
      p.starting = false;
    },
    (e: DOMException) => {
      p.starting = false;
      // An AbortError is a stop cutting the start short, not a failure.
      if (e.name !== "AbortError") setOn(false);
    },
  );
}

function createAudio(file: string, title: string, artist: string) {
  const p = player();
  const a = new Audio(file);
  a.loop = true;
  p.audio = a;

  a.addEventListener("play", () => {
    // Never in a background tab or at phone size, whoever asked.
    if (document.hidden || !isRoomy()) return void a.pause();
    if (p.on) return;
    // Started from outside (a media key, Now Playing, headphones): follow it, and make it audible.
    window.clearTimeout(p.stopTimer);
    p.stopping = false;
    fadeTo(a, 1, FADE_IN);
    setOn(true);
  });
  a.addEventListener("playing", syncSession);
  a.addEventListener("pause", () => {
    syncSession();
    setOn(false);
  });
  a.addEventListener("error", () => {
    console.warn(`[music] could not load ${file}; check music.file in content.json and the file in public/`);
    stopTrack(true);
    setOn(false);
  });

  if ("mediaSession" in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({ title, artist });
    for (const [action, next] of [["play", true], ["pause", false], ["stop", false]] as const) {
      try {
        navigator.mediaSession.setActionHandler(action, () => turn(next));
      } catch {
        // An action this browser doesn't know: the others still work.
      }
    }
  }
  // Safari's audio session: another app taking the sound interrupts it.
  const session = (navigator as Navigator & { audioSession?: EventTarget & { state?: string } }).audioSession;
  session?.addEventListener("statechange", () => {
    if (session.state === "interrupted") turn(false, true);
  });

  // The last resort: whatever got past the rest, the audio follows the switch within a second.
  window.setInterval(() => {
    if (p.starting || p.stopping) return;
    if (!p.on && !a.paused) stopTrack(true);
    else if (p.on && a.paused) setOn(false);
  }, CHECK_EVERY);
  return a;
}

/** Turn the music on or off. Off always ends in a real pause, even when the switch already shows off. */
function turn(next: boolean, now = false) {
  const p = player();
  if (next && (p.on || document.hidden || !isRoomy())) return;
  setOn(next);
  if (!music?.file) return;
  if (next) startTrack(music.file, music.title, music.artist);
  else stopTrack(now);
}
const toggle = () => turn(!player().on);

/** Once per page: leaving the tab, or the page, turns the music off at once. */
function wire() {
  const p = player();
  if (p.wired) return;
  p.wired = true;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) turn(false, true);
  });
  window.addEventListener("pagehide", () => turn(false, true));
}

const subscribe = (l: () => void) => {
  wire();
  const p = player();
  p.listeners.add(l);
  return () => void p.listeners.delete(l);
};

// Phones are at most ~480px on their short side, so they miss this upright
// (too narrow) and on their side (too short); an open foldable, an iPad, a
// laptop or a monitor clears both.
const ROOMY = "(min-width: 600px) and (min-height: 500px)";
let roomy: MediaQueryList | null = null;
function roomyQuery() {
  if (!roomy) {
    roomy = window.matchMedia(ROOMY);
    roomy.addEventListener("change", (e) => {
      if (!e.matches) turn(false);
    });
  }
  return roomy;
}
const subscribeRoomy = (l: () => void) => {
  const q = roomyQuery();
  q.addEventListener("change", l);
  return () => q.removeEventListener("change", l);
};
const isRoomy = () => roomyQuery().matches;

/** Two beamed notes; a slash through them while muted. Inherits colour from its parent. */
export function MusicIcon({ muted, size = 15 }: { muted: boolean; size?: number | string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M9 18V5.5l11-2.5v12.5" />
      <circle cx="6.5" cy="18" r="2.5" />
      <circle cx="17.5" cy="15.5" r="2.5" />
      {muted && <path d="M3 3l18 18" />}
    </svg>
  );
}

/**
 * The switch, and the credit while it's hovered. The credit floats, so it never
 * moves the row: to the right of the switch, or with `compact` (the centred bar
 * below 768px, e.g. an open foldable or an upright iPad mini) just above the bar.
 */
export default function MusicToggle({
  className = "",
  labelClassName = "",
  size,
  compact = false,
}: {
  className?: string;
  labelClassName?: string;
  size?: number | string;
  compact?: boolean;
}) {
  const playing = useSyncExternalStore(subscribe, () => player().on, () => false);
  const shown = useSyncExternalStore(subscribeRoomy, isRoomy, () => false);
  const [hover, setHover] = useState(false);
  const [peek, setPeek] = useState(false);
  const peekTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(peekTimer.current), []);
  if (!music || !shown) return null;
  const credit = `${music.title} by ${music.artist}`;

  const onTap = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse") return;
    setPeek(true);
    window.clearTimeout(peekTimer.current);
    peekTimer.current = window.setTimeout(() => setPeek(false), PEEK);
  };

  return (
    <span className="relative inline-flex items-center" data-pond-ignore>
      <button
        type="button"
        onClick={toggle}
        onPointerEnter={(e) => e.pointerType === "mouse" && setHover(true)}
        onPointerLeave={() => setHover(false)}
        onPointerUp={onTap}
        onFocus={(e) => e.currentTarget.matches(":focus-visible") && setHover(true)}
        onBlur={() => setHover(false)}
        aria-pressed={playing}
        aria-label={`Music: ${credit}`}
        className={`tap-area inline-flex items-center justify-center transition-colors ${className}`}
        style={{ "--hit": "-15px" } as never}
      >
        <MusicIcon muted={!playing} size={size} />
      </button>
      <AnimatePresence>
        {(hover || peek) && (
          <motion.span
            key="credit"
            aria-hidden
            initial={{ opacity: 0, x: compact ? 0 : -4, y: compact ? 3 : 0 }}
            animate={{ opacity: 1, x: 0, y: 0, transition: { duration: 0.18, ease: "easeOut" } }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
            className={labelClassName}
            style={{
              position: "absolute",
              pointerEvents: "none",
              whiteSpace: "nowrap",
              // As written in content.json, whatever case the row uses.
              textTransform: "none",
              ...(compact
                ? // Above the bar's top border (the bar pads 1rem over the switches).
                  { right: 0, bottom: "calc(100% + 1.75rem)" }
                : { left: "calc(100% + 0.75rem)", top: 0, bottom: 0, display: "flex", alignItems: "center" }),
            }}
          >
            {credit}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}
