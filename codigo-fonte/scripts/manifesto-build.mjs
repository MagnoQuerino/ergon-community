#!/usr/bin/env node
// Manifesto assinado da build (rc.51, simbiose frente E). Roda na imagem do Ergon, na etapa final da release:
//   node scripts/manifesto-build.mjs <raiz do app> <arquivo da chave privada PEM> <build (o commit curto)>
// A versão do manifesto é a do package.json da raiz mais o build: 1.1.0-rc.51+abc1234.
// Sem a chave (arquivo ausente ou vazio: build de casa, fork), não grava nada e a Ajuda mostra "Sem verificação".
// As regras (o que entra, como assina) são as mesmas com que o app confere: server/src/services/build.ts.
import fs from 'node:fs';
import path from 'node:path';
import { gerarManifesto, MANIFESTO_DA_BUILD } from '../server/src/services/build.ts';

const [raiz, chave, build] = process.argv.slice(2);
if (!raiz || !chave || !build) { console.error('uso: manifesto-build.mjs <raiz> <chave.pem> <build>'); process.exit(2); }
let pem = '';
try { pem = fs.readFileSync(chave, 'utf8').trim(); } catch { pem = ''; }
if (!pem) { console.log('manifesto da build: sem chave de assinatura, a build sai "sem verificação"'); process.exit(0); }
const versao = `${JSON.parse(fs.readFileSync(path.join(raiz, 'package.json'), 'utf8')).version}+${build}`;
const m = gerarManifesto(raiz, versao, pem);
fs.writeFileSync(path.join(raiz, MANIFESTO_DA_BUILD), JSON.stringify(m) + '\n');
console.log(`manifesto da build: ${Object.keys(m.arquivos).length} arquivos, chave ${m.assinatura.key_id}`);
