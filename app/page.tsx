"use client";
// PROTOTYPE (branch prototype/ascii-sharks) — directions for the home page,
// switchable via ?variant=A|B|C on this route and the floating bar
// ([ / ] cycle, t flips the theme). All run on content.json and the same
// ASCII shark pond (click the water to feed it), in dark and light:
//   A  the direction being developed: the arc home over the pond, and
//      daoho.dev-style pages for everything it opens (experience list,
//      projects scroll with ASCII covers, about with skill drawers)
//   B  A's layout and engine, restyled as a terminal (mono, ASCII panels)
//   C  daoho.dev's layout with our content, kept as close to the original as
//      it can be, as the reference to compare A against
// A is the one to deploy; fold it in and drop B, C and the switcher from main.
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import ArcSite from "@/components/ArcSite";
import PrototypeSwitcher, { VARIANTS } from "./_prototype/PrototypeSwitcher";
import { TERMINAL_SKIN } from "./_prototype/terminal/skin";
import PortfolioSite from "./_prototype/portfolio/PortfolioSite";
import "./_prototype/prototype.css";

export default function Page() {
  // useSearchParams needs a Suspense boundary in the static export; the
  // variant renders on the client once the query string is known.
  return (
    <Suspense fallback={null}>
      <Variants />
    </Suspense>
  );
}

function Variants() {
  const key = useSearchParams().get("variant")?.toUpperCase();
  const variant = VARIANTS.find((v) => v.key === key) ?? VARIANTS[0];
  return (
    <>
      {variant.key === "A" && <ArcSite />}
      {variant.key === "B" && <ArcSite skin={TERMINAL_SKIN} />}
      {variant.key === "C" && <PortfolioSite />}
      <PrototypeSwitcher current={variant.key} />
    </>
  );
}
