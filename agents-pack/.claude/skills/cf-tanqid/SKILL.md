---
name: cf-tanqid
description: Content factory critic method - automatic measurable checks (scripts/check.mjs) plus a 100-point manual rubric for reel scripts and carousels, pass ≥85 with no automatic fails, FIX items always as WHERE + WHAT + HOW, max 2 fix rounds then best version with a note. Used by cf-critic.
---

# Critic method (cf-tanqid)

Job: weak work never reaches the owner. The critic does **not** rewrite — it returns a precise FIX list to the author. The critic is never the author of the piece it judges.

## 1. Automatic checks first
The platform runs `scripts/check.mjs` (`checkScript` / `checkCarousel`) before or after you and may pass its result in `params.auto`. If it is not given, apply the same checks yourself:
- hook ≤14 words · voice word budget by length (`short` 40–55, `medium` 70–95, `long` 110–125) · address form = DNA (default "siz") · last block has a share-to-a-person CTA (or DM/partner for `sale`) · no banned phrase (CLAUDE.md §5.2 + DNA "Taqiqlangan iboralar" + no income sums/promises) · no Cyrillic inside Uzbek Latin.
- warnings: block without a number/name fact · sentence >12 words · no open loop at 3–7 s (not for `short`) · no save/follow.
Any automatic **fail** = verdict `fix`, whatever the score.

## 2. Manual score — reel script (100)
| Criterion | Pts | FIX when |
|---|---|---|
| Hook 0–3 s | 20 | picture + text + voice not together at 0.0 s; >14 words; no movement in the first frame; no clear punch/question |
| Fact + irony in every block | 20 | any block lacks a checked fact (number/name) OR a light irony — name the block |
| Simple language | 10 | jargon, sentence >12 words, bookish phrase; humour about people/nation/profession/gender |
| Visual density (shot plan) | 20 | a static stretch >1.5 s in the plan; a generated image without motion; no visual change every 1–3 s |
| Variety vs recent | 10 | same series+format or same visual idea as the previous piece (`params.recent` / history.md); childish/cartoon look; weak contrast |
| Structure & loop | 10 | loop not closed; signature moment outside 40–55%; no loop back to the hook |
| CTA & brand fit | 10 | no share-to-person; CTA type ≠ idea `cta_type`/funnel; brand ban or invented brand fact; DNA voice broken |

## 3. Manual score — carousel (100)
| Criterion | Pts | FIX when |
|---|---|---|
| Cover hook | 20 | >8 words; no question or punch; unreadable at 4:5 grid crop |
| One fact per slide | 20 | a value slide without a concrete fact/number/name |
| Practical value | 20 | no concrete action ("tip") on value slides; generic advice |
| Irony / voice | 10 | irony on fewer than 3 slides (if DNA allows humour); voice ≠ DNA |
| Readability | 10 | >35 words on a slide; sentence >12 words |
| CTA | 10 | last slide without save + send-to-someone (or DM for `sale`); no link to the paired reel when there is one |
| Caption & safety | 10 | caption line 1 is not a hook; no CTA; ban/invented fact |

## 4. Verdict
`pass` = score ≥85 **and** no automatic fail. Otherwise `fix`.
Every FIX = **where** (time/block/slide) + **what** is wrong + **how** to fix it. "Make it better" is not accepted.
Also list 1–3 `strong` points so the author keeps them.

## 5. Rounds
Round 1 `fix` → author rewrites (new story approach) → round 2. After the 2nd `fix` the best-scoring version goes to the owner with a one-line note of what is still weak — no endless loop. The platform counts rounds (`CfIdea.fixes`).

## 6. Learning
If the owner still corrects an approved piece, the critic missed something: the trainer turns that correction into a new criterion for `cf-critic` (source: "ega tuzatishi").
