# Content Lab skillari — qanday ulanadi

1. Har skill alohida papka: `.claude/skills/<skill-nomi>/SKILL.md` (frontmatter: `name`, `description`; pastida ko'rsatmalar). Qo'shimcha fayllar (misollar, shablonlar) shu papkaga qo'yiladi.
2. `config/skills.json` ga yozuv qo'shiladi: qaysi agentlar ishlatadi (`agents`), qaysi brendlar (`brands`, bo'sh = hammasi), Content Lab'da avtomatik belgilanadimi (`default_on`).
3. Content Lab'da agentni ishga tushirishda skill belgilanadi → platforma uni envelope ichidagi `"skills": [...]` ga qo'shadi → agent Skill vositasi bilan yuklab, qo'llaydi.
4. Doimiy kerak bo'lgan skillni agent fayliga `skills:` maydoni bilan biriktirish ham mumkin (har ishga tushganda avtomatik yuklanadi).

`misol-hook-formulalari` — namuna. Haqiqiy skillaringiz kelganda uni o'chirib yuborsa bo'ladi.

## Ulangan skillar (2026-12-08)
- `motion-studio` → motion-designer (agent faylida `skills:` orqali doim yuklanadi). Canvas rejimi `scripts/render-video.mjs` da (`window.render(f)` + `window.READY`).
- `sevara-motion-style` → motion-designer, reels-writer; faqat sevara-shuhratbekovna brendi. Brend STYLE.md: navy/oltin, oltin ip, Playfair+Montserrat, ovoz, kontent qoidalari.
- `sevara-panorama-carousel` → carousel-designer; faqat sevara-shuhratbekovna. Asl "manba red-carousel"  skillidan moslangan; manba brend logo/avatar/handle paketdan olib tashlandi.
- `greenleaf-motion-style` va `greenleaf-panorama-carousel` → shu agentlar; faqat greenleaf brendi (yashil+sariq, barg motivi, mahsulot shishasi).
- Yangi brend uchun: shu ikki skillni nusxalab, ranglar/shrift/motiv/muqova vizualini brand-kit.json bo'yicha almashtiring.
- `misol-hook-formulalari` standart o'chiq.

## 2026-12-10 — premium skillar (GitHub tahlilidan keyin)
- `premium-carousel-system` → carousel-designer, qa-reviewer (hamma brend, doim yoqiq). 3 yo'nalish darvozasi, 8 paradigma, 23 maket, chizilgan figuralar, o'qilish/anti-slop "floor", 50 ballik tanqid (≥40). Manbalar: huashu-design, ian-xhs-carousel, hallmark (MIT), Anthropic canvas/frontend-design (Apache) — NOTICE.md.
- `ig-carousel-copy` → carousel-designer, copywriter, idea-refiner, qa-reviewer. Formulalar, slayd xaritasi, 125 belgilik hook, o'zbekcha AI-iz tozalash. vendor/: instagram-skills, storytelling-skills (MIT, o'zgartirilmagan).
- `premium-motion-language` → motion-designer. Egasining brand-motion-kit'idan brend-neytral.
- `hook-lab` → reels-writer, idea-refiner, carousel-designer. Egasining viral-video-director'idan.
- `reel-motion-director` endi montage-editor'ga ham (faqat EDL qoidalari).
- Olinmagan: guizang-social-card (AGPL), video-shotcraft/Remotion (Remotion kompaniya litsenziyasi talab qiladi), tenfoldmarc video-edit (litsenziya yo'q), aziza-reel-maker (boshqa shaxs brendi).
