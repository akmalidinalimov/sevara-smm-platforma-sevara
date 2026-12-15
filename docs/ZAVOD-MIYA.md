# Kontent zavodi — Modul A "Miya" (F71)

Branch: `cloud/zavod-miya` (asos `cloud/kontent-zavodi` c24b8a7). Faqat ZAVOD.md da A ga berilgan fayllar + bitta sinov fayli. Migratsiya yo'q, mavjud fayl o'zgarmagan (skills.json ga faqat cf-* qatorlar qo'shildi).

## 1. Nima yozildi

| Fayl | Nima |
|---|---|
| `agents-pack/.claude/agents/cf-analyst.md` | Zanjir 1-bo'g'ini: kunlik insight (web 7 kun, mavsum, o'z natijalar), dalilli issiq mavzular |
| `agents-pack/.claude/agents/cf-ideagen.md` | 2-bo'g'in: bank to'ldirish — signal, 5 bandli reja, 5 hook A–E, format/uzunlik/funnel/CTA, did, seriya cheklovi |
| `agents-pack/.claude/agents/cf-critic.md` | Tanqidchi: avto tekshiruv + 100 ball, ≥85 va avto fail yo'q = pass, FIX = qayerda+nima+qanday, 2 aylanish |
| `agents-pack/.claude/agents/cf-trainer.md` | Trener: 7 kunlik tasdiqlangan yangilik → har agentga WHEN+WHAT+HOW qoida (≤8/kun), ega tuzatishlari ham |
| `agents-pack/.claude/agents/cf-assistant.md` | Yordamchi: matn/ovoz savoli → javob + tasdiqli amallar (idea_add/star/reject/pick, bank_refill, analyst_run, week_approve/reject, series_add) |
| `.claude/skills/cf-jamoa/` | Jamoa protokoli: zanjir, uzatish qoidalari, DNK o'qish tartibi, xilma-xillik, 3/2/2 uzunlik, funnel+CTA, did, saboqlar jadvali; `references/bilim-boshlangich.md` — manbali boshlang'ich bilim |
| `.claude/skills/cf-trend-tahlil/` | Outlier usuli (mediana, x, reach, share rate), "nega uchdi" 8 savol, hook formulalari katalogi, insight shakli |
| `.claude/skills/cf-profil/` | O'z profil tahlili: reels/karusel alohida mediana, retention, patternlar, aniq 3 tavsiya |
| `.claude/skills/cf-ssenariy/` | Ssenariy standarti: burchak, 5 hook, tuzilma, har blokda fakt+kinoya, so'z byudjeti, 10 hikoya uslubi aylanishi, reja, o'z-o'zini tekshirish |
| `.claude/skills/cf-tanqid/` + `scripts/check.mjs` | Tanqid usuli (ssenariy va karusel jadvallari) + avtomatik tekshiruv kodi (JS, bog'liqliksiz) |
| `.claude/skills/cf-karusel/` | Reel ↔ karusel juftligi: tuzilma, vaqt, caption |
| `.claude/skills/cf-reel-standart/` | Yuzsiz motion reel standarti (motion asos, 1–3 s o'zgarish, statik >2 s fail, imzo moment, safe zone, −14 LUFS, ovozni tezlashtirmaslik) |
| `.claude/skills/cf-trener/` | Trener usuli: stek, qidiruv yo'nalishlari, qoida formati |
| `agents-pack/config/skills.json` | 8 ta cf-* qator (faqat cf-* agentlarga, default_on) — eski 13 qator aynan o'zgarmagan |
| `agents-pack/brands/_shablon/dnk.md` | Brend DNK shabloni (11 bo'lim) — yangi mijoz keysi shu bilan to'ldiriladi |
| `agents-pack/brands/sevara-shuhratbekovna/dnk.md` | Sevara DNK (brand.md/instruction.md/knowledge.md dan; taqiqlar to'liq) |
| `agents-pack/brands/greenleaf/dnk.md` | Greenleaf DNK (DEMO profil asosida, tibbiy taqiqlar) |
| `tests/unit-zavod-miya.ts` | Modul A sinovi (server shart emas) |

## 2. manba studiya dan nima ko'chirildi (mantiq, brendsiz)

| Manba (manba studiya, faqat o'qildi) | Qayerga |
|---|---|
| `agents/JAMOA.md` (quvur, uzatish, jurnal, nosozlikda jim qolmaslik) | cf-jamoa §1–2 |
| `agents/knowledge/yonalish.md` (Yo'nalish DNK tuzilmasi) | DNK shabloni bo'limlari (mazmuni har brendga yangidan) |
| `knowledge/umumiy.md` (DNK ustunligi, zanjir, xilma-xillik) | cf-jamoa §3–4 |
| `knowledge/trend.md`, `profil.md`, `ssenarist.md`, `tanqidchi.md`, `karusel.md`, `prodyuser.md`, `montaj.md`, `yordamchi.md` | `cf-jamoa/references/bilim-boshlangich.md` (brendsiz, sana+manba bilan) va tegishli skillar |
| `knowledge/seen.json` | olinmadi (ma'lumot) — o'rniga trener `params.seen` |
| `app/writer_prompt.md` + `app/writer.py` (APPROACHES 10 ta, oldingi burchakni takrorlamaslik, so'z byudjeti) | cf-ssenariy §4–6 |
| `app/trainer_prompt.md` + `app/trainer.py` (MAX_RULES 25, sana·sarlavha·qoida·manba formati, seen) | cf-trener, cf-trainer |
| `app/assistant_prompt.md` (tahlilchi-yordamchi, ovoz, `[[AMAL]]` amallari, "bajardim" demaslik) | cf-assistant (amallar JSON `actions[]` ga, Zavod jadvallariga moslab) |
| `app/chain.py` (LENGTHS, LENGTH_MIX 3/2/2, next_length, BANK_MAX_PER_CAT, pick_diverse, taste(), insights_brief) | cf-jamoa §4–7 (qoida sifatida); kod B/C modullarda |
| `app/ideagen.py` (PROMPT, _clean: 5 hook, plan ≤7, kategoriya cheklovi) | cf-ideagen |
| `app/analyst.py` (PROMPT: ≥8 kategoriya, competitor_recent, "taxmin", insight sxemasi) | cf-analyst, cf-trend-tahlil |
| `tools/critic_check.py` (script: hook ≤14, so'z byudjeti, sizlash, ulashish CTA, fakt, uzun gap, ochiq halqa; carousel: slayd soni, caption CTA) | `cf-tanqid/scripts/check.mjs` (JS) |
| skill `ig-trend-scout` | cf-trend-tahlil |
| skill `reel-ssenariy-yozuvchi` | cf-ssenariy |
| skill `reel-tanqidchi` | cf-tanqid |
| skill `agent-trener` | cf-trener |
| skill `manba-karusel` | cf-karusel (faqat tuzilma va juftlik) |
| skill `ig-profil-nazoratchi` | cf-profil |
| skill `bu-qanday-ishlaydi-reel` | cf-reel-standart (faqat brendsiz ishlab chiqarish qoidalari) |
| `docs/sevara-kit/04-qoidalar-va-saboqlar.md`, `01-arxitektura.md` §8 saboqlar | cf-jamoa §8, cf-reel-standart |

## 3. Nima KO'CHIRILMADI va nega

| Narsa | Sabab |
|---|---|
| Manba loyiha nomi, brendi, ranglari, shriftlari, diktor ovozi (voice_id), seriya badge, `#<manba-heshteg>` | Ega qarori: manba brendi olinmaydi (D72, D75). Sinov manba izlarini tekshiradi |
| 16 ta manba kategoriyasi (`chain.CATEGORIES`), auditoriya ro'yxati | D75: seriyalarni brend o'zi yaratadi (CfSeries); agentlar yangi seriya to'qimaydi |
| manba hook namunalari (mikroto'lqin, bagaj, internet…), oltin ssenariylar, 15 uslub kutubxonasi, rentgen/kesim imzo uslubi | manba kontenti va vizual imzosi; o'rniga brendsiz namunalar va "imzo moment" tushunchasi |
| `content/`, `state/`, `research/` | Ega qoidasi: content/state ko'chirilmaydi |
| Telegram bot, tugmalar, digest, `agent_log.py` → Telegram xabari | D73: Telegram yo'q, tasdiq platformada; jurnal = AgentRun + bildirishnoma |
| Git'da JSON holat, `git_heal`, VPS/Caddy/tunnel, `claude-login.sh` | Platformada holat DB'da (saboq hisobga olingan), server keyin mijozniki |
| Flow ichki brauzer JS (download tugmasi, `=s0` fetch), Chrome IG skaneri, `calc_outliers.py`, `analyze.py` | Platformada agentlar brauzersiz va Bash'siz ishlaydi; usul (formula) skillda qoldi, raqamlar ContentMetric/params dan |
| `critic_check.py` video/LUFS/kontakt-varaq qismi | ffmpeg/numpy kerak; video QA mavjud `reel-qa-critic` va render tekshiruvida. Standart cf-reel-standart'da matn sifatida bor |
| o‘/g‘ uchun U+2018 majburiy qoidasi | Platforma standarti CLAUDE.md §6: o', g' (oddiy apostrof). Ikki standart to'qnashmasin — check.mjs faqat kirill aralashuvini tekshiradi |
| manba diktor / ElevenLabs majburiy ovoz, Zernio avtojoylash | Brendga xos va integratsiya (oxirgi bosqich qoidasi) |
| `mcp_server.py`, `voice.py`, `tts.py` | E modulning ishi (F75) |
| `weekly.py`, `results.py` kodi | C va D modullarning ishi; A faqat qoidalarni berdi |
| Raqobatchi ro'yxati (raqib.uz, raqib2_ …) | manba nishasi; brend raqobatchilari brand.md dan (`params.watchlist`) |

## 4. B–E modullar uchun kelishuv (prompt shu maydonlarni kutadi)
Har agent "sxema ustun" deydi — sxemada nom boshqacha bo'lsa ishlayveradi, lekin quyidagi nomlar bilan yozilsa eng aniq natija.

- **DNK yetkazish (muhim):** ish papkasidagi `brands/<slug>/` DB'dan yoziladi (`writeBrand`), shuning uchun `agents-pack/brands/<slug>/dnk.md` u yerga tushmaydi. Mavjud kodga tegmaslik uchun: har handler `params()` da `params.dnk` = `fs.readFileSync(path.join(PACK_DIR, "brands", slug, "dnk.md"))` (fayl bo'lmasa bo'sh). Agentlar `params.dnk` → `brands/<slug>/dnk.md` → brand.md/instruction.md tartibida o'qiydi.
  Muqobil (ega tasdig'i bilan, alohida diff): `src/lib/agent/workdir.ts` `writeBrand` oxiriga
  ```ts
  const dnk = path.join(PACK_DIR, "brands", b.slug, "dnk.md");
  if (fs.existsSync(dnk)) fs.copyFileSync(dnk, path.join(bd, "dnk.md"));
  ```
- **cf-analyst** params: `previous, series, recent, metrics, learn, watchlist`. Chiqish: `works[{pattern,evidence}], hot_topics[{topic,series,rubric,audience,funnel,signal}], competitor_recent[], avoid[], audience_notes, mix_rule, own_results, notes, confidence`.
- **cf-ideagen** params: `n, insight, series[{name,rubric,format,desc,full?}], recent, existing[], taste{liked[],disliked[]}, lengths_needed, formats, owner_hint`. Chiqish: `ideas[{topic, series, rubric, format, length: short|medium|long, funnel, cta_type, audience, signal, about, why, plan[{t,text}], hooks[{key,type,text}], hook_recommended}]`.
- **cf-critic** params: `kind: script|carousel, piece, idea, auto (check.mjs natijasi), round, previous, recent`. Chiqish: `verdict, score, breakdown[{criterion,points,max}], fixes[{where,what,how}], strong[], auto_fails[], notes, confidence`.
  C modul `verify()`/oldidan: `import { checkScript, fromReelsWriter, parseDnkBans, parseDnkAddress } from "agents-pack/.claude/skills/cf-tanqid/scripts/check.mjs"` — `checkScript({ blocks: fromReelsWriter(reelsOut), length, funnel, bans: parseDnkBans(dnk), address: parseDnkAddress(dnk) })`.
- **cf-trainer** params: `current{agent:[text]}, seen[], corrections[], agents[]`. Chiqish: `summary, updates[{agent,title,rule,source,date}]`. CfRule.agent = `cf-analyst|cf-ideagen|cf-critic|cf-assistant|all`.
- **cf-assistant** params: `message, voice, history, bank, week, production, insight, results, series, settings`. Chiqish: `reply, actions[]` (turlar cf-assistant.md da).
- **Boshlang'ich bilim:** D modul xohlasa `cf-jamoa/references/bilim-boshlangich.md` qatorlarini CfRule ga `source: "boshlang'ich"` bilan seed qilishi mumkin (ixtiyoriy).

## 5. Integratorga so'rovlar (kod yozilmadi)
1. **Model sozlamasi:** cf-* agentlar `config/agents.json` da yo'q → `modelFor(agent, "sonnet")` hammasiga sonnet beradi. Tavsiya: `cf-critic: opus`, qolganlari `sonnet` qatorlarini qo'shish (frontmatter'dagi `opus` `--model` bilan bosiladi).
2. **DNK yetkazish** — yuqoridagi 2 variantdan biri (handler `params.dnk` — tavsiya, mavjud faylga tegmaydi).
3. Migratsiya / yangi maydon kerak emas.

## 6. Ega qarori kerak (hozir o'chiq, mavjud oqim o'zgarmagan)
- `cf-ssenariy` ni mavjud `reels-writer` ga ulash (skills.json qatoriga `"reels-writer"` qo'shish). Foyda: zavod ssenariylari birinchi urinishda tanqidchi standartiga yaqin yoziladi. Xavf: Content Lab'dagi BARCHA reels ssenariylariga ham ta'sir qiladi. Hozir ulanmagan — standart tanqidchi orqali fix siklida qo'llanadi.
- `cf-reel-standart` ni `motion-designer` ga, `cf-karusel` ni `carousel-designer` ga ulash — xuddi shu sabab bilan ega qaroriga qoldirildi.

## 7. Sinov
`npx tsx tests/unit-zavod-miya.ts` → **79/79 o'tdi** (bulut, 2026-12-11). Tekshiradi: 5 agent frontmatter/sxema/DNK/faqat o'qish/WebSearch faqat analyst+trainer; 8 skill; manba/boshqa brend izlari yo'qligi; 3 DNK 11 bo'lim + Sevara taqiqlari + D78 bo'sh maydonlar; skills.json eski qatorlari aynan, yangilari faqat cf-*; mavjud agentlar skillari o'zgarmagan; `prepareChainDir` ish papkasiga cf agent/skill/check.mjs ko'chiradi; check.mjs 16 holat (sizlash, hook, so'z byudjeti, CTA, sale→Direct, daromad summasi, DNK taqiqi, tibbiy, kirill, reels-writer JSON, karusel, CLI). Modul sxemalari (`schemas/cf-*.json`) paydo bo'lganda sinov ularning `required` maydonlari promptda borligini ham avtomatik tekshiradi.
Haqiqiy Claude bilan sinov (agent sifati) — noutbukda, B–E handlerlari ulangandan keyin.
