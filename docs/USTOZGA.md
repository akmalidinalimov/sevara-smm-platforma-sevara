# Topshirish xati — ishlab chiquvchi uchun

Bu repo Sevara Shuhratbekovna SMM agentligi platformasining **to'liq** nusxasi: manba kod, 40 runtime agent,
21 skill, sinovlar, spec va hujjatlar. Litsenziya qulfi va foydalanuvchi soni cheklovi yo'q. Endi loyihani siz olib borasiz.

## Tarkib
- **Platforma** (Next.js 16 + React 19 + Prisma/SQLite + TypeScript) — `src/`, `prisma/`.
- **Profillar:** faqat Sevaraning 2 brendi — `agents-pack/brands/sevara-shuhratbekovna`, `agents-pack/brands/greenleaf`
  (+ yangi brend uchun `_shablon`).
- **Umumiy studiya** — brendsiz ish joyi (`/studio/umumiy`, `src/lib/umumiy/`, agentlar `us-deck`, `us-post`, `us-style`).
- **Claude Code uchun tayyor:** `CLAUDE.md` (xarita + QONUNlar), `AGENTS.md` (Next.js 16 qoidalari), `.claude/agents/`
  (builder agentlar), `.claude/skills/`, `docs/START-PROMPT.md` (nusxalab qo'yiladigan promptlar).
- **Sevara ma'lumotlari — `malumot/` papkasi (faqat zipda, git'da yo'q):** `malumot/app.db` — Sevara va Greenleaf
  bo'yicha hamma narsa (brendlar, g'oyalar banki, kontent va versiyalar, reja, loyihalar, akademiya darslari, agent
  ishlari tarixi, zavod sozlamalari), `malumot/media/` — tayyor karusel va video fayllari, mahsulot banki rasmlari.
  Paketda parollar va sessiyalar yo'q: o'rnatishda admin va sevara paroli siz kiritgan parolga o'rnatiladi.
- **Kirmaydi:** `.env`, kalitlar, boshqa loyihalarning ma'lumoti.

## Bitta buyruq bilan o'rnatish
Zipni oching → papkani Claude Code'da oching → `docs/START-PROMPT.md` **0-prompt** ("O'rnat"). Claude Code
`scripts\windows\ornatish.ps1` ni yurgizadi: paketlar → `malumot/` tiklash (`scripts/malumot-tiklash.mjs`) →
migratsiya → parol → build → tekshiruv. Natija: tayyor platforma (http://localhost:3100). Qoladi faqat:
**Claude'ni ulash** va **tashqi ilovalar** — `docs/ULASH-QOLLANMA.md`.

Qo'lda tiklash (ornatish.ps1 siz): `node scripts/malumot-tiklash.mjs` → `npx prisma migrate deploy` →
`node scripts/malumot-tiklash.mjs --parol` (`.env` da `ADMIN_INITIAL_PASSWORD` bo'lsin).

## Birinchi soat
1. `git clone` (yoki zipni oching) → papkani Claude Code'da oching → `docs/START-PROMPT.md` 1-prompt.
2. Lokal ishga tushirish: `CLAUDE.md` → "Ishga tushirish" (`.env.example` → `.env`, `npm ci`, `npx prisma migrate deploy`,
   `npm run doctor`, `npx next dev -p 3100`).
3. Sinov: `CLAUDE.md` → "Ish tartibi" 4–5 (soxta Claude bilan, `node tests/run-all.mjs`).
4. Sevara kompyuteriga o'rnatish: `docs/MIJOZGA-ORNATISH.md`.
5. Ochiq ishlar ro'yxati: `docs/HANDOFF.md`.

## Muhim
- Real ish Sevaraning o'z Claude obunasida (`claude /login`) yoki o'z API kalitida (SPEC D30).
- `prisma migrate dev` ishlatilmaydi — faqat `migrate deploy`. Migratsiyalar faqat qo'shadi, ma'lumot o'chirmaydi.
- QONUNlar (`CLAUDE.md`) — Sevara bilan kelishilgan talablar: avval ssenariy tasdig'i, soxta placeholder yo'q,
  integratsiyalar oxirida, ≥95% sinov.
- Kodda "v2.7-port" / "manba" izohlari — boshqa tizimdan olingan ish uslubiga ichki belgi, tashqi bog'liqlik yo'q.
