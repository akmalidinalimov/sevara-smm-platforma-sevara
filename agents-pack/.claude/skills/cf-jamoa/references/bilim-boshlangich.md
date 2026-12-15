# Seed knowledge (brand-neutral, as of 2026-12-11)

Carried over from a working content team's trainer files. Each line: date · rule · source. The trainer (cf-trainer) re-checks these; a newer rule in `params.rules` overrides a line here. Model/tool names change fast — if a line names a tool that the trainer marked as removed, ignore the line.

## All agents
- 2026-12-10 · **Shares (DM sends) are the strongest Reels signal.** Every script needs one concrete reason to send it to a friend (a familiar situation or a debate question); the share CTA comes before the save CTA. (https://www.socialpilot.co/blog/instagram-reels-algorithm)
- 2026-12-10 · **Completion beats length.** 55–65 s works only with a hook and a re-hook (question, number, light irony) every 8–10 s; otherwise viewers drop in the middle. (same source)
- 2026-12-10 · **Originality penalty.** Reusing another creator's visual/voice/text at ≥70% similarity cuts non-follower reach for up to 30 days. Use own generated images and code graphics only. (same source)

## cf-analyst (trend / insight)
- 2026-12-10 · Rate outliers by **shares**, not only views: share rate (shares / views) ≥ 1% means the topic is a priority. (same source)
- 2026-12-10 · Insight must cover at least 8 different series/rubrics or audiences; never a "whole week on one topic".
- 2026-12-10 · Own-profile KPIs first: shares/reach and average watch %; likes are secondary. (same source)
- 2026-12-10 · After 1,000+ followers, test a new style first as a **Trial Reel**. (same source)

## cf-ideagen
- 2026-12-10 · Every idea has `signal` = which insight line it relies on; ideas without evidence get `signal: "taxmin"`.
- 2026-12-10 · Mix formats in every batch (≥4 different formats) and lengths (~40% short, 30% medium, 30% long).

## cf-critic
- 2026-12-10 · Check word budget by length (short 40–55, medium 70–95, long 110–125). Wrong address form ("sen" when the brand says "siz") and missing share CTA are automatic FIX.
- 2026-12-10 · Similarity to a competitor's frame/voice/text ≥70% → FIX.

## Production (for reference; applied by existing production agents)
- 2026-12-11 · Google Flow video: only **Veo 3.1 Lite** (4/6/8 s, 720p) or Omni Flash; Veo Fast/Quality presets were removed — replace them with Lite. Lite does not support extend or video-to-video; reference/ingredients mode only on 8 s clips. (https://support.google.com/flow/answer/16352836)
- 2026-12-11 · Schedule heavy video generation outside 19:00–22:00 Tashkent (peak). Budget per reel ≤ ~60 credits. (https://support.google.com/flow/answer/16526234)
- 2026-12-10 · Images: Nano Banana 3 in Flow (fallback 2.1). Layer extraction / transparent PNG gives background, cut-out object and text layers separately — ready for 2.5D parallax. Up to 14 reference images keep one look across a reel. Generate at 2K; upscale to 4K only for push-ins > 1.15×. (https://blog.google/innovation-and-ai/models-and-research/google-labs/google-flow-nano-banana-3/)
- 2026-12-10 · Generated images never contain text; all text, numbers, icons and HUD are added in code.
- 2026-12-10 · Emotional "life scene" format: slower voice (0.95–1.0×), pauses, slow motion, warm final music, share/save text on the last frame.
- 2026-12-10 · Sound: ElevenLabs SFX v3 is the default; loopable backgrounds still on SFX v2. (https://www.feisworld.com/blog/elevenlabs-updates-november-december-2026)

## Montage (auto-edit director, reference)
1. Look first: contact sheet (≈16 frames with time) + word timings. Use the given context for mood and music.
2. Cut repeats, fillers ("eee/mmm"), long pauses, false starts. The strongest sentence may go first (hook). Without speech: the liveliest 1–3 s of each scene.
3. Zoom rhythm changes every 2–4 s (punch on the stressed word, slow in for emotion, out for context, drift); never the same zoom twice in a row.
4. Few, meaningful SFX: impact at 0 s, whoosh on cuts, pop on titles — not on every sentence.
5. Music matches context (lesson = calm/corporate, motivation = energetic, story = dramatic); under speech −18…−22 dB. The owner's own music wins.
6. Word-by-word subtitles, keyword accented; hook title 0–3 s. Caption always in the brand's address form + share/save CTA.
7. Premium grade (soft contrast, warm). Master −14 LUFS.
8. If the AI director fails, fall back to heuristics (cut on pauses, alternating zoom) — the job still finishes.
