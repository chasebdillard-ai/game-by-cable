const ts = require('/tmp/tsx/node_modules/typescript');
const fs = require('fs'), path = require('path');
const dir = '/workspace/work/gbc/games/silent-oath/src';
const out = []; const dyn = [];
const strOf = (n) => (n && (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n))) ? n.text : null;
const strsOf = (n, sf) => {
  if (!n) return null;
  const s = strOf(n); if (s != null) return [s];
  if (ts.isArrayLiteralExpression(n)) { const a = n.elements.map(strOf); return a.every(x => x != null) ? a : null; }
  if (ts.isCallExpression(n) && n.arguments.length === 1) return strsOf(n.arguments[0], sf); // R.pick([...])
  if (ts.isConditionalExpression(n)) { const a = strsOf(n.whenTrue, sf), b = strsOf(n.whenFalse, sf); return a && b ? [...a, ...b] : null; }
  if (ts.isParenthesizedExpression(n)) return strsOf(n.expression, sf);
  return null;
};
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.ts'))) {
  const src = fs.readFileSync(path.join(dir, f), 'utf8');
  const sf = ts.createSourceFile(f, src, ts.ScriptTarget.Latest, true);
  const loc = (n) => `${f}:${sf.getLineAndCharacterOfPosition(n.getStart()).line + 1}`;
  const visit = (n) => {
    if (ts.isObjectLiteralExpression(n)) {
      const p = {}; for (const pr of n.properties) if (ts.isPropertyAssignment(pr) && pr.name && ts.isIdentifier(pr.name)) p[pr.name.text] = pr.initializer;
      if (p.who && p.text) { const w = strOf(p.who), t = strsOf(p.text, sf); if (w != null && t) t.forEach(x => out.push({ who: w, text: x, at: loc(n) })); else dyn.push({ at: loc(n), code: n.getText().slice(0, 200) }); }
    }
    if (ts.isCallExpression(n)) {
      const c = n.expression; const name = ts.isPropertyAccessExpression(c) ? c.name.text : ts.isIdentifier(c) ? c.text : '';
      if (name === 'say') {
        const a = n.arguments;
        if (a.length >= 2) { const w = strOf(a[0]), t = strsOf(a[1], sf); if (w != null && t) t.forEach(x => out.push({ who: w, text: x, at: loc(n) })); else dyn.push({ at: loc(n), code: n.getText().slice(0, 200) }); }
        else if (a.length === 1 && ts.isArrayLiteralExpression(a[0])) { for (const e of a[0].elements) { if (ts.isArrayLiteralExpression(e) && e.elements.length >= 2) { const w = strOf(e.elements[0]), t = strOf(e.elements[1]); if (w != null && t != null) out.push({ who: w, text: t, at: loc(e) }); else dyn.push({ at: loc(e), code: e.getText().slice(0, 200) }); } } }
        else dyn.push({ at: loc(n), code: n.getText().slice(0, 200) });
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
}
fs.writeFileSync('/workspace/work/so-voice/lines_code.json', JSON.stringify(out, null, 1));
console.log('lines', out.length); console.log('dynamic', JSON.stringify(dyn, null, 1));
