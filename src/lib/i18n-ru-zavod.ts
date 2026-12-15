import { BANK_RU } from "@/app/(app)/zavod/bank-ru";
import { BQP1_RU } from "./i18n-ru-bq-p1"; // v2.7-port P1
import { KONTENT_RU } from "@/app/(app)/studio/kontent/kontent-ru"; // v2.7-port P2
import { BQP3_RU } from "./i18n-ru-bq-p3"; // v2.7-port P3
import { BQP6_RU } from "./i18n-ru-bq-p6"; // v2.7-port P6
import { BQP7_RU } from "./i18n-ru-bq-p7"; // v2.7-port P7

/** Kontent zavodi (v2.4) interfeysi uchun ruscha lug'at. i18n-ru.ts ga ulash — ega tasdig'idan keyin (DIFF-mavjud-fayllar.md, 10-band). */
export const ZAVOD_RU: Record<string, string> = {
  ...BANK_RU,
  ...BQP1_RU,
  ...KONTENT_RU, // v2.7-port P2
  ...BQP3_RU, // v2.7-port P3
  ...BQP6_RU, // v2.7-port P6
  ...BQP7_RU, // v2.7-port P7
  // v2.5 dizayn: tab yorliqlari emojisiz
  "G'oyalar banki": "Банк идей", "Tahlil": "Анализ", "Haftalik avtopilot": "Недельный автопилот", "Ishlab chiqarish": "Производство", "Natija": "Результаты", "Trener": "Тренер", "Yordamchi": "Помощник", "Sozlama": "Настройки", "Kontent zavodi": "Контент-фабрика",
  "🏭 Kontent zavodi": "🏭 Контент-фабрика", "⚙️ Sozlama": "⚙️ Настройки", "Zavod jurnali": "Журнал фабрики", "Saqlash": "Сохранить", "Saqlandi.": "Сохранено.",
  "📅 Haftalik avtopilot": "📅 Недельный автопилот", "🏭 Ishlab chiqarish": "🏭 Производство", "🤖 Yordamchi": "🤖 Помощник", "▶ Ishlab chiqarishga": "▶ В производство",
  "📈 Natija": "📈 Результаты", "🎓 Trener": "🎓 Тренер", "Natijadan o'rganish": "Обучение на результатах", "Qayta hisoblash": "Пересчитать",
  "Natijasi kiritilgan": "Результат внесён", "Median ko'rish": "Медиана просмотров", "Median ball": "Медианный балл", "Natija kutilmoqda": "Ожидается результат",
  "Nima ishladi, nima ishlamadi": "Что сработало, что нет", "Eng yaxshi": "Лучшее", "Sust": "Слабое", "Qoida takliflari": "Предложения правил",
  "Tasdiqlash": "Подтвердить", "Rad etish": "Отклонить", "Tahrirlash": "Редактировать", "Amaldagi qoidalar": "Действующие правила", "Arxiv": "Архив",
  "Qaytarish": "Вернуть", "Trenerdan xulosa olish": "Получить вывод тренера", "Takrorlang": "Повторяйте", "Qoching": "Избегайте", "Keyingi qadam:": "Следующий шаг:",
  "Hali trener xulosasi yo'q.": "Вывода тренера пока нет.", "Hali qoida yo'q.": "Правил пока нет.", "+ Qoida qo'shish": "+ Добавить правило",
  "G'oya beruvchi": "Генератор идей", "Tanqidchi": "Критик", "Tahlilchi": "Аналитик", "Hamma agentlar": "Все агенты",
};
