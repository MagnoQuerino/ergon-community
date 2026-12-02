#!/usr/bin/env node
// Gera o par de chaves da release (Ed25519) para o selo da build (rc.51, simbiose frente E). Rodar UMA vez, no
// computador do responsável pela release:
//   node scripts/chave-da-build.mjs <arquivo da chave privada a criar>
// - a privada (PEM) vai para o segredo ERGON_BUILD_SIGNING_KEY do repositório no GitHub e depois é guardada offline;
// - a pública (linha impressa) entra em BUILD_KEYS, em server/src/services/build.ts.
import crypto from 'node:crypto';
import fs from 'node:fs';

const destino = process.argv[2];
if (!destino) { console.error('uso: chave-da-build.mjs <arquivo da chave privada>'); process.exit(2); }
if (fs.existsSync(destino)) { console.error(`${destino} já existe: não sobrescrevo uma chave`); process.exit(1); }
const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
fs.writeFileSync(destino, privateKey.export({ format: 'pem', type: 'pkcs8' }), { mode: 0o600 });
const spki = publicKey.export({ format: 'der', type: 'spki' }).toString('base64');
const id = crypto.createHash('sha256').update(Buffer.from(spki, 'base64')).digest('hex').slice(0, 16);
console.log(`chave privada: ${destino} (ponha no segredo ERGON_BUILD_SIGNING_KEY)`);
console.log(`em BUILD_KEYS (server/src/services/build.ts):\n  '${id}': '${spki}',`);
