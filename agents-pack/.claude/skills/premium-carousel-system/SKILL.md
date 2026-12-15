---
name: premium-carousel-system
description: Premium composition system for Instagram carousels and posts (1080x1350) - three directions scored before drawing, 8 visual paradigms, 23 layout masters, code-drawn figures, a legibility and anti-slop floor, and a 50-point critique. Use for every carousel/post so no carousel looks plain or repeats; brand carousel skills still lock colours, fonts and motifs.
---

# Premium carousel system

Why carousels came out "oddiy": one layout repeated (title + paragraph on a flat colour), placeholder boxes instead of visuals, tiny or crowded text, no recurring device, no self-critique. This skill fixes each of those. It is a **composition** system: palette, fonts, logo and motifs still come from `brand-kit.json` and the brand's own carousel skill (`sevara-panorama-carousel`, `greenleaf-panorama-carousel`, ...). Where they disagree, the brand skill wins on look, this skill wins on layout, rhythm, legibility and critique.

Read before drawing: `references/floor.md` (non-negotiable rules), then `references/paradigms.md` and `references/layouts.md`. Read `references/figures.md` before drawing any illustration. Score with `references/critique.md` before returning.

## Flow (platform version: no questions, no scripts)

1. **Digest.** One sentence: what should the reader take away? Which parts of the input are hard material (numbers, steps, comparisons, product facts from knowledge.md) and which are padding to drop. One idea per slide, fewest slides that carry it (usually 5-8).
2. **Storyboard table** (put it in `notes`): `| n | role | master | headline | sub | visual (code-drawn / brand photo / product image / [RASM KERAK]) |`. A visual that only the owner can supply (real photo of the expert, real product photo not in products/images) is never faked: write `[RASM KERAK: what and why]` in notes and use a code-drawn or typographic master instead of a placeholder box.
3. **Three directions gate.** Draft three directions on three DIFFERENT paradigms (`paradigms.md`), each = cover idea + the hardest inner slide in one line. Score each 1-5 on: thumbnail pull at 1/3 size, fit to the content, brand fit, difference from the brand's last 3 carousels (history.md). Build the winner. Record all three in `concept.metaphor` / `notes` as `A (chosen) / B / C` so the owner can ask for "B variant" in revision.
4. **Lay out** with masters from `layouts.md`. Rules: cover and ending from their groups; never the same master on two neighbouring slides; the statement master at most once; change scale every slide (giant word -> diagram -> card grid -> bubble); keep ONE recurring device across the set (number badge, thread line, tray, stamp, progress dots).
5. **Draw figures** in inline SVG or CSS from real data/logic (`figures.md`). No empty "image" boxes ever (owner rule: soxta placeholder hech qachon ko'rsatilmasin).
6. **Write copy on the image** short: cover headline 2 lines, 3-7 words; inner headline <= 6 words; card text <= 12 words; body <= 25 words per slide. Spoken, plain Uzbek (or the brand language); shorten copy, never shrink type below the floor.
7. **Self-critique** with `critique.md`: score /50, fix every item under 7/10 and every floor violation, re-score. Return only at >= 40/50 with zero floor violations. Put the score table in `notes` as `critique: 43/50 (hook 9, hierarchy 8, brand 9, variety 8, craft 9)`.

## Output additions (inside the existing schema)
- `concept`: family (paradigm id), metaphor (direction A/B/C one-liners), rhythm (scale/background sequence), slide_variation (master id per slide).
- `notes`: storyboard table, chosen direction and why, cover_composition, color_rhythm, critique score, `[RASM KERAK]` list.

## Precedence
Brand skill look > this skill's composition > the agent's generic design rules. Platform limits always win: 1080x1350, one self-contained HTML per slide, inline CSS, inline SVG allowed, no JS, no external images except brand files.
