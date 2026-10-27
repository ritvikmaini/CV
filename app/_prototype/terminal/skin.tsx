"use client";
// PROTOTYPE — variant B: the classic arc site (same layout, state and scroll
// engine, same pond) dressed as a terminal. Each slot replaces one classic
// component with the same props.
import type { ArcSkin } from "@/components/ArcSite";
import TermAbout from "./TermAbout";
import TermArc from "./TermArc";
import TermHero from "./TermHero";
import TermMobile from "./TermMobile";
import TermPanel from "./TermPanel";
import TermSocial from "./TermSocial";
import TermStatusBar from "./TermStatusBar";

export const TERMINAL_SKIN: ArcSkin = {
  Arc: TermArc,
  Hero: TermHero,
  Social: TermSocial,
  Mobile: TermMobile,
  About: TermAbout,
  Panel: TermPanel,
  Chrome: TermStatusBar,
};
