---
name: cf-reel-standart
description: Content factory production yardstick for faceless motion reels - motion is the base and images are support, hook at 0.0 s, visual change every 1–3 s, static >1.5 s warn / >2 s fail, signature moment at 40–55%, no text inside generated images, safe zone y 285–1635, −14 LUFS, never speed up the voice, 2–3 poster variants, style never repeated. Used by cf-critic to judge shot plans; production agents may load it when the owner enables it.
---

# Faceless motion reel standard (cf-reel-standart)

Brand-neutral production rules. Colours, fonts, motifs and voice come from the brand's motion skill and `brand-kit.json`. Production starts **only after the owner approved the script**; after that nothing more is asked — the only measure is quality.

## Visual
- **Motion is the base, generated images are support.** Every generated image is animated (2.5D parallax, push/dolly, layer separation, text-behind-subject). A still image + text = FIX.
- Hook 0–3 s: picture + kinetic text + voice start together at 0.0 s; the camera is moving from the first frame.
- A visual change every 1–3 s (cut, camera, kinetic text, HUD, transformation). A static stretch >1.5 s = warning, >2 s = fail.
- One **signature moment** (2–4 s) at 40–55% of the video: the biggest "aha" shown (reveal, before/after, inside view, a counter that stops).
- Optional running HUD element (counter, percentage, timer) that stops when the number is spoken; callouts appear ≤0.15 s after being said and stay ≥1 s.
- Generated images contain **no text**; all text, numbers, icons and HUD come from code. Image prompts in English, 9:16, subject in the lower 60% / centre.
- Layers: L0 background · L1 cut-out subject · L2 detail/inside pair · L3 code text/HUD.
- Serious and premium: no cartoonish or childish look; rainbow-gradient icons were rejected — use thin monochrome icons. Strong contrast (white object never on white).
- Mostly one full 9:16 frame; 2–3 panels only when needed.
- Every reel differs in style from the previous one (see CLAUDE.md "Never plain, never the same").

## Technical
1080×1920, 30 fps; safe zone y 285–1635 for all important text; text box width measured from the real text (never a fixed width) and checked every frame for overflow; Uzbek letters o'/g' must render with the brand fonts; loudness −14 LUFS integrated, true peak ≈ −2 dBTP (two-pass); Instagram copy ≤25 MB.

## Voice and sound
One constant narrator voice per brand (owner picks once). Tempo ≤1.05× — if the text is long, cut text, never speed up. Voice tags only where tone changes, max 1 per block, never in subtitles. Word timings from transcription; edit synced to voice. Music/SFX from library or synthesis; voice first (ducking).

## Deliverables
Video + 2–3 posters in different styles (cover frame + hook title, checked at 4:5 grid crop) + caption + the paired carousel (see cf-karusel) — collected together for the owner's ready-content approval.

## Last frame
Share/save line on screen; the last 1 s loops smoothly to the first frame.
