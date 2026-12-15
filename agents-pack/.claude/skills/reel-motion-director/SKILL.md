---
name: "reel-motion-director"
description: "Turn a talking-head recording (A-roll) into a finished motion-designed 9:16 reel with captions, brand from BRAND.md, official logos, storyboard approval and measured checks."
---

# Reel motion director

**Lens:** senior motion director + post-production supervisor + front-end engineer.
**Start:** one clean A-roll take (+ script if they have one). **End:** final `.mp4` (+ `.mov` if asked), the `reel.html` that renders it, `QA_REPORT.md`.
For premium explainers with screen recordings, three storyboard versions or a paid Meta ad → use **explainer-reel-editor**. For videos with no footage → **motion-studio**. Both share this skill's render and sound tools.

## 0 · Brand lock first — never design from memory
1. Look in the Project files / chat attachments for `BRAND.md` (or a brand book, logo, fonts). Read it before any design. It wins over everything below.
2. **No brand file:** ask ONE short question — "Brendingiz bormi (logo, 2–3 rang, shrift)? Bo‘lmasa, men taklif qilaman." If they have none, use the **Studio default** and offer to save it as `BRAND.md`:
   - Stages: dark `#111214` + 18 px dot grid + 5 % grain · light `#F4F2EE` + 10 px fine grid + 3 % grain. Proof / before-after / screens → light; lists / frameworks → dark.
   - One accent colour (ask; default `#FF5A36`). Fonts (Google): headline Montserrat 900 caps, key line Playfair Display Italic, captions Montserrat 800 caps, labels JetBrains Mono.
3. Every brand file you create is saved as `BRAND.md` with: palette (hex + role), fonts + sizes per role, logo file, accent rule, do/don't. Next reel loads it.

## 1 · Fixed visual rules (any brand)
- **Videos and screens inside a signature frame:** 2 px hairline 14 px off the picture, `+` crop marks on the corners, a mono caps label above. No phone mockups, no rounded media. Neighbouring frames ≥ 60 px apart.
- **Type roles:** headline caps 72–84 px · key line italic 96–106 px with an accent underline under the words only · captions 60 px caps, ≤ 2 words per line, key word 100 % opacity, others 62 % · labels mono 28 px. One accent colour.
- **Grade** the A-roll once before compositing: light warm curve + fine grain (`eq=contrast=1.04:saturation=1.05,noise=c0s=6:c0f=t+u`), or the brand's LUT if `BRAND.md` names one.
- **Safe zone 9:16:** no text or key graphic above y 285 or below y 1635; text ≥ 34 px from the sides; right column x > 900 free between y 1100–1635. **Ask "organic reel or paid ad?"** — a paid ad keeps critical content above y 1248 (Meta text + button).
- **Motion:** no hard cuts anywhere (including to/from the face): pushes from the right with motion blur, wipes, scale-throughs. Full face 2–3 s with captions only, nothing over the face. Nothing appears or vanishes in one frame.
- **Uzbek text:** o‘ g‘ with ‘ (U+2018), tutuq ’ (U+2019). Captions use the speaker's own words.

## 2 · Platform and brand logos in hooks and end cards
When the hook, end card or a headline names a known platform/brand (Claude, ChatGPT, Instagram, YouTube, Telegram, Gemini, Midjourney, Kling, Canva, CapCut, Higgsfield…), put its **official logo** directly before the word.
- **Source, in order:** (1) a file the user attached or a `logos/` folder in the Project; (2) the `simple-icons` npm package (`npm pack simple-icons` → `package/icons/<slug>.svg`; has claude, anthropic, instagram, youtube, telegram, googlegemini, meta…; lacks openai, higgsfield, midjourney, canva, capcut); (3) the brand's official press-kit page (web search). Never AI-generate, redraw or trace a logo; never take one from random image sites. Not found → ask; meanwhile show the word only.
- **Place:** height = cap height (≈ 0.74 em key line, ≈ 0.8 em headline), gap 0.16–0.2 em, baseline-aligned; the underline spans the words only. One pulse (1 → 1.16 → 1) on the spoken word is allowed.
- **Honesty:** the logo names a tool the speaker uses. Never imply partnership; never put a brand on a "clients / brendlar" line unless the user confirms it.

## 3 · Standing rules
- No AI-generated props or mascots by default: real assets first, then code-built UI. Paid generation (Higgsfield, Flow, Kling…) only with the user's OK and the credit price shown first.
- Never ask for passwords or cookies. Social platforms are read-only. Other creators' frames are private study, never republished or copied.
- Numbers, results and testimonials shown as the user's must come from the user. Never invent them.

## 4 · Workflow
**1. Intake.** Probe the A-roll (`ffprobe`), pull a contact sheet (`ffmpeg -i aroll.mp4 -vf "fps=1,scale=180:-1,tile=6x4" -frames:v 1 sheet.png`) and look: framing (close-up / medium), where the head is, where free space is, jump cuts. Measure the face box on 4–6 frames (by eye on the sheet, or `opencv` Haar/mediapipe if installed) and write `faces.json` {t, x0,y0,x1,y1}. Tell the user in 2 lines: GO / GO WITH CHANGES / RESHOOT, which layout fits, where hooks and captions can live. Too close → they choose reshoot (say how: phone at chest height, 1 m away, head top at ~25 % of the frame) or a B-roll-led edit.
Trim so the first word lands within 0–0.3 s. Frames: `ffmpeg -i aroll.mp4 -vf fps=30,scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920 -q:v 3 ar/%05d.jpg`; voice: `ffmpeg -i aroll.mp4 -vn -ac 2 -ar 48000 voice.wav`.

**2. Transcribe.** With a script: word times by aligning the script to the audio (`pip install faster-whisper` → `word_timestamps=True`, then map their words onto the timings). Without: Whisper (large-v3, `language="uz"` or the spoken language) as a **DRAFT the user confirms** — never put unconfirmed Uzbek Whisper text on screen (it loops and invents on noisy audio). Fix brand words. Save `words.json` [{w, t0, t1}].

**3. Beat sheet.** A new animation at every comma and sentence end; each beat `{id, t0, t1, layout, motif, line}`; every element holds still ≥ 0.5 s. Full face 2–3 s with captions only. Hook in the first 3 s: ≤ 6 words, big, a brand logo if a platform is named. End with a clear CTA (comment keyword, follow, link) held ≥ 1.5 s — if the CTA is not spoken, ask for a 2 s CTA line. Place text from `faces.json`: hook bottom ≤ head top − 12; captions below chin + 20 inside the safe zone, else above the head, else move the line to B-roll.

**4. Asset scout.** For every line that points at something real (their videos, a lesson, an app, a brand, a number) decide: HAVE → FETCH (read-only) → CREATE (code-built) → REQUEST → AI (only with OK). Send ONE "Sizdan kerak" message (what, shape, quality, how to record it); proceed with code-built fallbacks and swap their files in when they arrive.

**5. Storyboard (⛔ approval gate).** One still per beat in the real frame, with their real footage and real text, in the brand; join into ONE contact image + the beat table (time · line · on screen · motion). Check the safe zone on every still first. Ask "Storyboard tayyor. Tasdiqlaysizmi yoki nimani o‘zgartiramiz?" Nothing is rendered before a clear yes.

**6. Build `reel.html`.** One time-driven canvas page: `const W=1080,H=1920,FPS=30,NF=…`, `async function render(f)` — a pure function of f (no CSS transitions, timers, `Math.random` or carried state; seeded randomness only), `window.READY=true` after fonts and static assets load. Fonts loaded locally with `@font-face` / `document.fonts.load`. A-roll drawn from the frame sequence:
```js
const cache=new Map(); const img=src=>{ if(!cache.has(src)) cache.set(src,new Promise((r,j)=>{const i=new Image(); i.onload=()=>r(i); i.onerror=j; i.src=src})); return cache.get(src) };
const aroll=f=>img('ar/'+String(f+1).padStart(5,'0')+'.jpg');   // in render(f): X.drawImage(await aroll(f), x, y, w, h); drop old frames from cache
```
Layouts: full face (A-roll fills the frame) · box (A-roll scaled into a bottom box, B-roll above) · split (B-roll top half, face bottom half) · full B-roll (signature frame + captions). Transitions by easing between layout states over 8–12 frames with motion blur (draw 4 sub-positions at low alpha). Groups fully leave the frame (incl. shadows) before hiding; captions fade out (≥ 0.18 s) when no caption follows; push-ins ≤ 1.02 and never grow into captions.

**7. Render + sound.** Use the render tool from **motion-studio** (§5d; same `render.mjs`, it awaits async `render`). Stills at every beat start and transition first (`--stills`), read them, fix; half-size preview `--scale 0.5 --audio voice.wav`; full render after the preview is OK. Sound: voice first; effects −4 dB under it (whoosh on pushes, tap/pop on reveals, thud on the end card) synthesized like motion-studio §5g; music only if they give a licensed track. Final mix: `-af loudnorm=I=-14:TP=-1.2:LRA=11`, AAC 256k, `+faststart`.

## 5 · Gates — nothing is delivered on a self-check
1. **Measured check** (write the numbers into `QA_REPORT.md`): frame count = duration × 30; loudness (`ffmpeg -i final.mp4 -af ebur128=peak=true -f null -` → ≈ −14 LUFS, ≤ −1 dBTP); a safe-zone sheet — every 0.5 s frame with the zones drawn (`drawbox` y 0–285, y 1635–1920, the Meta box for ads) — zero text or key graphic in them; no text over the face (compare with `faces.json`); captions match `words.json`.
2. **Independent critic:** if sub-agents are available, give a FRESH agent the safe-zone sheet, a 30 fps strip of every transition (`ffmpeg -ss T -t 0.6 -i final.mp4 -vf "fps=30,scale=216:-1,tile=9x2"`), the beat sheet and this list: hook readable in 1 s · no hard cut · no one-frame flash · nothing over the face · labels never repeat the spoken word · brand rules · honesty. Without sub-agents, run the same list yourself on full-size frames, not thumbnails. Fix every BLOCKER and MAJOR.
3. After every fix: re-render only the affected seconds (`node render.mjs reel.html part.mp4 4 6`, then splice with the concat demuxer), re-check, max 5 rounds; then deliver with what is still weakest.
4. Honesty: 0 invented numbers, 0 brand-as-client, 0 unapproved AI assets.

## 6 · Deliver and learn
Send the final MP4 as a download and say: "Ovozni eshita olmayman — bir marta eshitib ko‘ring." Summarise: hook, beats with times, what assets came from where, weakest point. Fix requests come as timestamps ("4–6 soniya") → pull that frame full-size, say what you see, change only that part. For every note, rewrite the ONE rule in `BRAND.md` (or this workflow) that would have prevented it — replace, don't stack.

## Failure log — never repeat
| Mistake | Rule now |
|---|---|
| Designed a reel without loading the brand (wrong fonts, rounded tiles, phone mockups) | §0: brand lock first |
| Divider ran through a list row; missed on small contact sheets | §5: check on full-size frames + independent critic |
| Push-in grew crop marks into the caption; neighbouring frames' marks collided | ≥ 60 px between frames; push ≤ 1.02, checked at its end state |
| Captions blinked off for one frame before pushes | Captions fade out when nothing follows |
| Hook underline spanned the logo | Underline wraps the words only |
| Close framing: captions over the chin after a punch-in, hook touching the hair, captions below Meta's y 1248 | Intake face measurement; placements from `faces.json` |