// The SDKs and examples (MIT) stand on their own: they import nothing from the Ergon app (PolyForm Noncommercial).
// JavaScript: only node: built-ins and files inside sdk/ or examples/. Python: only the standard library and cryptography.
//   node ponte/conferir-sdk.mjs
import fs from 'node:fs';
import path from 'node:path';

const aqui = import.meta.dirname;
const problemas = [];
const arquivos = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.name === 'node_modules' || e.name === '__pycache__' ? [] : e.isDirectory() ? arquivos(path.join(dir, e.name)) : [path.join(dir, e.name)]);
const permitidos = [path.join(aqui, 'sdk'), path.join(aqui, 'examples')];
const PY_OK = new Set(['__future__', 'base64', 'hashlib', 'hmac', 'json', 'os', 'sys', 'time', 'typing', 'urllib', 'subprocess', 'threading', 'cryptography', 'ergon_bridge']);

for (const f of permitidos.flatMap(arquivos)) {
  // comments do not count (the usage example in a header shows the published package name)
  const texto = fs.readFileSync(f, 'utf8').replace(/^\s*(\/\/|#).*$/gm, '');
  const rel = path.relative(aqui, f);
  if (/\.(mjs|js|cjs|html)$/.test(f)) {
    for (const m of texto.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)['"]([^'"]+)['"]/g)) {
      const alvo = m[1];
      if (alvo.startsWith('node:')) continue;
      if (alvo.startsWith('.')) {
        const destino = path.resolve(path.dirname(f), alvo);
        if (permitidos.some((p) => destino.startsWith(p + path.sep))) continue;
      }
      problemas.push(`${rel}: imports ${alvo}`);
    }
  } else if (f.endsWith('.py')) {
    for (const m of texto.matchAll(/^\s*(?:from\s+([\w.]+)\s+import|import\s+([\w.]+))/gm)) {
      const raiz = (m[1] ?? m[2]).split('.')[0];
      if (!PY_OK.has(raiz)) problemas.push(`${rel}: imports ${raiz}`);
    }
  }
}
for (const d of ['sdk/js', 'sdk/python', 'examples']) if (!/^MIT License/.test(fs.readFileSync(path.join(aqui, d, 'LICENSE'), 'utf8'))) problemas.push(`${d}: LICENSE is not MIT`);

if (problemas.length) { console.error(problemas.join('\n')); process.exit(1); }
console.log('SDKs and examples: standalone, MIT');
