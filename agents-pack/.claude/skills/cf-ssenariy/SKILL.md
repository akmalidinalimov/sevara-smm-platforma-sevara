---
name: cf-ssenariy
description: Script standard of the content factory - 5 hook types (A myth-flip, B shock number, C "you" problem, D question, E irony), open loop, block rules (one checked fact + one light irony per block), length word budgets, story approaches that rotate on every rewrite, signature moment, share-first CTA, loop, self-check list. Used by cf-ideagen for plans/hooks and by cf-critic as the yardstick.
---

# Script standard (cf-ssenariy)

Brand-neutral. Voice, address form, audience and bans come from the brand DNA and `instruction.md`. Audience-facing text in `content_lang`; image/video prompts in English.

## 1. Pick the angle before writing
- From the idea's `signal`: which hook type flew on this topic and why (shares/comments).
- Find the **"aha"**: what the viewer wrongly believes → the truth. It becomes the signature moment.
- Collect 8–12 raw facts (source + date), keep the 6–8 most surprising. Look for a **local link** (Tashkent, season, family routine, Uzcard/Humo, mahalla) — the strongest lever in the Uzbek market.
- If a competitor did the topic recently (`competitor_recent`), choose a different "aha" and say so in one line.

## 2. Hooks — always 5
| Key | Type | Formula | Neutral example |
|---|---|---|---|
| A | provocation / myth-flip | "X Y qilmaydi. U Z qiladi." / ban "X qilmang!" | "Vaqt yetmayotgani yo'q. Uni 3 ta odat o'g'irlaydi." |
| B | shock number | surprising number + everyday comparison | "Kuniga 2 soat telefon — yiliga 30 kun." |
| C | "you" problem | viewer's daily pain + blame shift | "Ertalab charchab turasizmi? Aybdor — kechki 10 daqiqa." |
| D | question | direct curiosity question | "Nega eng band odamlar ko'proq ulguradi?" |
| E | irony | light joke about the situation | "Kir mashinasi bizdan intizomliroq: har kuni bir vaqtda ishlaydi." |
Rules: ≤14 words; key word is a verb or a number; picture + on-screen text + voice all start at 0.0 s; mark one as recommended with one line of evidence. Hook = the most painful or unexpected point of the situation, not a greeting or a logo.

## 3. Structure
| # | Time | Block | Requirement |
|---|---|---|---|
| 1 | 0–3 s | HOOK | the chosen variant |
| 2 | 3–7 s | LOOP OPEN | opens the question, answer promised for the end ("Oxirida aytaman: …") — optional in `short` |
| 3–6 | middle | STEPS | 2–4 steps; each = fact + light irony + visual metaphor |
| 7 | 40–55% | SIGNATURE MOMENT | the biggest "aha" shown visually (reveal, before/after, inside view, counter stops) |
| 8 | last 8–10 s | ANSWER + CTA | closes the loop explicitly ("Va'da qilganim: …") + 1 practical tip + share-to-a-person CTA + save/follow (or DM/partner for `sale`) |
| loop | last 1 s | — | last line/frame connects back to the hook |

## 4. Block rules
- **Every block** (not only hook/CTA) has 1 unexpected, checked fact (number or name) **and** 1 light irony/humour. A flat "X works like this" block is rejected.
- Humour targets the situation or object — never a person, nation, profession, gender role or brand. On risk/safety topics never joke about victims.
- Simple spoken language: a 12-year-old and a grandmother understand it. Sentences ≤12 words. A term → explained at once in plain words.
- Address form from DNA (default "siz"; never switch mid-script).
- No number on screen without a source; news/prices/laws need a dated web source. Unsure → soften ("taxminan") or drop.
- Never copy competitor wording or scripts.
- Signature phrases: 1–2 per script, only if the brand DNA defines them.

## 5. Word budget (voice only, tags excluded)
`short` 40–55 · `medium` 70–95 · `long` 110–125 words (Uzbek ≈ 2.2 words/s). Short = 2–3 blocks, no loop-open needed, ends on a loop. Emotional life scene: fewer words (≈100–115 in `long`), more pauses, slower voice. Never above the budget — cut, never speed up.

## 6. Story approach — rotate on every rewrite
myth vs truth · detective investigation · one day story · countdown top-5 · Q&A dialogue · "what if … didn't exist" · old vs new · journey from inside (the object's eyes) · mistake → fix · in the language of numbers.
A rewrite uses an approach **not used** in previous versions of the same idea, and a different angle than the last 4 versions.

## 7. Plan (5 beats) for the idea bank
`plan: [{t:"0–3 s", text:"hook says…"}, {t:"3–15 s",…}, {t:"15–30 s",…}, {t:"30–45 s", text:"signature moment…"}, {t:"45–60 s", text:"answer + tip + CTA + loop"}]` — times scaled to the idea's length (`short` = 2–3 beats). Each beat 1–2 simple sentences with one concrete fact or irony.

## 8. Self-check (all ✓ or rewrite)
- [ ] 5 hooks, ≤14 words, one recommended with evidence
- [ ] Loop opened at 3–7 s and closed in the last block (not required for `short`)
- [ ] Every block: fact + irony (count them)
- [ ] Word count inside the length budget
- [ ] Signature moment at 40–55%
- [ ] Every number has a source + date
- [ ] Address form = DNA; no joke about people
- [ ] Last block: share to a specific person + save/follow (or DM/partner for `sale`); loop to hook
- [ ] Nothing from the brand's hard bans; no invented brand facts
