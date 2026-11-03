# Desktop and content recommendations (for approval)

From the impeccable baseline critique and the polish pass after the phone redesign (2026-11-03). The redesign
deliberately left these out: each would change the desktop layout, the project covers or the content, which the
owner approves separately. None of them is built.

## Desktop

1. **Projects sits below the fold at 1440×900.** The home arc shows About, Education and Experience on first
   load; Projects, the section a hiring manager most wants, needs a scroll step to appear.
   *Suggestion:* tighten the desktop step (`26vh`) slightly at heights ≤ 900 px, or start the arc one item lower,
   so all four sections show on first load.
2. **The links row under About's role line.** Phones now show `email / linkedin / github / resume` directly
   under the role; desktop About still relies on the corner links.
   *Suggestion:* render the same row on desktop About too (drop the `md:hidden` on the under-role `PageLinks`).
3. **The orca in light mode.** It is still the darkest shape in the pond after the name, and pulls the eye.
   *Suggestion:* lift its black about 15% in light mode only (`species.ts`), keeping it the darkest shark.
4. **The pond counter** ("7 sharks / 0 food") is unexplained chrome on the home screen.
   *Suggestion:* show it only after the first feed, or drop it.

## Phone (not part of the redesign's scope)

5. **ASCII project covers on phones.** Glyphs render at about 5.75 px, so the covers read as faint static.
   *Suggestion:* fewer columns below `md`, so each glyph is ~9 px.

## Content (`content.json`)

6. The PwC experience entry has no body.
7. Education shows "Secondary High School 2004–2018", a 14-year span.
8. "MSc. Informatik - AI" uses a hyphen where the rest of the site uses an en dash.
9. Body copy leans on em dashes (17 on the Projects page); consider commas or full stops in places.
10. About's Machine Learning card leaves "commerce." alone on its last line at some widths
    ("e-commerce" breaks at its hyphen); a non-breaking hyphen keeps the word together.
