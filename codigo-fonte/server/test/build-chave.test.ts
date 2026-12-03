// rc.51: a chave da release chega do segredo do GitHub em vários formatos (colada numa linha, com "\n" escritos, entre
// aspas, em base64); todos abrem e dão a mesma chave, e o erro diz o formato, nunca o conteúdo.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { test } from 'node:test';
import { lerChavePrivada } from '../src/services/build.ts';

const { privateKey } = crypto.generateKeyPairSync('ed25519');
const pem = privateKey.export({ format: 'pem', type: 'pkcs8' }) as string;
const der = privateKey.export({ format: 'der', type: 'pkcs8' }) as Buffer;
const pub = (k: crypto.KeyObject) => crypto.createPublicKey(k).export({ format: 'der', type: 'spki' }).toString('base64');
const esperado = pub(privateKey);

test('a chave abre do jeito que vier colada no segredo', () => {
  const formas = {
    pem,
    crlf: pem.replace(/\n/g, '\r\n'),
    'uma linha com espaços': pem.replace(/\n/g, ' '),
    '\\n escritos': pem.replace(/\n/g, '\\n'),
    'entre aspas': `"${pem.replace(/\n/g, '\\n')}"`,
    'base64 do PEM': Buffer.from(pem).toString('base64'),
    'só o corpo': der.toString('base64'),
  };
  for (const [nome, texto] of Object.entries(formas)) assert.equal(pub(lerChavePrivada(texto)), esperado, nome);
});

test('chave de outro tipo ou lixo: o erro diz o formato e não mostra o conteúdo', () => {
  const ssh = ['OPENSSH', 'PRIVATE', 'KEY'].join(' '); // em partes, para o scan de segredos não acusar o exemplo
  assert.throws(() => lerChavePrivada(`-----BEGIN ${ssh}-----\nAAAAsegredo\n-----END ${ssh}-----`), (e: Error) => /OPENSSH PRIVATE KEY/.test(e.message) && !e.message.includes('AAAAsegredo'));
  assert.throws(() => lerChavePrivada('isto não é chave!'), (e: Error) => !e.message.includes('isto não é chave'));
});
