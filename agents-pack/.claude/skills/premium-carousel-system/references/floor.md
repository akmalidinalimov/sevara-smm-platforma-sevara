# Floor - never waived (canvas 1080x1350)

## Legibility (the feed shows the cover at ~1/3 width)
- Cover headline >= 96 px, max 2 lines; a big number on a cover >= 180 px. High-contrast serif (Playfair, Bodoni-like) numerals under 100 px break on phones - use the sans for small numbers.
- Inner headline 64-88 px. Body >= 36 px. Labels, captions, counters >= 28 px. Nothing smaller. Max 3 type sizes per slide (giant display number counts as one).
- Headline line breaks by hand (`<br>`): no orphan word on the last line, no line much shorter than the rest.
- Contrast >= 4.5:1 for body, >= 3:1 for 64 px+. Text never sits on a busy part of an image without a solid or gradient scrim.
- Safe zone: 80 px sides/top; bottom 140 px free of key text; slide counter/handle never collides with bottom cards (check the last slide especially).
- Uzbek: o' g' written with U+02BB or U+2018 that the chosen font actually has; no broken glyph boxes.

## Anti-slop (looks generated -> forbidden)
- Colours and fonts only through CSS variables declared once in `:root` from brand-kit.json. No literal hex past that block.
- No purple-to-blue gradient, no navy + neon glow, no glassmorphism blobs unless the brand kit says so.
- No emoji as icons. Icons are drawn: 2.5 px stroke, round caps, outline only, one grid (see figures.md).
- No card inside a card. No rounded card with a coloured left border. No drop shadows stacked on everything - one shadow system for the set.
- No placeholder boxes, dashed "image here" areas, lorem text, fake browser chrome with fake URLs.
- No invented metrics, testimonials, client logos, "1000+ mijoz", ratings, before/after results. Numbers only from knowledge.md; otherwise instructive numbers (3 steps, 5 minutes) or `[NARX]`.
- One accent use per slide: the accent colour marks the single thing the eye must hit first. Everything else is neutral brand tones.
- No two neighbouring slides with the same background + master. No set where every slide is "headline + paragraph".
- No text cropped by the canvas (images and objects may bleed, text never).

## Composition
- Every slide has ONE dominant element (giant word, number, object, figure, bubble) taking >= 35% of the canvas.
- Generous, deliberate space: 24 px gaps between cards, 48-64 px between groups, everything snapped to an 8 px grid.
- At least one slide in the set breaks the frame (object or line crossing the edge / seam) - it creates swipe pull.
- The cover never contains a table of contents.
- Fill the canvas: no empty horizontal band taller than 25% of the slide (270 px) between content and the footer. If content is short, scale the dominant element up, add a figure, or move to a bigger master - never leave a dead lower half.
- Body copy inside cards is >= 36 px; 28 px is only for labels/tags/counters. If a card needs 28 px body to fit, cut words or split the slide.
