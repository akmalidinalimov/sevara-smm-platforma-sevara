"use client";
/** Hisobot ko'rinishi — balandlik mazmunga moslashadi */
export default function ReportFrame({ html }: { html: string }) {
  return (
    <iframe
      title="Hisobot ko'rinishi"
      srcDoc={html}
      data-testid="preview"
      style={{ width: "100%", minHeight: 600, border: "1px solid var(--line)", borderRadius: 16, background: "#fff" }}
      onLoad={(e) => {
        const f = e.currentTarget;
        const h = f.contentDocument?.documentElement.scrollHeight;
        if (h) f.style.height = `${h + 24}px`;
      }}
    />
  );
}
