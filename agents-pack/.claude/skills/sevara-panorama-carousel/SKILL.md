---
name: sevara-panorama-carousel
description: Make Sevara Shuhratbekovna's Instagram carousels in her navy-and-gold editorial "panorama" style (big serif number cover, navy arches, gold bars and rings crossing slide edges, SS monogram frame) as separate 1080×1440 slides. Use for any Sevara carousel: "Sevara karusel", "qadam/ro'yxat/qoida karuseli", "shu brend uchun karusel".
---

# Sevara Shuhratbekovna — editorial panorama carousel

Lens: senior Instagram carousel designer for an SMM agency founder's personal brand. Every carousel is built
by one script from one `content.json`, so the look never drifts. Only the copy changes.
(Adapted from the the source studio panorama skill: same structure and panorama trick, Sevara's own identity.
Never use the source brand's logo, avatar, handle, red colour or chess kings here.)

## The locked look (change only if the owner or Sevara asks)
- Format: separate slides, **1080×1440 (3:4)**. Inside the AI SMM platform the carousel-designer agent uses
  the platform's 1080×1350 and applies this look by hand.
- Palette (from `brands/sevara-shuhratbekovna/brand-kit.json`): cream ground `#FBF8F3`, navy ink/fill `#1F2A44`,
  gold accent `#C9A227` for rings, bars and lines only (never as a text background: white on gold fails contrast),
  dark gold `#8A6A10` for small labels and the script word, beige `#E8C9A0`/`#EFE6D8` for soft lines.
- Type: Playfair Display (numbers, titles, tags in italic, "sizga"), Montserrat (body, labels, handle).
- Panorama: the cover photo, the navy arches, the gold bars and the rings cross slide edges and are drawn on both
  neighbouring slides, so the set joins up when swiped. Never break this.
- Brand frame on **every** slide: SS monogram + "Sevara Shuhratbekovna" top-left (or her logo once `logo_url` is set);
  footer bottom-left = round avatar (monogram until a photo exists) + handle; navy "Varaqlang →" pill bottom-right
  (not on the last slide).
- Structure: cover (big number + bubble + navy tag + photo slot) → 3–7 step slides (5 layouts cycle) →
  optional bonus slide → CTA slide ("RAHMAT *sizga*", avatar, handle, "SMM agentlik rahbari", save + Direct ask).

## Voice (from instruction.md)
"Siz" form; expert, confident, warm; practical tips for business owners; personal experience and cases.
Emoji: none or almost none. No "1 oyda millioner" promises, no invented numbers, no client names or figures without
permission. Every carousel ends with a save or Direct ask. Hashtags for the caption: #sevarasmm #smmtoshkent.

## Workflow
1. **Content.** Get the topic. Write the copy in plain Uzbek (Latin) in her voice. **Show the copy as a short list
   and wait for approval before building** (owner's rule). Length limits:
   - cover `number` 1 digit; `bubble` ≤ 2 short words (`\n` between); `tag` ≤ 18 chars; `sub` ≤ 50.
   - step `title` ≤ 12 chars; `label` like "1-QADAM"; `body` ≤ 150; `bold` (optional) ≤ 40.
   - bonus `body` ≤ 120; CTA `text` ≤ 110. `**bold**` works inside body text.
2. **Canvas.** Artifact `list_types` → `create_from_type` with the **Design** type. Design-system question: none,
   use this skill's look.
3. **Assets.** If Sevara's logo, avatar (square face crop) or a background-free PNG for the cover exist, `upload_asset`
   them and set `logo_url`, `avatar_url`, `photo_url`. Without them the monogram and a dashed photo slot are used.
   Set `handle` to her real Instagram handle; until it is known the footer shows her name.
4. **Build.** Copy `examples/content.json`, fill it in, run
   `python3 <skill>/scripts/build_carousel.py content.json <root>` → `<root>/project/canvas.json`, `Main.dc.html`,
   `Slide2…SlideN.dc.html`.
5. **Publish.** `publish_files` (mode `patch`), all slides + `project/canvas.json` in one call (split at 15 files).
6. **Self-check** before handing over: limits kept, voice rules kept, CTA fits the topic, no manba brend materials.
   Give the link, one line per slide, and name the weakest part (usually the empty photo slot).

## Revisions
- Copy: edit `content.json`, rebuild, republish.
- Colour for one carousel: `accent` / `fill` / `label_color` in `content.json`. Lasting changes go into the script.

## Files
- `scripts/build_carousel.py` — generator (content.json → slides + canvas index), Sevara palette and fonts.
- `scripts/slide_template.html` — artboard shell (Playfair Display + Montserrat).
- `examples/content.json` — draft "Instagram sotishi uchun 5 qadam" (awaiting approval), template for new ones.

## Har xil bo'lsin (doimiy qoida)
Har karusel oldingi 3 karuseldan muqova kompozitsiyasi (panel, ulkan raqam/so'z, lenta, ramka, diagonal, stiker) va rang ritmi (to'q/och tartibi) bilan farq qiladi; qo'shni slaydlar bir xil fon+maket bo'lmaydi.
