#!/usr/bin/env node
// Checks the community bridge catalog (server/catalogo/pontes/*.json) against ponte/catalogo-esquema.json (English;
// a file with the Portuguese field names still passes). Runs in CI on every PR that touches the catalog:
//   node ponte/conferir-catalogo.mjs        (Node 24: it reads the Bridge dictionary straight from the server)
import fs from 'node:fs';
import path from 'node:path';
import { paraIngles } from '../server/src/services/ponte/ingles.ts';

const raiz = path.join(import.meta.dirname, '..');
const esquema = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'catalogo-esquema.json'), 'utf8'));
const pasta = path.join(raiz, 'server', 'catalogo', 'pontes');
const erros = [];
const conferir = (arq, x) => {
  const e = (m) => erros.push(`${arq}: ${m}`);
  if (typeof x !== 'object' || !x || Array.isArray(x)) return e('not an object');
  for (const k of esquema.required) if (!(k in x)) e(`missing "${k}"`);
  for (const k of Object.keys(x)) if (!(k in esquema.properties)) e(`unknown field "${k}"`);
  for (const [k, p] of Object.entries(esquema.properties)) {
    if (!(k in x)) continue;
    const v = x[k];
    if (p.enum && !p.enum.includes(v)) e(`"${k}" not in the list`);
    if (p.type === 'string') {
      if (typeof v !== 'string') { e(`"${k}" must be text`); continue; }
      if (p.minLength && v.length < p.minLength) e(`"${k}" too short`);
      if (p.maxLength && v.length > p.maxLength) e(`"${k}" too long`);
      if (p.pattern && !new RegExp(p.pattern).test(v)) e(`"${k}" wrong format`);
    }
    if (p.type === 'array') {
      if (!Array.isArray(v)) { e(`"${k}" must be a list`); continue; }
      if (p.minItems && v.length < p.minItems) e(`"${k}" is empty`);
      if (p.maxItems && v.length > p.maxItems) e(`"${k}" has too many items`);
      if (p.uniqueItems && new Set(v).size !== v.length) e(`"${k}" repeats items`);
      for (const i of v) {
        if (p.items.enum && !p.items.enum.includes(i)) e(`"${k}": unknown "${i}"`);
        if (p.items.pattern && !new RegExp(p.items.pattern).test(String(i))) e(`"${k}": "${i}" wrong format`);
      }
    }
  }
  if (x.id && `${x.id}.json` !== arq) e('the id must be the file name');
  if (Array.isArray(x.scopes) && x.scopes.includes('body') && x.type === 'other') e('a bridge with a body: say its type (game, robot, vehicle or assistant)');
};
for (const arq of fs.readdirSync(pasta).filter((f) => f.endsWith('.json')).sort()) {
  let x;
  try { x = JSON.parse(fs.readFileSync(path.join(pasta, arq), 'utf8')); } catch { erros.push(`${arq}: invalid JSON`); continue; }
  // em português também vale: confere a versão em inglês
  if (x && typeof x === 'object' && !Array.isArray(x)) x = paraIngles(x);
  conferir(arq, x);
}
if (erros.length) { console.error(erros.join('\n')); process.exit(1); }
console.log(`bridge catalog: ${fs.readdirSync(pasta).filter((f) => f.endsWith('.json')).length} bridges, all good (tudo certo)`);
