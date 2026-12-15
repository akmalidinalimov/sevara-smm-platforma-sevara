import type { ReactNode } from "react";

/** Zavod sahifasi tablari: har modul o'z *-tab.tsx faylida `tabs` eksport qiladi. */
export type ZavodBrand = { id: number; slug: string; name: string };
export type ZavodTab = { key: string; label: string; order: number; render: (p: { brand: ZavodBrand; sp: Record<string, string | undefined> }) => Promise<ReactNode> | ReactNode };
