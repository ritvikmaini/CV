# Phone home screen: a zen version of the desktop

Design for ritvikmaini.com, settled on 2026-11-03 through a 31-question grilling, an impeccable baseline
critique (`.impeccable/critique/2026-11-03T08-13-55Z__app-page-tsx.md`, 20/32) and a throwaway prototype
tested on the owner's iPhone (branch `prototype/mobile-zen-arc`, uncommitted at the time of writing).

## Intent

The owner likes the desktop site. On a phone the same experience doesn't land: it doesn't feel like an arc,
the shark pond crowds the screen instead of calming it, and a dark box behind text makes the craft look
accidental. The goal is a **zen** phone home screen that is recognisably the desktop site, built for a
phone rather than shrunk onto one.

Who it serves, in order:

1. **A recruiter or hiring manager** who tapped a link in LinkedIn or an email and wants who this is,
   experience at a glance, the résumé and contact, in about ten seconds.
2. **An explorer** who stays for the experience itself (the pond, feeding, the orca).

Zen means: less on screen at once, more open water, softer changes between screens, quieter chrome.

## Goals

- The phone home screen reads as a small version of the desktop: arc on the right, name and links
  bottom-left, the pond as open water around them.
- The arc is a visible gentle curve, not a straight list.
- The dark rectangles behind text are gone everywhere (phone and desktop).
- A recruiter can reach the résumé from any phone page without going home.
- Every phone control has a tap area of at least 44 px.
- The orca's blow becomes an event a lingering visitor actually notices.

## Non-goals

- No change to how scrolling works: `useArcScroll.ts` (finger follow, flicks, rubber band, the Safari
  touch fix) and the arc's settle bounce stay exactly as they are. "Scroll is good."
- No structural changes to the desktop layout. Desktop gets the shared fixes below; anything else is a
  written recommendation the owner approves or rejects separately.
- No new content, no `content.json` edits (content issues are listed as recommendations only).
- No music on phones (the switch stays hidden below 600×500 px, as now).
- Tablets (≥ 768 px, Tailwind `md`) keep the desktop arc. The breakpoint does not move.
- No special tuning for very small phones (iPhone SE 375 px): supported, not optimised.

## Anti-goals (a failure even if it technically works)

- Any text hint such as "tap the water" or "swipe". Discovery is part of the impression.
- A role line under the name on the home screen. Clean lines; the home screen invites people into the pages.
- Anything that adds visible chrome to the phone home screen (counters, bars, labels).
- Text that is tilted or skewed to sell the curve (the 3D drum was rejected for this).
- A bar pinned to the bottom of phone reading pages (stacks on iOS Safari's own bottom toolbar and covers text).
- Losing the ASCII character of the site, or anything that looks hastily made.

## Constraints

- Next.js 16 (differs from training data: read `node_modules/next/dist/docs/` before Next code), React 19,
  Tailwind v4, Framer Motion, static export (`output: "export"`). Use inline `style={{ }}` for spacing that
  must be reliable (Tailwind v4 class-cache quirk).
- Primary browsers: iOS Safari and Chrome on Android. Chrome on iOS checked separately. Portrait gets full
  attention; landscape only needs to be usable.
- Touch, scroll and gesture behaviour must be verified in Safari on the iOS Simulator (safaridriver), not
  only Chrome emulation. A Safari-only touch bug shipped once before.
- The arc is rendered twice (`ArcNav.tsx` desktop, `MobileLayout.tsx` phone) from shared maths in
  `arc-motion.ts`. If shared code changes, the desktop must be re-checked.
- Commits never credit Claude (no co-author trailer). Commit and push only when the owner asks.

## The design, as decided

### Phone home screen (below `md`)

**Arc.**
- The four sections (about · education · experience · projects) sit on a gentle curve whose hub is off the
  right edge of the screen. Text is right-aligned and stays level.
- The active section is large at the crest and reaches furthest into the screen; the other three bend back
  towards the right edge, smaller and fainter. All four stay visible.
- **Curve strength is one setting with two presets: `softer` (default) and `subtle`.** The owner first
  picked subtle on the iPhone, then found it looked close to pronounced and asked for both to be built;
  they will pick later, and if they never do, softer ships. Switching must be a one-word change. In the prototype these are `BULGE` 0.06 and
  0.12 of the viewport width with a rim span of 0.4 of the zone height. *Softer as the default is the
  builder's call (impeccable judged it cleaner: it halves the right-edge zig-zag, about 23 px vs 45 px,
  so the column reads as one right-aligned column with a breath of curve).*
- The curve's crest follows the active item's anchor, so the active item always sits at the crest. A wide
  word is never pushed past the left margin.
- Pronounced was rejected; cascade-with-depth was the fallback and is not built.

**Name and links.**
- The name sits bottom-left, with the links row (`email / linkedin / github / resume` and the theme
  switch) quietly under it. No role line.
- The name is a real `<button>` (keyboard-focusable, labelled "Ritvik Maini, home") and remains the home
  button.

**Taps.**
- Each arc item's tap area hugs its word, at least 44 px tall on screen at every scale (including the item
  farthest from the active one). The tap padding must not change the measured layout of the arc.
- Every tap anywhere else on the home screen lands in the water and feeds the sharks, including the gaps
  between and beside arc items.

**Pond on phones** (pond area under 0.5 megapixels):
- Roster: one large classic shark (size 1.0), one hammerhead (~0.88), one young classic (~0.46, keeps to
  deep, dim water as young ones already do), and the orca (0.96).
- Cruising about 20–25% slower than desktop (prototype: 0.78×), and a gentler surge on each arc step
  (prototype: 0.6× strength).
- The owner tested this on the iPhone and found the shark size and open water fine. Keep as prototyped.

**Screen changes.** Fades between the home screen and pages are slower and softer than now. The settle
bounce of the arc stays. *Durations are the builder's call; aim for calm, never sluggish.*

### Everywhere (shared code: phone and desktop)

**Water clearing around text (fixes the "black box").** Cause, confirmed: the renderer darkened every
cell inside each content element's rectangle (plus padding, merged with neighbours) to 12%, and shark cells
are drawn as opaque tiles, so a shark under text turned into a hard-edged dark block.
- Dimming follows each line of text's own outline (the text's client rects), not the element's box.
- It fades along a wide, soft oval with no visible edge, and dims less deeply.
- Shark cells that are nearly invisible under text are not drawn at all (no tile fill).
- Sharks still steer around content using the element boxes (`data-pond-avoid`), as now.
- An element with no text (an icon) clears around its own box.

**Feeding demonstration.** Once per visit, a few seconds after the home screen settles, a single pellet
drops in open water just ahead of a (non-orca, not leaving) shark, and the shark takes it. It is the only
hint that the water can be fed. A visitor who feeds first never sees it. Phone and desktop.

**The orca's blow** (today it fires every 12–22 s but is effectively invisible: same ink and glyphs as the
water, 2.2 s, often under text):
- Rarer: first blow 20–30 s after arrival, then every 60–120 s.
- Brighter: a taller white mist rather than dotted ink, lasting about 3.5 s, with a stronger ring. The mist
  **stays ASCII glyphs** (denser, taller, brighter spray through the existing `spouts` drawing in
  `renderer.ts`), never a soft gradient or particle effect: losing the ASCII character is an anti-goal.
- Only in open water: the orca surfaces to blow clear of text and controls.
- Check the orca's black hide reads in dark mode (owner says it does; confirm). In light mode the critique
  found the orca the darkest object on the page, pulling focus from the name; soften if needed.

**Touch targets.** At least 44 px tap area, visual size unchanged, for: the links, the theme switch, and
the page nav across the top of pages.

**Name as a real button on desktop too** (`HeroName.tsx` is currently an `<h1 onClick>`).

**Light-mode contrast and readability** (from the critique):
- Muted text `text-ink/55` (3.75:1) and links (4.38:1) must reach WCAG AA (4.5:1) in both themes.
- Inactive arc titles (2.46:1 in light mode) must reach **at least 3:1** at every distance from the active
  item, in both themes, with the farthest item no fainter than that. *Builder's call: holding them to
  4.5:1 would erase the "smaller and fainter" depth that makes the curve read as a curve; 3:1 keeps the
  depth and fixes the failing contrast. The active title stays full ink.*
- Low-contrast spots: `SkillDrawers.tsx` search placeholder and "+N" counts, the `AboutPage.tsx`
  analytics footnote, the pond counter.
- Desktop body text runs 110–126 characters per line (shared `BODY`/`FRAME` in `site.ts`); bring it under
  ~80 characters.

### Phone pages (light pass)

- **Links on every phone page.** On About, the links row sits directly under the role line
  ("AI Engineer · MSc AI & ML at TU Darmstadt"). Every phone page (About, Education, Experience, Projects)
  ends with the same quiet row at the bottom-left of its content. Both scroll with the page; nothing is
  pinned. Desktop pages keep their current links.
- **Type bridge (phone and desktop).** The owner chose "bridge them lightly: pages keep their calm, but
  their titles take the italic display face". So every page H1 (the shared `H1` in `site.ts`, and
  About's name) switches to the display face in italic, **at its current size and case**. It does not take
  the home screen's full poster treatment (black weight, uppercase, tight tracking). Long project titles
  must still wrap cleanly on a phone. *Including About's name is the builder's call.*
- Otherwise only spacing, type and touch-target tidying; no structural changes.

### Dev-only testing support

- `next.config.ts` keeps `allowedDevOrigins: ["192.168.0.58"]`. Without it Next 16 blocks the dev
  server's live connection for the LAN address, React never starts on the phone, and the page shows black.
  The static export ignores it.
- A curve switcher (the prototype's blue pill, `?arc=softer|subtle`) may stay during the build so the
  owner can compare on the phone. It must never render in production.

## Recommendations only (write up for the owner; do not build)

- Desktop: Projects sits below the fold at 1440×900 on first load.
- Desktop About: the links row under the role line, as on phones.
- Phone ASCII project covers: glyphs are ~5.75 px at ~1.4:1, reading as faint static; fewer columns on
  narrow screens.
- `content.json`: PwC entry has no body; Education shows "Secondary High School 2004–2018"; "MSc. Informatik
  - AI" uses a hyphen where an en dash is used elsewhere; About ends on the analytics notice.
- Any further desktop polish findings from the impeccable passes.

## Process the owner asked for

1. Implement from this design with a plan (rewrite properly; prototype code is reference, not a base).
   typescript-lsp where it helps (needs `typescript-language-server` installed globally; ask first),
   otherwise `tsc --noEmit` and lint.
2. impeccable passes, each for its expertise: `adapt` (links on pages, 44 px targets, name as button),
   `typeset` (H1 bridge), `audit` (contrast, line length), `delight` (orca blow), `polish` (everything,
   plus the written desktop recommendations).
3. Verify in Simulator Safari (touch and scroll) and Chrome emulation, phone and desktop, dark and light.
   Then impeccable's finish-reviewer.
4. code-simplifier over the whole repo, last; then lint, build, and recheck both views.
5. Update only the mobile part of `CLAUDE.md`, minimally (it is kept minimal by design).

## Left to the builder

- Exact fade durations and easing between screens.
- Exact pond pace and surge factors within the agreed ranges.
- The dimming falloff's shape and depth, as long as no edge is visible and text stays readable over a
  passing shark.
- How the curve-strength setting is expressed in code, as long as switching is one word.
- How the feeding demonstration picks its moment ("settled") and its spot, within "a few seconds after
  arrival, in open water, once per visit".
- The exact white and opacity of the orca's mist in each theme.
