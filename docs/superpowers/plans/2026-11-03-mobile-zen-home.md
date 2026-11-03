# Phone Home Screen (Zen) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship the zen phone home screen and the shared pond/readability fixes described in the spec.

**Architecture:** The phone arc stays in `MobileLayout.tsx` on the shared `arc-motion.ts` maths, gaining a
horizontal curve offset per item. Pond changes stay inside `components/pond/` (engine measures, world
simulates, renderer draws). Page-level changes reuse the shared constants in `components/pages/site.ts`.

**Tech Stack:** Next.js 16 (static export), React 19, Tailwind v4, Framer Motion, canvas 2D.

**Spec:** `docs/superpowers/specs/2026-11-03-mobile-zen-home-design.md`. Reference implementation:
commit `f4f183f` on `prototype/mobile-zen-arc` (read it, don't merge it; rewrite cleanly, no "PROTOTYPE" comments).

## Global Constraints

- Phones only below `md` (768 px); tablets/desktop keep the desktop arc. Pond "phone" means area < 0.5 MP.
- `useArcScroll.ts` and the arc's settle bounce are not touched.
- No text hints, no role line on the home screen, no pinned bars on phone pages, nothing that breaks the ASCII look.
- Tap areas ≥ 44 px on screen; visual sizes unchanged; tap padding never changes measured layout.
- Contrast: body/muted/link text ≥ 4.5:1 in both themes; inactive arc titles ≥ 3:1 in both themes.
- Read `node_modules/next/dist/docs/` before any Next-specific code. Inline `style={{}}` for spacing that must hold.
- Commit after each task on branch `mobile-zen`; never push; no Claude credit in any commit.
- There is no test suite (see CLAUDE.md). Each task's "test" is a browser probe run with chrome-devtools
  `evaluate_script` (Chrome, 393×852 iPhone emulation and 1440×900 desktop) or safaridriver against the iOS
  Simulator (`docs`: memory note *test-ios-safari-before-shipping*). Write each probe before the change, run
  it to see it fail, then make it pass. Also `npx tsc --noEmit` and `npm run lint` (0 errors) every task.
- Dev server: `npx next dev -H 0.0.0.0 -p 3000`; phone URL `http://192.168.0.58:3000/`.

## Review Focus

1. **Short or landscape phone** (iPhone SE 375×667, phone landscape 852×393): the curve, the name and links must not overlap and the arc stays usable. → probe in Task 4.
2. **A page is open** (pond paused): the feeding demonstration must not fire behind it, and taps on a page never feed. → probe in Task 2.
3. **Light theme**: inactive arc words ≥ 3:1, the orca's mist visible, the orca not the darkest thing pulling focus from the name. → probes in Tasks 3 and 6.
4. **prefers-reduced-motion**: the pond holds a still frame; no demonstration pellet, no blow animation. → probe in Task 2.
5. **Long page titles in the display italic** (e.g. "Unsupervised Face Embedding Clustering…") at 360 px: wrap cleanly, no overflow. → probe in Task 7.

---

### Task 1: Water clears around letters, not boxes

**Files:**
- Modify: `components/pond/engine.ts` (`measureContent`)
- Modify: `components/pond/renderer.ts` (`DIM_UNDER_CONTENT`, `setDimBoxes`, `drawSharks`)

**Interfaces:**
- Produces: `setDimBoxes(boxes: Box[])` now receives one box per *line of text* (text client rects) for every
  `[data-pond-avoid]` and `[data-pond-dim]` element; elements with no text contribute their own box.
  `world.avoid` keeps the merged element boxes (`mergeClose`) for steering.

- [ ] **Step 1: Probe (fails today).** In Chrome desktop and phone emulation, read the canvas after 6 s and
  check the cells in a 3-cell ring just outside the active arc title's element box, but more than one text
  line-height away from its letters: today they are dimmed to 0.12 like the inside (a visible rectangle).
  Expected after: those cells at ≥ 0.9 of open-water brightness; a screenshot with a shark under a title shows
  no straight-edged dark block.
- [ ] **Step 2: Implement.** `measureContent` collects text rects with a TreeWalker (`NodeFilter.SHOW_TEXT`,
  skipping whitespace-only nodes) and `Range.getClientRects()`. `setDimBoxes` fades along a normalised oval:
  `reach = max(2.5·cellHeight, 0.9·lineHeight)`, `padX = 1.6·reach`, `padY = reach`, value
  `DIM_UNDER_CONTENT + (1 − DIM_UNDER_CONTENT)·smoothstep(0.08, 1, d)`, skipping `d ≥ 1`;
  `DIM_UNDER_CONTENT = 0.03`. In `drawSharks`, skip a cell entirely when `cellDim < 0.35 && keep < 0.08`.
- [ ] **Step 3: Run the probe and screenshots** (phone + desktop, dark + light). Expected: PASS, no rectangles.
- [ ] **Step 4: Commit** `Clear the water around text's letters, not its boxes`.

### Task 2: Calmer phone pond and the feeding demonstration

**Files:**
- Modify: `components/pond/world.ts` (`pace`, `drop`), `components/pond/engine.ts` (`resize`, `surge`, demo),
  `components/pond/SharkPond.tsx` (`defaultSharks`)

**Interfaces:**
- Produces: `World.pace: number` (1 desktop; `PHONE_PACE = 0.78` when pond area < 0.5 MP);
  `World.drop(x: number, y: number): void` (one pellet, small ring 0.25, no splash);
  `OceanEngine` constants `PHONE_SURGE = 0.6`, `DEMO_AT = 4.5` (seconds of world time).
- Phone roster (area < 0.5 MP): `classic 1`, `hammerhead 0.88`, `orca 0.96`, `classic 0.46 young`. Update the
  roster table comment in `defaultSharks` (phone = 3 sharks + the orca, composition as listed).

- [ ] **Step 1: Probe (fails today).** Desktop 1440×900: the pond counter reads `0 food` and stays at 0 for
  8 s with no input. Expected after: it shows `1 food` once between ~4.5 s and ~6 s, then back to 0 when eaten.
  Phone: 4 sharks via the counter's shark number (read the hidden counter's text or `defaultSharks(393,852)`).
- [ ] **Step 2: Review-focus probes.** (a) Open About at 1 s (pond paused), wait to 8 s, close: no pellet ever
  appeared while open; the demonstration may run after closing. (b) `emulate prefersReducedMotion: reduce`:
  counter food stays 0 for 8 s. (c) Tap on a page's body text: food stays 0.
- [ ] **Step 3: Implement.** Cruise speed × `pace`; `surge` strength × `PHONE_SURGE` on phone ponds; demo once
  per engine life when `world.time > DEMO_AT` and not paused: pick a non-orca, non-leaving shark (adults
  first), try a point ahead of its head at `length × [0.9, 0.7, 1.2]` that is inside the pond by 24 px and
  outside every avoid box by 24 px, `world.drop` there; a visitor's own click marks the demo done. No console logging.
- [ ] **Step 4: Run all probes.** Expected: PASS.
- [ ] **Step 5: Commit** `Calm the phone pond and show feeding once`.

### Task 3: The orca's blow, rarer and brighter, in open water

**Files:**
- Modify: `components/pond/world.ts` (first `nextBlow`, interval, open-water rule, `SPOUT_LIFE`, ripple)
- Modify: `components/pond/renderer.ts` (`drawSpouts`), `components/pond/species.ts` only if light-mode orca needs softening

**Interfaces:**
- Produces: `SPOUT_LIFE = 3.5`; first blow `rand(20, 30)` s, then `rand(60, 120)` s; blow ripple strength `0.8`;
  spout `size = L × 0.45`. A due blow whose blowhole is within 48 px of any `avoid` box waits and re-checks
  every 2 s (the orca keeps surfacing meanwhile).

- [ ] **Step 1: Probe (fails today).** Expose nothing new: in a dev page, set the URL `?sharks=orca` so the
  pond holds only the orca, and screenshot every 2 s for 40 s. Today: blows at 4–10 s and every 12–22 s,
  barely visible. Expected after: none before 20 s; one between 20–30 s, clearly visible white glyph spray
  for ~3.5 s, away from text; then none for ≥ 60 s.
- [ ] **Step 2: Implement.** `drawSpouts` stays glyph-based (`* : .`), denser (36 droplets, four reaches
  1 / 0.78 / 0.55 / 0.32) and brighter: colour pure white `#ffffff` in dark mode, `palette.ink` in light mode,
  alpha `min(1, 1.1·(1 − t)^1.1)`; spray cells are not dimmed by `cellDim` (open-water rule already keeps
  them clear of text).
- [ ] **Step 3: Light/dark orca check.** Screenshot the orca in both themes. Dark: hide must read (owner says
  it does). Light: if the orca is the darkest object on the page, lift its black in `species.ts` so it reads
  no darker than the name's ink at 85%.
- [ ] **Step 4: Run the probe** (both themes). Expected: PASS.
- [ ] **Step 5: Commit** `Make the orca's blow a rare, visible event`.

### Task 4: The phone home screen: curve, name, links, hit areas

**Files:**
- Modify: `components/MobileLayout.tsx` (rewrite the render; keep `MobileLayoutProps` as it is)
- Create: `components/CurveSwitch.tsx` (dev-only)
- Modify: `app/globals.css` (`.arc-hit::before`)

**Interfaces:**
- Consumes: `placer`, `sizePx`, `sizeCss`, `travelPerItem` from `arc-motion.ts` (unchanged).
- Produces: in `MobileLayout.tsx`, `export const CURVES = { softer: 0.06, subtle: 0.12 } as const`,
  `export type CurvePreset = keyof typeof CURVES`, `const CURVE: CurvePreset = "softer"` (the one-word switch).
  `CurveSwitch.tsx` exports `useCurvePreset(fallback: CurvePreset): CurvePreset` (reads `?curve=` only when
  `process.env.NODE_ENV !== "production"`) and a default pill component that renders `null` in production.
- Geometry (fractions of the arc zone): `SECTION_FONT_SIZES` active `[2, 9.5, 2.6]`, the rest as today;
  `FIRST_AT = -0.26`, `LAST_AT = 0.12`, `STEP = 0.19`, `GAP = 0.02`; rim span `0.4`; right margin `22` px;
  rim offset `rim(dy) = r − sqrt(r² − dy²)` with `r = (span² + bulge²)/(2·bulge)`, `dy` clamped to `±span`,
  bulge = `CURVES[preset] · vw`; the crest follows the active anchor; an item's leftward pull is capped so its
  scaled width never passes the left margin.
- Hit area: `.arc-hit::before { content:""; position:absolute; inset: calc(-1*var(--hit-y)) calc(-1*var(--hit-x)) }`
  with `--hit-y = 22/scale px`, `--hit-x = 12/scale px` set per frame from the item's scale.

- [ ] **Step 1: Probes (fail today).** At 393×852 for each preset (`?curve=softer|subtle`) and each active
  section (Home/ArrowDown keys): (a) no two items' rects overlap, none past the viewport; (b) each item's
  on-screen tap height ≥ 44 px, scanning `elementFromPoint` up/down from its centre; (c) the point 16 px left of
  the active word is not inside any `a, button`; (d) the active word's left edge is further left than every
  inactive word's (a crest), and softer's right-edge spread is smaller than subtle's; (e) the name is a
  `BUTTON` with `aria-label="Ritvik Maini, home"` and sits bottom-left (left < 40, bottom within 120 px of
  the viewport bottom), with `LinkRow` under it.
- [ ] **Step 2: Review-focus probe.** Repeat (a)–(c) at 375×667 and 852×393 (landscape) for both presets.
- [ ] **Step 3: Implement** the layout: arc zone `flex-1` (mask fade top/bottom 10%/90%) with items
  `right: 22px`, right-aligned, `transformOrigin: 100% 50%`, `whitespace-nowrap`, `data-pond-avoid`; name block
  `shrink-0` bottom-left (`clamp(2.25rem, 10vw, 3.25rem)`, name is a `<button data-pond-avoid data-pond-ignore>`
  inside an `<h1>`), `LinkRow compact` under it, `paddingBottom: max(1.25rem, env(safe-area-inset-bottom) + 0.75rem)`.
  Fades: zone 0.6 s, name block 1.2 s (delay 0.2), ease `[0.16, 1, 0.3, 1]`. If (b) fails only at the zone's
  edges, remove `overflow-hidden` from the zone (the mask still fades the visuals).
- [ ] **Step 4: Run all probes in Chrome, then (a)–(c) in Simulator Safari** with a real touch swipe through
  all four sections (safaridriver W3C touch actions). Expected: PASS.
- [ ] **Step 5: Commit** `Curve the phone arc and move the name bottom-left`.

### Task 5: 44 px tap areas everywhere, and the name as a real button on desktop

**Files:**
- Modify: `app/globals.css` (add `.hit`), `components/LinkRow.tsx`, `components/ThemeToggle.tsx`,
  `components/MusicToggle.tsx` (only its button), `components/SiteChrome.tsx` (page nav buttons),
  `components/HeroName.tsx`

**Interfaces:**
- Produces: `.hit { position: relative } .hit::before { content:""; position:absolute; inset: var(--hit-pad, -13px -6px) }`
  — a class any small control adds; pads must not make neighbouring controls' areas overlap.

- [ ] **Step 1: Probe (fails today).** Phone 393×852, home and an open page: for every visible `a, button`
  except arc items, scan `elementFromPoint` to get its tap box; expect ≥ 44 px tall and ≥ 44 px wide or
  touching its neighbour's box without overlap. Today: links ~18 px, toggle 13 px, page nav 20 px.
  Desktop: the name is a focusable `button` (Tab reaches it; Enter goes home).
- [ ] **Step 2: Implement** `.hit` on the controls; `HeroName` becomes `<h1><button …>` with the same look,
  `aria-label="Ritvik Maini, home"`, `data-pond-avoid data-pond-ignore` on the button.
- [ ] **Step 3: Run the probe** (phone + desktop). Expected: PASS; desktop look unchanged in a screenshot.
- [ ] **Step 4: Commit** `Give every small control a 44px tap area`.

### Task 6: Contrast and line length

**Files:**
- Modify: `app/globals.css` (`.arc-title` fade cap per theme), `components/pages/site.ts` (`MUTED`, `BODY`),
  `components/LinkRow.tsx`, `components/pages/SkillDrawers.tsx:133,162`, `components/pages/AboutPage.tsx:145`,
  `components/PondCounter.tsx`

**Interfaces:**
- Produces: theme token `--arc-fade-max` (dark `60%`, light `50%`) used by `.arc-title` as
  `min(var(--arc-fade, 60%), var(--arc-fade-max))`; `MUTED = "text-ink/65"`; muted greys elsewhere `/65`;
  `BODY` gains `max-w-[65ch]`.

- [ ] **Step 1: Probe (fails today).** A contrast script that, for each text element listed and the inactive
  arc titles, resolves its effective colour (computed colour alpha-composited over `--bg`) and computes the
  WCAG ratio, in dark and light. Expected after: body/muted/links/placeholder/"+N"/footnote/counter ≥ 4.5,
  inactive arc titles ≥ 3.0 on desktop and phone. Also: the longest About bio line ≤ 80 characters at 1440 px.
- [ ] **Step 2: Implement** the values above.
- [ ] **Step 3: Run the probe** (both themes, phone + desktop). Expected: PASS.
- [ ] **Step 4: Commit** `Lift contrast to AA and shorten desktop lines`.

### Task 7: Phone pages: links, title face, softer fades

**Files:**
- Create: `components/pages/PageLinks.tsx`
- Modify: `components/pages/site.ts` (`H1`), `components/pages/AboutPage.tsx`, `EducationPage.tsx`,
  `ExperiencePage.tsx`, `ProjectsPage.tsx`, `ProjectPage.tsx`, `components/pages/SitePages.tsx`
  (`PageLayer`, `PageScroll` durations), `components/SiteChrome.tsx` (nav fade)

**Interfaces:**
- Produces: `PageLinks({ placement }: { placement: "under-role" | "end" })` — renders `LinkRow compact` inside a
  `md:hidden` wrapper; `"under-role"` sits `mt-3` under About's role line, `"end"` is the last child of each
  page's `<main>` (`mt-16`, left-aligned). `H1` becomes `font-display italic` at the current size/weight/case
  (`text-[28px] font-medium leading-[1.2] tracking-[-0.015em]`); About's name `h1` uses `H1` too.
- Fades: `PageLayer` 0.5 s, `PageScroll` 0.4 s (y 6 → 0), page nav 0.35 s, ease `[0.16, 1, 0.3, 1]`.

- [ ] **Step 1: Probe (fails today).** Phone: on About the `resume` link's top is within 80 px under the role
  line and inside the first viewport; on each of the 5 pages a `resume` link exists after the last content
  block and before the page's end; on desktop neither row renders. Every page `h1` computes to the Archivo
  family and `font-style: italic`.
- [ ] **Step 2: Review-focus probe.** At 360×740 open the longest project: its `h1` scrollWidth ≤ clientWidth
  and no line overflows the frame.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run the probes** (phone + desktop, Simulator Safari for the About page). Expected: PASS.
- [ ] **Step 5: Commit** `Put the links on every phone page and bridge the title face`.

### Task 8: impeccable passes and the desktop recommendations

**Files:**
- Modify: whatever each pass finds, within the spec's scope (polish only on desktop)
- Create: `docs/design/2026-11-03-desktop-recommendations.md`

- [ ] **Step 1:** Run impeccable `adapt`, `typeset`, `audit`, `delight` (orca) and `polish` against the built
  site (phone first, then desktop; dark and light). Apply fixes that stay inside the spec; anything that changes
  desktop layout or behaviour goes to the recommendations file instead.
- [ ] **Step 2:** Write the recommendations file: the spec's "Recommendations only" list plus each pass's
  desktop findings, each with what, why, and the suggested change.
- [ ] **Step 3:** `npx tsc --noEmit`, `npm run lint`, rerun Tasks 1–7 probes. Expected: PASS.
- [ ] **Step 4: Commit** `Polish the phone redesign and record desktop recommendations`.

### Task 9: Verify, finish review, simplify, document

**Files:**
- Modify: as the reviewers find; `CLAUDE.md` (mobile part only)

- [ ] **Step 1:** Full verification: Simulator Safari (touch swipe, taps, feed, pages, both presets) and Chrome
  emulation (phone 393×852, 375×667, landscape; desktop 1440×900), dark and light. Record what was and wasn't
  covered (no physical Android).
- [ ] **Step 2:** Dispatch `impeccable:impeccable-finish-reviewer` against the spec; fix material findings; re-verify.
- [ ] **Step 3: Commit** `Fix finish-review findings`.
- [ ] **Step 4:** Dispatch `code-simplifier:code-simplifier` over the whole repo (behaviour unchanged; do not
  touch `useArcScroll.ts` logic). Then `npm run lint`, `npm run build`, rerun all probes. Revert any
  simplification that changes a probe result.
- [ ] **Step 5: Commit** `Simplify the codebase`.
- [ ] **Step 6:** Update only the mobile part of `CLAUDE.md`, minimally: the curved arc, `CURVE` presets and
  `?curve=` (dev only), name/links bottom-left, links on phone pages, `allowedDevOrigins` for phone testing.
- [ ] **Step 7: Commit** `Describe the phone home screen in CLAUDE.md`.
