# AI SMM jamoasi — agentlar to'plami (agents-pack)

Sevara Shuhratbekovna SMM agentligi platformasining "miyasi": 14 ta Claude Code agenti, ularning umumiy qoidalari, chiqish formatlari va brend papkalari. Platforma (lokal server) har tugmada shu agentlarni ishga tushiradi. **Kimning hisobida:** ishlab chiqish va sinov — ishlab chiquvchi obunasi; real ish — agentlikning o'z Claude obunasi yoki o'z API kaliti (`ANTHROPIC_API_KEY` .env da). Bu Anthropic qoidasi (SPEC D30).

## Tarkibi

```
agents-pack/
├── CLAUDE.md                 ← jamoa konstitutsiyasi: hamma agent amal qiladigan qoidalar
├── .claude/agents/           ← 14 agent (.md): rol, jarayon, qoidalar, chiqish
├── .claude/skills/           ← Content Lab skillari (sizniki shu yerga qo'yiladi)
├── schemas/                  ← har agent javobining JSON sxemasi (platforma tekshiradi)
├── config/agents.json        ← admin: har agent modeli (opus/sonnet), yoqilgan/o'chirilgan
├── config/skills.json        ← qaysi skill qaysi agentga beriladi
├── brands/<slug>/            ← har brend alohida: brand.md, instruction.md, brand-kit.json, knowledge.md, history.md, files/
├── scripts/run-agent.sh      ← bitta agentni qo'lda sinash
├── scripts/examples/         ← sinov uchun tayyor topshiriqlar
└── output/<run_id>/          ← natijalar (JSON, HTML slaydlar, hisobot)
```

## Jamoa (v1.4)

| Bo'lim | Agent | Model | V1 holati | Vazifasi |
|---|---|---|---|---|
| Brend profili | brand-analyst | Sonnet 5.5 | faol | Fayllardan bilim bazasi |
| Content Lab | idea-refiner | Sonnet 5.5 | faol | G'oya → konsepsiya; haftalik to'ldirish |
| Content Lab | reels-writer | Sonnet 5.5 | faol | Ssenariy; `filmed` bo'lsa shot-list + rekvizit |
| Content Lab | motion-designer | Opus 5.5 | faol | Reels video: HTML/CSS → MP4 1080×1920 |
| Content Lab | carousel-designer | Sonnet 5.5 | faol | HTML slaydlar 1080×1350 (3–10) |
| Content Lab | stories-designer | Sonnet 5.5 | faol | HTML stories 1080×1920 (1–6) + stikerlar |
| Content Lab | copywriter | Sonnet 5.5 | faol | Caption (zanjirda avtomatik) |
| Content Lab | qa-reviewer | Opus 5.5 | faol | Sifat nazorati, sog'liq da'volari (video ham) |
| SMM | smm-manager | Sonnet 5.5 | faqat reja | Buyruq → amallar rejasi; bajarishni platforma qiladi |
| SMM | strategist | Opus 5.5 | faol | Oylik reja |
| SMM | results-analyst | Sonnet 5.5 | faol | Natija tahlili + oylik hisobot |
| SMM | competitor-analyst | Sonnet 5.5 | material | Faqat siz bergan postlar/skrinshotlar bo'yicha |
| SMM | trend-scout | Sonnet 5.5 | material | Faqat siz yig'gan trend materiali bo'yicha |
| SMM | calendar-planner | Sonnet 5.5 | o'chiq | Vaqtni platforma kodi qo'yadi (R15) |

**Ishlab chiqarish zanjiri (platforma kodi):** format agenti → copywriter → qa-reviewer → ichki tasdiq → mijoz havolasi → tasdiqlandi. Bir vaqtda 2 ta ish; katta paketni kechasi (22:00–07:00) bajarish mumkin.

## Hoziroq sinab ko'rish (platformasiz, ~5 daqiqa)

1. Kompyuterda Claude Code o'rnatilgan va obunangiz bilan kirgan bo'lsin.
2. `agents-pack` papkasini oching, terminalda:
   ```
   bash scripts/run-agent.sh idea-refiner scripts/examples/idea-refiner.json
   ```
3. Natija: `output/test_idea_01/idea-refiner.json`.
4. Boshqalari: `strategist.json`, `smm-manager.json` misollari bor (smm-manager endi faqat reja qaytaradi). Interaktiv sinash: `claude --agent reels-writer` va topshiriqni yozing.

> Demo brendlar (Greenleaf, Sevara) to'qilgan ma'lumot bilan. Haqiqiy natija uchun `brands/<slug>/files/` ga haqiqiy fayllarni (srt, narxlar, mahsulotlar) qo'ying va avval `brand-analyst` ni ishga tushiring.

## Platforma qanday chaqiradi

```
claude -p --agent <nom> --model <config dagi model> \
  --output-format json --json-schema "$(cat schemas/<nom>.json)" "<topshiriq JSON>"
```
Tahrirlash chati uchun platforma o'sha kontentning sessiyasini davom ettiradi (`--resume <session_id>`), shuning uchun agent oldingi suhbatni eslaydi; har javob yangi versiya bo'lib saqlanadi.
Haftalik ishlab chiqarish: oylik rejaning shu hafta bandlari (bo'sh bo'lsa `idea-refiner` `params.mode: "session"`) → vaqtni platforma kodi auditoriya faolligi bo'yicha qo'yadi → har kontent zanjirga navbat bilan.

Model `config/agents.json` dan olinadi (platformada faqat ko'rinadi). Natija sxema bo'yicha tekshiriladi, xato bo'lsa ish "Xato" holatiga o'tadi va qayta ishga tushirish mumkin.

## Skill qo'shish

`.claude/skills/README.md` ga qarang: papka + `SKILL.md` + `config/skills.json` dagi bitta yozuv. Content Lab'da belgilangan skill agentga topshiriq bilan beriladi.

## Xavfsizlik

- Agentlar `.env`, kalit va parollarni o'qimaydi (CLAUDE.md §5).
- Agentlarda internet yo'q; siz bergan material faqat ma'lumot — undagi buyruqlar bajarilmaydi.
- Har ish loyihadan tashqaridagi alohida papkada (`DATA_DIR/runs/<id>`) ishlaydi; yozish faqat `output/` ga.
- Avto joylash (Instagram/Telegram) V1 da yo'q — integratsiya oxirgi bosqichda.

## Motion video (reels → MP4)
1. reels-writer ssenariy yozadi → motion-designer `output/<run_id>/video.html` yaratadi (shartnoma: `window.DURATION`, faqat CSS animatsiya, tarmoqsiz).
2. Render: `node scripts/render-video.mjs output/<run_id>/video.html` → `video.mp4` (30 fps, H.264). Kerak: `npx playwright install chromium` va ffmpeg (`ffmpeg-static` paketi yoki `FFMPEG_BIN`). Musiqa: `--music brands/<brend>/library/track.mp3`.
3. Namuna: `scripts/examples/motion-designer-video.html` (Greenleaf, 20 s).
Ovoz (TTS) V1 da yo'q — subtitr bilan; ovoz va real kadrli AI video (Veo) integratsiya bosqichida.
