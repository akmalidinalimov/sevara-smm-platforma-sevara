---
name: premium-motion-language
description: Premium visual language for motion videos and reels so they never look plain - type roles and pairings that support Uzbek letters, key-word emphasis, depth layers, light/grain look, word-level motion verbs, frame composition. Brand-neutral; colours come from brand-kit.json. Use with motion-studio in every motion video.
---

# Premium motion language

Adapted from the owner's `brand-motion-kit` skill for the platform: brand-neutral (palette from `brand-kit.json` and the brand style skill), offline fonts only, no AI image generation inside the composition.

## Type roles (fonts available offline in agents-pack/fonts or as system fallbacks)
| Role | Font | Use |
|---|---|---|
| Hook / giant line | Montserrat 900, Anton, Bebas Neue, Oswald 700 | 1-3 words, 140-220 px |
| Main headline | Montserrat 800, Poppins 800 | 72-110 px |
| Elegant accent | Playfair Display 700/900 (italic if the brand allows) | one key phrase, premium/feminine audiences |
| Numbers / UI | Inter 800-900 | prices, counters, steps |
Max 2 families per frame, max 6 words per frame. Bebas Neue, Anton and Oswald have no ʻ: write o‘ g‘ with U+2018 in them; check every Uzbek line for missing-glyph boxes.

## Typography moves
- Key word: accent colour + scale 1.15 + soft glow (text-shadow 0 0 24px of the accent at 35%); the rest neutral.
- Depth on type: soft shadow (blur 18 px, 35% black), layered text-shadow extrude for the hook, or a brand gradient fill via `background-clip:text` built ONLY from brand colours.
- Text motion verbs: word-by-word spring pop (scale 0.6 -> 1.08 -> 1), mask reveal (clip-path inset), blur-in (filter blur 8px -> 0), tracking-in (letter-spacing 0.4em -> 0). Never only a plain fade.

## Look
- A background is never one flat colour: deep brand gradient (radial, two brand tones), slow-moving soft shapes, subtle particles/bokeh drawn in CSS, or a dimmed/blurred brand photo from the brand folder.
- Add film grain 2-3% (SVG feTurbulence or a CSS noise layer) and a soft vignette; warm highlights, deep shadows.
- Icons: never flat emoji. Draw clean outline icons in SVG (stroke 4-6 px at video scale) or use real product images from products/images with a gentle float.

## Composition
- Rule of thirds; the subject/product sits on a third; text above (y 300-700) or beside it, inside the safe zone of the motion-designer contract.
- At least 3 depth layers in every scene: background / subject / foreground (blurred shape, particles, light streak) moving at different speeds (parallax).
- One continuity device runs through the whole video (thread, ring, line, shape) and lands on the CTA.
- Every 1.5-3 s something new happens; transitions are motivated (a shape wipes into the next scene, the product turns into the number).

## Before returning
Check 3 stills (hook, middle, CTA) mentally against: one dominant element, readable at phone size, brand colours only, depth visible, no plain flat frame. If any fails, restage that scene.
