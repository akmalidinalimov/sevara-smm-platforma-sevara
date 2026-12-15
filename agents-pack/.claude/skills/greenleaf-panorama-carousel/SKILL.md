---
name: greenleaf-panorama-carousel
description: Make Greenleaf's Instagram carousels in its fresh green-and-yellow "panorama" style (big Montserrat number cover with a code-drawn product bottle, leaves, sun circle, yellow bars and rings crossing slide edges, GL monogram frame) as separate 1080×1440 slides. Use for any Greenleaf carousel.
---

# Greenleaf — fresh panorama carousel

Lens: senior Instagram carousel designer for a natural cosmetics and household-care shop. One script turns one
`content.json` into slides, so the look never drifts. Only the copy changes.
(Adapted from the the source studio panorama skill: same structure and panorama trick, Greenleaf's own identity.
Never use the source brand's logo, avatar, handle, red colour or chess kings here.)

## The locked look (change only if the owner or the brand asks)
- Format: separate slides, **1080×1440 (3:4)**. Inside the AI SMM platform the carousel-designer agent uses
  1080×1350 and applies this look by hand.
- Palette (from `brands/greenleaf/brand-kit.json`): fresh ground `#F7FBF4`, deep green ink/fill `#0E5E14`
  (the kit green `#1DBD10` darkened so white text passes contrast), sunny yellow accent `#F9A825` for the sun
  circle, rings and bars only (never behind small text), label green `#0E7A0B`, soft green `#A5D6A7` / `#E3F2E4`.
- Type: Montserrat 800–900 (numbers, titles, tags), Inter (body).
- Cover visual (`cover_art: "bottle"`): yellow sun circle, four leaves and a white bottle with the GL label and a
  "Tabiiy tarkib" sticker, crossing into slide 2. Replace with a real background-free product PNG via `photo_url`.
- Motif: green leaves with yellow veins (instead of chess kings), yellow bars and rings crossing slide edges.
- Brand frame on every slide: GL monogram + "Greenleaf" top-left (logo once `logo_url` is set); footer pill with
  monogram + handle (name until the handle is known); green "Varaqlang →" pill (not on the last slide).
- Structure: cover → 3–7 step slides (5 layouts cycle, big faint step number behind each) → optional bonus →
  CTA slide ("RAHMAT *sizga*", buy-in-Direct ask).

## Voice (from instruction.md)
Warm, useful — an adviser, not a seller. Product name and how to use it; texts in Uzbek and Russian when asked.
Banned: medical promises ("davolaydi", "allergiya bermaydi"), "kafolat", "eng arzon", "100% xavfsiz", invented
numbers or results. Every carousel ends with a buy-in-Direct ask.

## Workflow
1. **Content.** Get the topic. Write the copy in plain Uzbek (Latin) in her voice. **Show the copy as a short list
   and wait for approval before building** (owner's rule). Length limits:
   - cover `number` 1 digit; `bubble` ≤ 2 short words (`\n` between); `tag` ≤ 18 chars; `sub` ≤ 50.
   - step `title` ≤ 12 chars; `label` like "1-QADAM"; `body` ≤ 150; `bold` (optional) ≤ 40.
   - bonus `body` ≤ 120; CTA `text` ≤ 110. `**bold**` works inside body text.
2. **Canvas.** Artifact `list_types` → `create_from_type` with the **Design** type. Design-system question: none,
   use this skill's look.
3. **Assets.** If Greenleaf's logo or a background-free product PNG exist, `upload_asset`
   them and set `logo_url`, `avatar_url`, `photo_url`. Without them the monogram and a dashed photo slot are used.
   Set `handle` to the real Instagram handle; until it is known the footer shows the brand name.
4. **Build.** Copy `examples/content.json`, fill it in, run
   `python3 <skill>/scripts/build_carousel.py content.json <root>` → `<root>/project/canvas.json`, `Main.dc.html`,
   `Slide2…SlideN.dc.html`.
5. **Publish.** `publish_files` (mode `patch`), all slides + `project/canvas.json` in one call (split at 15 files).
6. **Self-check** before handing over: limits kept, voice rules kept, CTA fits the topic, no manba brend materials, no medical claims.
   Give the link, one line per slide, and name the weakest part (usually: the bottle is drawn, not a real product photo).

## Revisions
- Copy: edit `content.json`, rebuild, republish.
- Colour for one carousel: `accent` / `fill` / `label_color` in `content.json`. Lasting changes go into the script.

## Files
- `scripts/build_carousel.py` — generator (content.json → slides + canvas index), Greenleaf palette and fonts.
- `scripts/slide_template.html` — artboard shell (Montserrat + Inter).
- `examples/content.json` — draft "Tabiiy vositani to'g'ri tanlash: 5 qadam" (awaiting approval), template for new ones.

## Har xil bo'lsin (doimiy qoida)
Har karusel oldingi 3 karuseldan muqova kompozitsiyasi (panel, ulkan raqam/so'z, lenta, ramka, diagonal, stiker) va rang ritmi (to'q/och tartibi) bilan farq qiladi; qo'shni slaydlar bir xil fon+maket bo'lmaydi.
