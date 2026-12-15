import { Fragment, type ReactNode } from "react";

/** Xavfsiz mini Markdown (HTML ishlatilmaydi): ## sarlavha, **qalin**, 1./- ro'yxat, paragraf */
const inline = (s: string): ReactNode[] => s.split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.startsWith("**") && p.endsWith("**") && p.length > 4 ? <b key={i}>{p.slice(2, -2)}</b> : <Fragment key={i}>{p}</Fragment>));

export default function MiniMd({ text, ...rest }: { text: string } & React.HTMLAttributes<HTMLDivElement>) {
  const out: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  const flush = () => {
    if (!list) return;
    const items = list.items.map((x, i) => <li key={i}>{inline(x)}</li>);
    out.push(list.ordered ? <ol key={out.length} style={{ margin: "0 0 10px", paddingLeft: 22 }}>{items}</ol> : <ul key={out.length} style={{ margin: "0 0 10px", paddingLeft: 22 }}>{items}</ul>);
    list = null;
  };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    const h = line.match(/^#{1,4}\s+(.*)$/);
    const ol = line.match(/^\d+[.)]\s+(.*)$/);
    const ul = line.match(/^[-*•]\s+(.*)$/);
    if (ol || ul) {
      const ordered = !!ol;
      if (list && list.ordered !== ordered) flush();
      if (!list) list = { ordered, items: [] };
      list.items.push((ol ?? ul)![1]);
      continue;
    }
    flush();
    if (!line) continue;
    if (h) out.push(<h4 key={out.length} style={{ margin: "4px 0 8px" }}>{inline(h[1])}</h4>);
    else out.push(<p key={out.length} style={{ margin: "0 0 10px" }}>{inline(line)}</p>);
  }
  flush();
  return <div {...rest}>{out}</div>;
}
