const ts = require("typescript");
const fs = require("fs"), path = require("path");
const files = require("child_process").execSync("find src/app src/lib -name '*.tsx' -o -name '*.ts' | grep -v generated", { encoding: "utf8" }).trim().split("\n");
const out = new Map();
const skipAttr = new Set(["className", "href", "key", "id", "name", "type", "data-testid", "htmlFor", "autoComplete", "accept", "method", "role", "src", "rel", "target", "lang", "encType", "inputMode", "pattern", "d", "fill", "stroke", "viewBox", "xmlns", "strokeWidth", "strokeLinecap", "fontFamily", "textAnchor", "dominantBaseline"]);
const isText = (s) => /[A-Za-zʻ']/.test(s) && /[a-z]{2,}/i.test(s) && !/^[a-z0-9_\-./:@?=&#%+]+$/.test(s) && !/^(use client|use server)$/.test(s);
for (const f of files) {
  const src = fs.readFileSync(process.cwd() + "/" + f, "utf8");
  const sf = ts.createSourceFile(f, src, ts.ScriptTarget.Latest, true, f.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const add = (s, kind) => { s = s.replace(/\s+/g, " ").trim(); if (s && isText(s.replace(/\{\}/g, "")) && s.length < 400) { if (!out.has(s)) out.set(s, new Set()); out.get(s).add(f.replace("src/app/", "")); } };
  const visit = (n) => {
    if (ts.isJsxText(n)) add(n.getText().replace(/&apos;/g, "'").replace(/&quot;/g, '"'), "jsx");
    else if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) {
      const p = n.parent;
      if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p) || (ts.isJsxAttribute(p) && skipAttr.has(p.name.getText())) || ts.isExternalModuleReference?.(p)) return;
      if (ts.isCallExpression(p) && /^(require|import|querySelector|querySelectorAll|getAttribute|setAttribute|addEventListener|removeEventListener|get|has|set|startsWith|endsWith|includes|split|join|replace|padStart|toLocaleString|revalidatePath|redirect|fetch)$/.test(p.expression.name?.getText?.() ?? p.expression.getText())) { if (!/[ʻ']|\s/.test(n.text)) return; }
      if (ts.isPropertyAssignment(p) && p.initializer !== n) return;
      if (ts.isElementAccessExpression(p)) return;
      if (ts.isBinaryExpression(p) && /===|!==|==/.test(p.operatorToken.getText())) return;
      if (ts.isCaseClause(p)) return;
      if (ts.isLiteralTypeNode(p)) return;
      add(n.text, "str");
    } else if (ts.isTemplateExpression(n)) {
      if (ts.isJsxAttribute(n.parent) && skipAttr.has(n.parent.name.getText())) return;
      const pat = n.head.text + n.templateSpans.map((s) => "{}" + s.literal.text).join("");
      add("§" + pat, "tpl");
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
}
const arr = [...out.entries()].map(([s, f]) => ({ s, f: [...f].slice(0, 2).join(",") }));
fs.writeFileSync("scripts/i18n/strings.json", JSON.stringify(arr, null, 1));
console.log(arr.length, arr.reduce((a, b) => a + b.s.length, 0));
