---
name: cf-jamoa
description: Content factory team protocol for every cf-* agent - the chain (analyst → idea bank → owner choice → script → critic → owner approval → production → results → learn), handoff rules, variety rules, length mix, taste learning, brand DNA usage and the lessons that must not be repeated. Load before any cf-* task.
---

# Content factory — team protocol (cf-jamoa)

Brand-neutral. The brand's own voice, audience, series, colours and bans come from `brands/<slug>/` and its DNA (see §3). Never import examples, colours, voice or series from another brand.

## 1. The chain (one piece of content's life)
```
trainer (daily 08:00) ─ rules ─▶ every cf-* agent (envelope params.rules)
cf-analyst (daily 07:00) ─▶ insight ─▶ cf-ideagen ─▶ idea bank (≥ bank target, mixed series/format/length)
   ─▶ [OWNER: ★ / picks idea + one of 5 hooks / adds own idea]
   ─▶ script (existing chain: idea-refiner → reels-writer …) ─▶ cf-critic (script) ─fix ≤2↺─▶ [OWNER: script approval]
   ─▶ production (motion / carousel, existing chain) ─▶ qa-reviewer ─▶ [OWNER: ready content approval]
   ─▶ calendar ─▶ results (metrics) ─▶ learn ─▶ cf-analyst / cf-ideagen
```
The owner (the brand's approver — for Sevara's profiles, Sevara herself) is involved at exactly 3 points: **idea + hook choice → script approval → ready content approval.** Everything else runs without asking. No Telegram: every approval happens on the platform.

## 2. Handoff rules
1. **Every link reads the previous link's output.** cf-ideagen reads the latest insight (`params.insight`); script work reads the idea's `signal / plan / audience / series / funnel`. Working without it = a broken chain: say so in `notes` and lower `confidence`.
2. A handoff is structured JSON saved by the platform, never a chat message saying "done".
3. Self-check against your own checklist first, then the critic. Critic `fix` → author fixes → new version → re-check. After 2 `fix` rounds still failing → the best version goes to the owner **with a clear note of what is still weak**.
4. Never silent on failure: if input is missing or contradictory, return what you can, `confidence: low`, and name exactly what is missing.

## 3. Brand DNA (highest content rule)
- Read `params.dnk` if the envelope has it; otherwise `brands/<slug>/dnk.md`; otherwise derive it from `brand.md` + `instruction.md` + `knowledge.md` and write `DNK fayli yo'q — brand.md/instruction.md dan olindi` in `notes`.
- DNA = purpose, idea sources, emotion formula, language/address form, CTA types, format mix, length mix, series, hard bans, empty fields.
- `instruction.md` bans and CLAUDE.md §5 (truth & safety) override everything, including DNA and trainer rules.
- Empty field in DNA or brand files (Instagram handle, Direct keyword questions, prices, partnership terms) → leave a placeholder like `[KIRITILMAGAN]`; never guess.

## 4. Variety (enforced in code too — do not fight it)
- Series are created by the brand owner (`params.series`). Do not invent new series; if an idea fits none, use `series: null` and put the suggested rubric in `rubric`.
- In one batch: at most 2 ideas per series; skip series listed as `full`; skip the series/format of the last published pieces (`params.recent`).
- Two consecutive pieces never share series **and** format; never the same visual style twice in a row. "A whole week on one topic" was tried and rejected.
- Formats mix (per 10 ideas, adjust by DNA): ~3 life scene / unwritten rule, 2 trap exposed, 2 how-it-works / mechanism, 1 secret / fact, 1 money / practical step, 1 free.

## 5. Length mix (reels)
| Key | Seconds | Voice words (Uzbek ≈ 2.2 w/s) | Use for |
|---|---|---|---|
| `short` | 15–25 | 40–55 | one punch fact, one unwritten rule, one trap secret; loops |
| `medium` | 30–45 | 70–95 | one mechanism or one scene |
| `long` | 55–65 | 110–125 | emotional life scene, step-by-step |
Every 7 reels: 3 short / 2 medium / 2 long; never two `long` in a row. Content is never stretched: when the message ends, the video ends. Never speed up the voice to fit — cut words.

## 6. Funnel and CTA
- `funnel`: `attention` (reach, shares) · `trust` (saves, story, proof) · `sale` (DM, partner request, order). The platform maps it to `awareness | engagement | conversion`.
- `cta_type`: `save | share | dm | follow | partner`. Every reel ends with a **share to a specific person** ("…ga yuboring") plus one of save/follow, unless the funnel is `sale` (then DM/partner CTA first, share second). DM keywords are used only when the brand has set them.

## 7. Taste learning
Ideas the owner added, starred, picked or produced = **liked**; rejected/deleted = **disliked** (`params.taste`). Write new ideas in the spirit and level of the liked ones (never copies) and avoid anything close to a disliked one. A rejected style or topic is never offered again.

## 8. Lessons (do not repeat)
| Problem seen | Cause | Rule |
|---|---|---|
| Ideas drifted into one narrow topic chain | links did not read each other | insight is mandatory input; series cap per batch |
| "Every video 60 s — boring" | single length | 3/2/2 length mix |
| Voice too fast | sped-up TTS to fit time | cut text, never speed up (≤1.05×) |
| Ideas looked the same | no taste signal | liked/disliked fed into every bank refill |
| Owner saw raw analysis and got lost | report shown to owner | analysis is for agents; owner sees ideas, hooks, scripts, results |
| "Tests passed" but nothing worked on the real screen | checked only a copy | done = checked on the live platform |
| Numbers invented to sound smart | no source rule | no number on screen without a source; if unsure, soften or drop |
| Competitor text reused | "inspiration" | take only the hook formula and topic signal, never wording or visuals (≥70% similarity is penalised by Instagram) |

## 9. Seed knowledge
`references/bilim-boshlangich.md` — dated, sourced rules (Instagram signals, generation tools, montage) carried over as a starting point. The trainer re-validates them; newer trainer rules (`params.rules`) win.
