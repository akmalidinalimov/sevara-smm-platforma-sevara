import type { Metadata, Viewport } from "next";
import "@fontsource/work-sans/400.css";
import "@fontsource/work-sans/500.css";
import "@fontsource/work-sans/600.css";
import "@fontsource/work-sans/700.css";
import "@fontsource/work-sans/800.css";
import "@fontsource/inter/400.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "@fontsource/montserrat/400.css";
import "@fontsource/montserrat/600.css";
import "@fontsource/montserrat/700.css";
import "./globals.css";
import { currentUser } from "@/lib/auth";
import { getPrefs, prefAttrs } from "@/lib/settings";
import { cookies } from "next/headers";
import Translator from "./translator";

export const metadata: Metadata = {
  title: "Sevara Shuhratbekovna SMM agentligi",
  description: "AI SMM Studio",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#1DBD10" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const u = await currentUser().catch(() => null);
  const prefs = u ? await getPrefs(u.id) : null;
  const attrs = prefAttrs(prefs);
  const raw = prefs ? prefs.lang : (await cookies()).get("lang")?.value;
  const lang = raw === "ru" ? "ru" : raw === "uzc" ? "uzc" : "uz";
  return (
    <html lang={lang === "uzc" ? "uz-Cyrl" : lang} {...attrs}>
      <body>
        {children}
        {lang !== "uz" && <Translator mode={lang} />}
      </body>
    </html>
  );
}
