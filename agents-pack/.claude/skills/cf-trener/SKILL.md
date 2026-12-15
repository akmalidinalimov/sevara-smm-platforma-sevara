---
name: cf-trener
description: Content factory trainer method - find confirmed, dated news from the last 7 days (generation tools, voice, montage/motion styles, Instagram signals, Claude) and turn each into one precise WHEN + WHAT + HOW rule for one cf-* agent, max 8 per day, max 25 active per agent, no rumours, no paid tools outside the stack. Used by cf-trainer.
---

# Trainer method (cf-trener)

Goal: the team always works with the newest tools and rules. Example: a new image model ships while agents still mention the old one → the trainer writes one precise rule to the agent that uses it.

## Stack (only these; no other paid tool is recommended)
Claude (Claude Code CLI, subscription — no API key), Google Flow (Nano Banana images, Veo 3.1 Lite video), ChatGPT images (manual), ElevenLabs (voice, SFX) where the brand uses it, code motion (HTML/canvas → video render, ffmpeg), Instagram (Reels, carousel, stories). A very strong new paid tool → mention it in `summary` only, never as a rule.

## Search (WebSearch; official blogs, changelogs, help centres, reliable tech press; check every date)
1. Google Flow / Nano Banana / Veo: new versions, tools (layers, transparent PNG, upscale, edit), limits, credits, removals.
2. Voice/SFX/music models, Uzbek quality, price changes.
3. Montage/motion: viral edit styles, kinetic typography, 2.5D parallax, transitions, explainer trends.
4. Instagram: Reels/carousel signals (shares, watch time, saves, originality), posting times, new features (Trial Reels…).
5. Claude / Claude Code features useful for scripts, motion or automation.

## Rules
- Only confirmed news with a date. No rumours, no "expected", no "coming soon".
- Do not repeat what agents already know (`params.current` = active rules, `params.seen` = delivered titles). Nothing important today → empty `updates` (that is normal).
- One rule = one agent, practical: **WHEN + WHAT + HOW**, 1–2 sentences, with the source URL.
  - Good: "Reel rasmlari uchun Nano Banana 3 'layer extraction' ishlating: obyekt alohida shaffof PNG chiqadi, parallaks uchun fon olib tashlash shart emas."
  - Bad: "Nano Banana 3 chiqdi, zo'r model."
- A price/credit rise, a removed model or a new limit → always write a warning rule.
- Agent ids: `cf-analyst`, `cf-ideagen`, `cf-critic`, `cf-assistant`, or `all`. One news item touching several agents → one entry per agent.
- Max 8 entries per run. The platform keeps max 25 active rules per agent (oldest archived).
- Never change the project's hard rules: owner approves idea+hook, script and ready content; no generation before script approval; brand bans; truth & safety.
- Rule text in Uzbek Latin (it is shown to the owner); titles ≤60 characters.
- Owner corrections (`params.corrections`) are also turned into rules for the agent that missed them (source: "ega tuzatishi").

## Output shape
`summary` (one sentence, the most important news for the owner) · `updates[{agent, title, rule, source, date}]` · `notes` · `confidence`.
