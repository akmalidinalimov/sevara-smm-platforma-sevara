# AI SMM Studio — Sevara Shuhratbekovna SMM agentligi

Agentlik uchun AI kontent platformasi. Shartnoma: `spec/SPEC.md` (v1.2 → v2.7), ko'rinish: `spec/prototype.html`, agentlar jamoasi: `agents-pack/`.

> **Hozirgi yo'riqnomalar:** Claude Code uchun `CLAUDE.md`, holat `docs/HANDOFF.md`, mijoz kompyuteriga o'rnatish `docs/MIJOZGA-ORNATISH.md` (`scripts\windows\ornatish.ps1`), tayyor promptlar `docs/START-PROMPT.md`. Quyidagi M0 bo'limi tarixiy; mavjud bazada `npm run setup` (prisma migrate dev) ishlatmang — faqat `npx prisma migrate deploy`.

## Ishga tushirish (Windows, PowerShell) — M0
1. **Node.js 24 LTS** o'rnating: nodejs.org → LTS. Tekshirish: `node -v`.
2. **Claude Code** o'rnatilgan va kirilgan bo'lsin: terminalda `claude` → `/login`. Ishlab chiqish/sinov — ishlab chiquvchi obunasi; **real ish — faqat agentlikning o'z obunasi yoki o'z API kaliti** (`.env` dagi `ANTHROPIC_API_KEY`). Bu Anthropic qoidasi (SPEC D30).
3. Shu papkani oching (PowerShell'da `cd` bilan) va:
   ```
   copy .env.example .env
   npm install
   npm run setup
   npm run doctor
   ```
   `npm run doctor` hammasini tekshiradi va Claude'dan "pong" javobini so'raydi. Hammasi ✅ bo'lsa:
4. `npm run dev` → brauzerda http://localhost:3000 — tizim holati sahifasi.

## Buyruqlar
| Buyruq | Nima qiladi |
|---|---|
| `npm run dev` | platformani ishga tushiradi (http://localhost:3000) |
| `npm run doctor` | to'liq tekshiruv, Claude login bilan |
| `npm run doctor:quick` | tez tekshiruv (Claude'ga murojaatsiz) |
| `npm run setup` | baza yaratadi va Chromium o'rnatadi |
| `npm run build` / `npm start` | ishchi (production) rejim |

## Claude Code bilan qurishni davom ettirish
Papkani Claude Code'da oching va yozing:
`spec/SPEC.md ni o'qi va CLAUDE.md bo'yicha qurishni davom ettir. docs/PROGRESS.md da qayerda to'xtaganimiz yozilgan.`

Maxfiy kalitlar faqat `.env` da. `.env` hech qachon chatga yoki gitga tushmaydi.
