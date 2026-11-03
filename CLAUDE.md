# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

> The line above is load-bearing: **Next.js 16 in this repo has breaking changes vs. training data.** Read `node_modules/next/dist/docs/` before writing Next.js code.

## Commands

```bash
npm run dev     # local dev server (Turbopack) — http://localhost:3000
npm run build   # static export → ./out  (this is what CI deploys)
npm run lint    # eslint (flat config, eslint-config-next)
```

Testing on a phone: `npx next dev -H 0.0.0.0` and open the Mac's LAN address. If the page stays black, that address is missing from `allowedDevOrigins` (`next.config.ts`): Next 16 blocks the dev connection for other origins and the page never hydrates.

There is no test suite. `npm start` is unused — the site is a **static export**, not a running server.

Tailwind v4 quirk: newly added spacing/utility classes sometimes don't take effect until the dev server is restarted. The codebase works around this by using **inline `style={{ ... }}`** for spacing that needs to be reliable (see `SectionPanel.tsx`, `HeroName.tsx`). Follow that pattern rather than fighting the class cache.

## Architecture

Single-page portfolio modelled on anshulchahar.com. Everything renders from one route (`app/page.tsx`) — there is no routing; "pages" are full-screen overlay modals. Stack: Next 16 App Router + React 19 + Tailwind v4 + Framer Motion + a hand-rolled canvas animation + pdf.js (`pdfjs-dist`) for PDF thumbnails.

### Component map

- `app/page.tsx` — renders `components/ArcSite.tsx`, the sole state orchestrator (see below).
- `components/useArcScroll.ts` — the scroll engine: wheel, trackpad, touch and keys move one position along the arc (see "Scrolling").
- `components/arc-motion.ts` — where every arc item sits at any position along the arc, shared by both arc components.
- `app/layout.tsx` — loads the three `next/font` faces; `globals.css` maps them to Tailwind `font-*` utilities and defines the shared overlay/atmosphere classes.
- `components/ArcNav.tsx` / `components/MobileLayout.tsx` — the arc, rendered twice (desktop / mobile); keep them in sync.
- `components/HeroName.tsx` — the name block; **is the home button**.
- `components/SectionPanel.tsx` — detail overlay for `education` / `skills` and every `exp-*` / `proj-*` entry (renders project `highlights`, `stack`, `pdfs`, `entries`).
- `components/AboutModal.tsx` — the About overlay, incl. the circular portrait.
- `components/PdfCard.tsx` — reusable PDF preview card (first-page thumbnail → opens in a new tab). Used by `SectionPanel`; generic enough for a future résumé viewer.
- `components/DotCanvas.tsx` — background constellation. `components/SocialLinks.tsx` — the under-name links.
- `lib/content.ts` — the typed loader for `content.json` (the only data source).
- `public/` — static assets served at the site root **and committed to git** (deployed via Pages): PDFs (`thesis.pdf`, …), `portrait.jpg`, `CNAME`, `.nojekyll`, `resume.pdf` (when added).

### Content is data-driven (single source of truth)

**All editable copy lives in `content.json` at the repo root** — identity, social links, section labels, education, skills, experience, projects, about. That's the only file to touch for content changes. `lib/content.ts` is a thin typed loader that imports the JSON, attaches derived arc `slug`s (`exp-0`, `proj-0`, …) by list position, exposes `sectionLabel(id)`, and is what every component imports from. Components hold layout/animation only — no hard-coded copy. Section behaviour is keyed off the structural `id` (`about`/`education`/`experience`/`projects`/`skills`); the `label` is display-only and renaming it updates both the nav link and that section's panel heading. Don't re-introduce content constants into components.

**How to update content (`content.json`):**

- It's strict JSON: double-quote every key/string, comma between items, **no trailing comma** on the last item, no comments. A mistake surfaces as a build/dev-overlay error, not silently. `npm run dev` hot-reloads on save (usually a full refresh, which resets the view to the top level — expected).
- **Add / remove / reorder** experience or project entries by editing those arrays; slugs (`exp-N`/`proj-N`) renumber automatically, and the arc, scrolling, and detail page all follow.
- **Rename a section:** change its `label` in `sections` (leave `id` — it's structural). Updates the nav link *and* that section's panel heading.
- **About portrait:** `about.portrait` is a path under `public/` (e.g. `/portrait.jpg`) shown as a circular avatar in the About header (`AboutModal`); omit/empty to hide it. Drop the new image in `public/` first. The live site sits behind Cloudflare with `max-age=14400`, so **replacing an image in place is not enough** — a hard reload can still serve the old one for hours. Bump the version query on the path (`/portrait.jpg?v=3`) so the URL itself changes. The file itself is **pre-cropped square** with the face centred and headroom above it, so reframing means re-cropping the image (`sips -c S S --cropOffset Y X`), not nudging `objectPosition`. The blend (rim feather + bottom mask that fades the torso into negative space, the vignette, the photo filter) lives in `AboutModal.tsx` — `PORTRAIT_MASK` and the vignette gradient, not in content. `about.bio` and `about.languages` complete that section.
- **Skills** is a list of `{ label, items[] }` categories rendered in order, each a row of pills — reorder the array (and items) to reflect importance. Labels are free text.
- **Optional fields are hidden when absent/empty:** experience `highlights`, project `description`/`highlights`/`period`/`stack`/`link`/`pdfs`. Delete the line to omit it.
- **Project bodies: `description` (one paragraph) OR `highlights` (multiple paragraphs).** Like an experience entry, a project's `highlights` is an array of strings rendered as **arrow (→) bullets** — one per paragraph; use it when a project needs more than a single line. `description` and `highlights` can coexist (description reads as a lead-in above the bullets). See the Identity Resolution project for the shape.
- **A project can attach 1–2 PDFs** via a `pdfs` array (PDFs only on projects). Each is `{ file, label, thumbnail? }`: `file` is a path under `public/` (e.g. `/thesis.pdf`); the card auto-renders the PDF's **first page** as the thumbnail (client-side, via pdf.js) — supply `thumbnail` (an image path under `public/`) only to override that. Clicking opens the PDF in a **new tab** (browser viewer / save), never a forced download. Until the `file` exists in `public/`, the card shows a clean document-glyph fallback. The card (`components/PdfCard.tsx`) is generic and reusable — e.g. for a future résumé viewer.
- **A project can be a single write-up OR a sub-entry list.** For a list (e.g. Kaggle), give the project an `entries` array; each entry is `{ name, accuracy?, description?, links? }` where `accuracy` renders in the small "period"-style font (use it for a score/metric, not a date) and `links` are named: `{ label, href }`. A project with `entries` typically omits `period`/`stack`/`link`. See the Kaggle Challenges project for the shape.

### State + the two-level arc (`ArcSite.tsx`)

`components/ArcSite.tsx` is the sole orchestrator and owns all state:

- `arcView` (`"sections"` | `"experience"` | `"projects"`) — what the arc lists. **Defaults to `sections`** (the home/top level).
- `activeIndex` — the item the arc rests on (from `useArcScroll`, which also owns `pos`, the arc's live position).
- `openSection` / `aboutOpen` — which overlay (if any) is open.

The theme (`components/theme.ts`, set before first paint by the inline script in `app/layout.tsx`) is **dark by default**; only choosing light with the toggle (stored in `localStorage`) changes it; the OS setting is ignored. `useTheme` also repaints the browser toolbar (`theme-color`).

The arc is a **two-level hierarchy**, not a flat list:

- **Top level (`arcView === "sections"`):** the arc lists the five sections themselves (`SECTIONS_ARC`, derived from `sections` in content; each item's `slug` is the section `id`).
- **Leaf sections** — `about` (→ `AboutModal`), `education` / `skills` (→ `SectionPanel`) — clicking opens their page directly.
- **Branch sections** — `experience` / `projects` (the `BRANCHES` set) — clicking *drills* the arc into that branch's entries (`EXPERIENCE_ARC` / `PROJECTS_ARC`, derived from content; `slug`s are `exp-N` / `proj-N`). Clicking an entry then opens its detail page.

Routing helpers: `openSectionId(id)` is the single dispatcher (modal vs page vs drill-in); `handleArcClick` interprets a click by current level; `handleNavigate` is the under-name nav (only shown when drilled in); `handleHome` returns to `sections` and restores `drilledFromIndex` (the section you drilled from) so home doesn't snap to the first item. **The name (`HeroName`/`MobileLayout`) is the home button** — clicking it calls `handleHome`; `Escape` does the same from a branch.

### The arc is rendered twice

The same `currentItems` + scroll position drive two presentational components that are mutually exclusive by breakpoint:

- `components/ArcNav.tsx` — desktop, `hidden md:flex`, right-aligned big titles.
- `components/MobileLayout.tsx` — `md:hidden`, the phone: right-aligned titles on a gentle curve (hub off the right edge), the name and links bottom-left as on desktop. Curve strength is the one-word `CURVE` preset (`softer` | `subtle`, values in `CURVES`, `arc-motion.ts`); in dev, `?curve=` overrides it. Each title's tap area hugs the word (≥44px, `.arc-hit`), so taps beside it feed the pond. Phone pages end with the links row too (`pages/PageLinks.tsx`).

Both draw every item from **`pos`**, a Framer `MotionValue` that holds a position along the arc which can fall *between* items (`1.4` = 40% of the way from the second item to the third), so the arc follows a finger or a trackpad continuously. The layout maths is shared in **`components/arc-motion.ts`** (`placeAt`); each component only supplies its geometry. **If you touch one component, mirror it in the other.**

- **Items are drawn at the active size and scaled down** (transform `scale`) with their distance from the active one, so they grow and shrink smoothly mid-scroll. Each is measured once at that size (refs + `ResizeObserver`). Text brightness follows `--arc-dim` (0 active → 1 a step away), a CSS variable set every frame; the colours themselves live in `globals.css` (`.arc-title`, `.arc-subtitle`, `--arc-fade`).
- **Variable anchor:** the active item's anchor drifts from above-centre (first item) to below-centre (last item), so the cascade fills the viewport instead of stranding half of it empty.
- **Height-aware, even spacing (overlap prevention):** neighbours are laid out edge to edge with the **same gap** between every pair (the step less a typical item's height, never below `GAP`). A tall item (wrapped title + company line) pushes its neighbours out instead of overlapping them, and the big active title doesn't crowd the ones beside it.
- **Between two items**, every item glides from its place in one resting layout to its place in the next; past either end the end's layout moves on (rubber band or spring overshoot).
- **Desktop on a tall window** (portrait tablet): titles size by the window's height (`TALL`) and the step is capped at `STEP_PER_TITLE` × the active title's height, so a tall screen doesn't strand small titles a third of a screen apart. On landscape windows the 26vh step is the smaller, so laptops and monitors are unaffected.
- **Mobile geometry** is in fractions of the zone above the name (`STEP`, `FIRST_AT`, `LAST_AT`): the anchor's drift is smaller than the step, so a drag visibly moves the list with the finger while all four sections stay in the zone, the far ends fading at its edges.

Each component reports how far its items move for one step (`onTravel`); the scroll engine measures drags against it.

`ArcNav`'s full-screen container is `pointer-events-none` with `pointer-events-auto` re-enabled on each arc button — otherwise it sits above the name (`z-30` vs `z-10`) and silently swallows clicks meant for the home button.

### Scrolling (`components/useArcScroll.ts`)

This is the heart of the site's feel. **There is no native page scroll** (`body { overflow: hidden }`). Every input moves `pos`; when an input lets go, a **spring** (`SPRING`, slightly underdamped for a small bounce) carries it to a whole item. Listeners are bound once on `window`; all per-gesture state lives in their closure, so nothing resets mid-gesture. All inputs pass through while a page is open (`enabled`).

- **Touch:** the arc follows the finger directly (`MIN_TOUCH` of the screen's height per item, at least). On release, the speed over the last `SPEED_WINDOW` carries it on (`CARRY`) to the nearest item; a flick (`FLICK` px/s) never lands back where the drag began, so even a short quick flick moves one item; a casual swipe moves one, a long or hard one more. A finger held still before lifting (`STILL`) has no flick. Taps (under `SLOP`) never move it, and a tap that catches the arc mid-glide finishes the glide. Past either end the arc stretches like iOS's rubber band (`STRETCH`).
- **Trackpad:** a gesture's events drag the arc 1:1, like scrolling a page. The fingers lifting is detected by the **inertia** the system then sends: Chrome 151+ marks it (`WheelEvent.momentum`, trusted once one event has been seen marked); elsewhere (Safari, Firefox) by a **spike** (one event far bigger than the fingers' last few) or a steady **fade** (falling deltas). There the arc springs to an item — at most one past where the fingers left it — and ignores the rest of the inertia (**coast**). A new swipe during the coast is caught when deltas grow again or turn back. A drag that just stops settles after `SETTLE_GAP`. Per-event deltas are capped (`MAX_DELTA`); a graze under `WHEEL_FLICK_MIN` goes nowhere.
- **Mouse wheel:** every notch is one item, however small its delta (a slow notch on a Mac is only 4px). Chrome/Edge are recognised by the legacy `wheelDeltaY` (whole multiples of 120, unlike a trackpad's −3×`deltaY`), Firefox by `deltaMode` (read **before** `deltaY`, or Firefox reports pixels). Safari can't be told apart (its legacy value is −3×`deltaY` cut to a whole number for every device, so it's compared loosely), so a gesture whose first event stands alone for `NOTCH_WAIT` is taken as a notch. Smooth-scrolling and free-spinning wheels (e.g. Logitech MX) look like a trackpad on a Mac: clicks are lone ~13px events (notches), a spin is seconds of 100–900px events, dragged like a trackpad.
- **Ignored:** pinch-zoom (`ctrlKey` wheel), sideways swipes, inertia left over from scrolling a page that has since closed.
- **Keys:** arrows and Page Up/Down step one, Home/End jump to the ends, `Enter`/`Space` open the active item (in `ArcSite`), `Escape` closes a page. Keyboard focus on an item brings it to the front.
- A step against either end **bumps** the arc past it and back. A wheel/trackpad drag pushed more than `PUSH_PAST` past an end springs back at once, and the rest of that push is ignored until it turns back or pauses for `WALL_GAP` (a spinning wheel would otherwise hold the arc stretched against the end for seconds). With `prefers-reduced-motion`, the spring never overshoots and there is no bump.
- The pond **surges** whenever the arc crosses onto another item (`onStep`).
- The home view sets `touch-action: none` on the whole site (`ArcSite`), so the browser never pans, zooms or pulls-to-refresh under a drag; with a page open, touch scrolls the page.

### Overlays

`AboutModal.tsx` and `SectionPanel.tsx` are full-screen `modal-overlay` (dark, blurred) layers. `AboutModal` shows the bio, the circular `about.portrait`, education, contact and languages. `SectionPanel` is a router-by-string: `education`/`skills` render their own content components; `exp-*`/`proj-*` slugs render `ExperienceEntryContent`/`ProjectEntryContent`, which look the entry up by `slug` in the content arrays. `ProjectEntryContent` renders, in order: `description` lead-in, `highlights` arrow-bullets, `period`, `stack` pills, `link`, `pdfs` cards (`PdfCard`), then `entries` sub-items. All their data comes from `content.json` via `lib/content.ts` (see "Content is data-driven" above). Both overlays share the `.detail-page` (top/left/right/bottom buffer) and `.detail-close` (X parked inside the top buffer) classes from `globals.css`, so long, wrapping titles never collide with the close button — reuse those classes for any new detail page.

**PDF thumbnails (`PdfCard.tsx`).** Client-only: dynamically imports `pdfjs-dist`, renders page 1 to a canvas → data-URL, displayed in a uniform 16:9 circle-free card (portrait pages crop to their top). The pdf.js **worker** is referenced via `new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url)`, which the bundler emits into the static export (`out/_next/static/media/…`) — so it works on Pages with no extra config. A `thumbnail` field overrides the auto-render; a missing file falls back to a document glyph.

### Background animation (`DotCanvas.tsx`)

Self-contained canvas constellation, `pointer-events-none z-0`. Nodes have a permanent slow **drift** (flips on wall bounce) plus a temporary **repel** force from the cursor that decays each frame (`REPEL_DECAY`). ~1/3 are larger "hub" nodes. Connection lines drawn between nearby nodes with quadratic alpha falloff. Pure refs/rAF, no React state — don't convert it.

## Deployment

Push to `main` → `.github/workflows/deploy.yml` builds the static export and publishes to GitHub Pages. Custom domain `ritvikmaini.com` is preserved via `public/CNAME` (+ `public/.nojekyll`). Pages is configured for **workflow** build type (not the legacy branch source) — don't revert it. `next.config.ts` must keep `output: "export"`, `trailingSlash: true`, `images.unoptimized: true` for the export to work.

## Known placeholders

All fixable by editing `content.json` (or dropping a file in `public/`):

- `public/resume.pdf` does not exist yet (`profile.links.resume` points to it). When you add it, the `PdfCard` component is ready to preview it if you want a thumbnail instead of the raw link.
- `about.bio` is short placeholder text.
- Remaining `TODO` bodies: the TB International experience entry, and the `accuracy`/`description` on most Kaggle challenge entries (their names + repo links are real). The project write-ups and the Bavest experience are filled in. Empty optional fields are hidden in the UI.
- Nav links `ritvikmaini.com/linkedin` and `/github` are external redirect paths — they 404 if hit on the static site itself.
