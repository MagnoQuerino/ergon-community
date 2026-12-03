#!/usr/bin/env node
// Confere o catálogo de pontes da comunidade (server/catalogo/pontes/*.json) contra ponte/catalogo-esquema.json.
// Roda na CI de todo PR que mexe no catálogo:   node ponte/conferir-catalogo.mjs
import fs from 'node:fs';
import path from 'node:path';

const raiz = path.join(import.meta.dirname, '..');
const esquema = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'catalogo-esquema.json'), 'utf8'));
const pasta = path.join(raiz, 'server', 'catalogo', 'pontes');
const erros = [];
const conferir = (arq, x) => {
  const e = (m) => erros.push(`${arq}: ${m}`);
  if (typeof x !== 'object' || !x || Array.isArray(x)) return e('não é um objeto');
  for (const k of esquema.required) if (!(k in x)) e(`falta "${k}"`);
  for (const k of Object.keys(x)) if (!(k in esquema.properties)) e(`campo desconhecido "${k}"`);
  for (const [k, p] of Object.entries(esquema.properties)) {
    if (!(k in x)) continue;
    const v = x[k];
    if (p.enum && !p.enum.includes(v)) e(`"${k}" fora da lista`);
    if (p.type === 'string') {
      if (typeof v !== 'string') { e(`"${k}" tem de ser texto`); continue; }
      if (p.minLength && v.length < p.minLength) e(`"${k}" curto demais`);
      if (p.maxLength && v.length > p.maxLength) e(`"${k}" longo demais`);
      if (p.pattern && !new RegExp(p.pattern).test(v)) e(`"${k}" fora do formato`);
    }
    if (p.type === 'array') {
      if (!Array.isArray(v)) { e(`"${k}" tem de ser lista`); continue; }
      if (p.minItems && v.length < p.minItems) e(`"${k}" vazio`);
      if (p.maxItems && v.length > p.maxItems) e(`"${k}" com itens demais`);
      if (p.uniqueItems && new Set(v).size !== v.length) e(`"${k}" repete itens`);
      for (const i of v) {
        if (p.items.enum && !p.items.enum.includes(i)) e(`"${k}": "${i}" desconhecido`);
        if (p.items.pattern && !new RegExp(p.items.pattern).test(String(i))) e(`"${k}": "${i}" fora do formato`);
      }
    }
  }
  if (x.id && `${x.id}.json` !== arq) e('o id tem de ser o nome do arquivo');
  if (Array.isArray(x.escopos) && x.escopos.includes('corpo') && x.tipo === 'outro') e('ponte com corpo: diga o tipo (jogo, robo, veiculo ou assistente)');
};
for (const arq of fs.readdirSync(pasta).filter((f) => f.endsWith('.json')).sort()) {
  let x;
  try { x = JSON.parse(fs.readFileSync(path.join(pasta, arq), 'utf8')); } catch { erros.push(`${arq}: JSON inválido`); continue; }
  conferir(arq, x);
}
if (erros.length) { console.error(erros.join('\n')); process.exit(1); }
console.log(`catálogo de pontes: ${fs.readdirSync(pasta).filter((f) => f.endsWith('.json')).length} pontes, tudo certo`);
