# Qurish rejasi (architect) — SPEC v1.4

Oddiy tilda: platforma 10 bosqichda quriladi. Har bosqich oxirida tekshiruv va egaga hisobot; ega "ha" demaguncha keyingisi boshlanmaydi. Tashqi ulanishlar (avto joylash, ChatGPT rasm, video, Instagram API, Telegram xabarlar) — eng oxirida, topshirishdan keyin.

| Bosqich | Nima tayyor bo'ladi | Holat |
|---|---|---|
| M0 Sozlash | loyiha karkasi, `.env.example` (v1.4: API kalit/parallel/DATA_DIR), baza, tizim tekshiruvi (`npm run doctor`) | ✅ bulutda; egada: Chromium + Claude "pong" |
| M1 Skelet | login (2 rol), menyu, uz/ru, to'liq DB sxema (v1.4 jadvallari), seed (v1.4 misollari), "Bugun" maketi, "Claude ulanishi" tekshiruv sahifasi (F44) | keyingi |
| M2 Brend profili | fayllar, instruksiya, Brand Kit, bilim bazasi; brend sozlamalari (turi, to'lov kuni, mijoz tasdig'i, jamoa, reels turi) | |
| M3 Agent runner | Mock + ClaudeCliRunner, run workDir `DATA_DIR/runs/{id}` (D43), navbat: 2 parallel, kechki oyna, limit → qayta navbat (D31), og'irlik (R19) | |
| M4 Content Lab | Studiya, Haftalik ishlab chiqarish (D41), Kutubxona, tahrirlash chati, yagona zanjir D32, slayd PNG, motion MP4 | |
| M5 SMM + tasdiq | Kalendar, Pipeline (Mijozda, mas'ul/muddat), mijoz havolasi `/p/{token}` (D34), joylash paketi (D37), SMM menejer → reja, bildirishnomalar | |
| M6 Moliya + natijalar | tranzit, ichki brend, avto shartnoma + qarzdorlar, metrikalar + to'liq oylik hisobot PDF (D38–D39) | |
| M7 Admin + xavfsizlik | foydalanuvchilar, skillar, modellar (fayl orqali, UI faqat ko'rish), backup | |
| M8 Sinov va qabul | E2E; **agentlikning o'z Claude hisobi ulangan bo'lishi shart (D30)** | |
| M9 Topshirish | server (O'zbekiston hosting/yurist — D46), domen, HTTPS | |
| Integratsiya (topshirishdan keyin) | avto joylash, Instagram Insights API, ChatGPT/Codex rasm, Veo + TTS | eslatiladi |

## Arxitektura qarorlari
- Next.js 16 (App Router, TypeScript) — tanlandi: bitta loyiha ichida UI + API. Rad etildi: alohida backend (ortiqcha murakkablik).
- Prisma 7 + SQLite (`@prisma/adapter-better-sqlite3`) — tanlandi: Prisma 7 da drayver adapteri majburiy; SQLite bitta fayl, backup oson. Rad etildi: Postgres (V1 uchun ortiqcha).
- Agentlar: `AgentRunner` interfeysi (mock / claude-cli; keyin api / hermes). `agents-pack/` o'zgarishsiz ulanadi.
- Shriftlar lokal (Google Fonts'ga bog'liqlik yo'q).
