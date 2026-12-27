// Syntax-check every TS/TSX source with the TypeScript transpiler.
// (Full typecheck needs the excluded private data layer.)
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
let bad = 0, n = 0;
function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.tsx?$/.test(e.name)) {
      n++;
      const src = fs.readFileSync(p, 'utf8');
      const out = ts.transpileModule(src, {
        compilerOptions: { target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
        reportDiagnostics: true, fileName: p,
      });
      const errs = (out.diagnostics || []).filter(d => d.category === ts.DiagnosticCategory.Error);
      if (errs.length) { bad++; console.error(p, errs.map(d => ts.flattenDiagnosticMessageText(d.messageText, ' '))); }
    }
  }
}
walk('src');
console.log(`syntax-checked ${n} files, ${bad} with errors`);
process.exit(bad ? 1 : 0);
