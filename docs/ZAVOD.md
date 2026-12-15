# Kontent zavodi — modul quruvchilar uchun kelishuv (v2.4)

Asos branch: `cloud/kontent-zavodi`. Har modul shu branchdan o'z branchini ochadi va FAQAT o'z fayllariga yozadi.
Integrator (asos threadi) birlashtiradi: 0 → A → B → C → D → E.

## Qat'iy qoidalar
- Mavjud fayl/jadval/oqimga tegilmaydi. Tegish shart bo'lsa — kod yozmang, integratorga diff taklifi yuboring (ega tasdiqlaydi).
- Yangi migratsiya qo'shilmaydi. Jadvallar asosda: `prisma/schema.prisma` oxiridagi `Cf*` modellar. Maydon kerak bo'lsa — integratorga so'rov.
- manba studiya — faqat o'qish uchun, unga yozilmaydi. Undan mantiq olinadi, brend/rang/ovoz/kategoriyalar olinmaydi.
- UI: platforma komponentlari va CSS klasslari (`card`, `btn`, `chip`, `tabs`, `badge`, `notice`, `kpis`, `pill`, `row`, `grid`, `muted small`). Yangi rang yo'q.
- Matnlar o'zbek (lotin), egaga tushunarli. Promptlar inglizcha. Kontent tili — brend `contentLang`.
- Sirlar kodda yo'q. LLM faqat `claude -p` (runClaude) orqali, asosdagi `executeFactory`.
- Ssenariy/hook tasdiqlanmaguncha generatsiya yo'q (mavjud `awaiting_script` oqimi).

## Fayllar egaligi
| Modul | Branch | Fayllar |
|---|---|---|
| A Miya | `cloud/zavod-miya` | `agents-pack/.claude/agents/cf-*.md`, `agents-pack/.claude/skills/cf-*/`, `agents-pack/config/skills.json` (faqat cf-* qatorlar qo'shish), `agents-pack/brands/*/dnk.md` (yangi fayl), `docs/ZAVOD-MIYA.md` (nima olingani ro'yxati) |
| B Bank | `cloud/zavod-bank` | `src/lib/factory/bank.ts`, `src/app/zavod-bank-actions.ts`, `src/app/(app)/zavod/bank-tab.tsx` (+ `bank-*.tsx`), `agents-pack/schemas/cf-analyst.json`, `cf-ideagen.json`, `tests/stubs/bank.mjs`, `tests/e2e-zavod-bank.mjs`, `tests/unit-zavod-bank.ts` |
| C Ishlab | `cloud/zavod-ishlab` | `src/lib/factory/ishlab.ts`, `src/app/zavod-ishlab-actions.ts`, `src/app/(app)/zavod/ishlab-tab.tsx` (+ `ishlab-*.tsx`), `agents-pack/schemas/cf-critic.json`, `tests/stubs/ishlab.mjs`, `tests/e2e-zavod-ishlab.mjs`, `tests/unit-zavod-ishlab.ts` |
| D Learn | `cloud/zavod-learn` | `src/lib/factory/learn.ts`, `src/app/zavod-learn-actions.ts`, `src/app/(app)/zavod/learn-tab.tsx` (+ `learn-*.tsx`), `agents-pack/schemas/cf-trainer.json`, `tests/stubs/learn.mjs`, `tests/e2e-zavod-learn.mjs`, `tests/unit-zavod-learn.ts` |
| E Yordamchi | `cloud/zavod-yordamchi` | `src/lib/factory/yordamchi.ts`, `src/app/zavod-yordamchi-actions.ts`, `src/app/(app)/zavod/yordamchi-tab.tsx` (+ `yordamchi-*.tsx`), `src/app/api/zavod/voice/route.ts`, `scripts/zavod-mcp.mjs`, `agents-pack/schemas/cf-assistant.json`, `tests/stubs/yordamchi.mjs`, `tests/e2e-zavod-yordamchi.mjs` |

Agent prompti (`cf-*.md`) A modulda; uning JSON sxemasi modulning o'zida. A modul sxemani o'qib prompt yozadi; sxema o'zgarsa — A ga xabar.

## Asos API (`src/lib/factory/core.ts`)
- `handlers: Record<purpose, FactoryHandler>` — modul faylida eksport. purpose `cf-...` (masalan `cf-ideagen`). Handler: `agent`, `label`, `link(brand)`, `webSearch?`, `params()`, `verify?()` (muammo bo'lsa 1 qayta urinish feedback bilan), `save()`, `silent?`.
- `jobs: FactoryJob[]` — ichki jadval: `every: "minute" | "daily" | "weekly"`, `at: "07:00"` (Toshkent), `weekday` (0 = yakshanba), `autopilot`, `global`, `run(brand, setting)`. Kuniga/haftasiga bir marta — asos `CfSetting.lastJson` da belgilaydi.
- `startFactoryRun(brandId, purpose, params)` — navbatga (mavjud AgentRun navbati, max_parallel, Claude limiti). Bir xil ish ketayotgan bo'lsa o'shani qaytaradi.
- `getSetting(brandId)` (enabled, autopilot, bankTarget, learnJson), `rulesFor(agent, brandId)` (trener qoidalari: `source` "@<brandId>|..." — shu brendniki, prefikssiz — umumiy; envelope.params.rules ga avtomatik), `tashkentNow`, `nextMonday`, `parseJson`, `lastRun`.
- Envelope: `{ run_id, agent, brand, content_lang, today, params: {...handler.params(), rules}, feedback, skills }`; ishchi papkada `brands/<slug>/` (brand.md, instruction.md, knowledge.md, brand-kit.json, history.md, files/).

## Jadvallar (faqat o'qing; asos egasi)
`CfSetting(brandId, enabled, autopilot, bankTarget, lastJson, learnJson)` · `CfSeries(brandId, name, rubric, format, desc, active)` · `CfIdea(brandId, seriesId, topic, rubric, format, length, funnel, ctaType, about, why, signal, planJson, hooksJson, hookKey, hookText, star, taste, status bank|production|done|rejected, source, itemId, weekId, fixes, criticJson)` · `CfInsight(brandId, json, runId)` · `CfRule(agent, text, source, archived)` · `CfWeek(brandId, weekStart, ideaIds, status draft|approved|rejected)` · `CfMessage(brandId, role, text, actionsJson, voice)`.

## Kelishuvlar
- Zavod yaratgan ContentItem: `ideaText` `[zavod:g<ideaId>]` bilan boshlanadi (reset.mjs shu bilan tozalaydi). Yaratish va zanjirni boshlash — mavjud `startChain(itemId)`; ssenariy tasdig'i — mavjud `approveScript`.
- Hook kalitlari A–E: A provokatsiya/mif-flip, B shok raqam, C "siz" muammosi, D savol, E kinoya. ≤14 so'z.
- Funnel: `attention | trust | sale` → ContentItem.purpose `awareness | engagement | conversion`.
- Uzunlik: `short` 15–25 s, `medium` 30–45 s, `long` 55–65 s; har 7 tada 3/2/2, ketma-ket ikki `long` yo'q.
- DNK: asos `executeFactory` har zavod ishida `brands/<slug>/dnk.md` ni ish papkasiga yozadi va `params.dnk` ni to'ldiradi (handler o'zi bermagan bo'lsa). `brandDnk(slug)` — kod ichida (masalan C tanqidchi tekshiruvi) uchun. workdir.ts o'zgarmaydi.
- Natija sikli: modul D `learnBrief(brandId)` beradi — B (cf-analyst, cf-ideagen params) ixtiyoriy qo'shadi (integratsiyada ulanadi).
- Bildirishnoma: `pushNotification` (mavjud). Telegram yo'q.
- Tab: `*-tab.tsx` `tabs: ZavodTab[]` eksport qiladi (`key`, `label`, `order`, `render({brand, sp})`). Tartib: bank 10, seriyalar 20, tahlil 30, hafta 40, natija 50, trener 60, yordamchi 70.
- Sinov: `tests/stubs/<modul>.mjs` (soxta claude), `tests/e2e-zavod-<modul>.mjs` va `tests/unit-zavod-<modul>.ts` — run-all.mjs ularni o'zi topadi. Oxirgi qator `N/M o'tdi`. reset.mjs Cf* jadvallarni tozalaydi.
- Ishga tushirish bulutda: `.env` (DATABASE_URL="file:./data/test.db", AGENT_RUNNER="claude-cli", CLAUDE_BIN="<repo papkasi>/tests/claude-stub.mjs" (to'liq yo'l), TRANSCRIBE_STUB=1, FACTORY_SCHEDULER=0, CHROME_PATH=/usr/bin/google-chrome), `npx prisma migrate deploy`, `npx next dev -p 3100`; `TEST_PW` = ADMIN_INITIAL_PASSWORD; `TEST_DB=data/test.db`.
