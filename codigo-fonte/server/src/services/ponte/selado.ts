/**
 * O canal selado da Ponte (rc.51, simbiose frente F): para usar a ponte pelo relé do Ergon World sem o World ler nada.
 *
 * Pareamento: a ponte deriva uma chave do código de 8 caracteres (que só aparece no app) com scrypt e manda, cifrado com
 * ela (AES-256-GCM), o nome, o tipo e a chave pública X25519 dela. O app acha o código vivo que abre o envelope, pareia,
 * gera o par X25519 dele e responde (cifrado com a mesma chave do código) o token, a ponte e a chave pública dele. Os dois
 * lados combinam a chave da ponte: HKDF-SHA256(X25519, sal = id da ponte). O World vê só bytes.
 *
 * Depois: cada pedido é { k: id da ponte, n, c } com { t, metodo, caminho, corpo, cabecalhos } cifrado (AAD = id da
 * ponte); a resposta volta cifrada (AAD = id + ":r"). Carimbo de até 2 minutos e nonce de uso único (repetição recusada).
 */
import crypto from 'node:crypto';
import { HttpError } from '../../lib/util.ts';

export const SCRYPT_DO_CODIGO = { N: 32768, r: 8, p: 1 } as const;
export const SAL_DO_CODIGO = 'ergon-ponte-selado-v1';
const JANELA_MS = 120_000;

export const normalizarCodigo = (c: string) => String(c ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export const chaveDoCodigo = (codigo: string): Buffer =>
  crypto.scryptSync(normalizarCodigo(codigo), SAL_DO_CODIGO, 32, { ...SCRYPT_DO_CODIGO, maxmem: 256 * SCRYPT_DO_CODIGO.N * SCRYPT_DO_CODIGO.r });

export interface Envelope { n: string; c: string }
export function selar(chave: Buffer, aad: string, dado: unknown): Envelope {
  const n = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', chave, n);
  c.setAAD(Buffer.from(aad));
  const corpo = Buffer.concat([c.update(Buffer.from(JSON.stringify(dado))), c.final(), c.getAuthTag()]);
  return { n: n.toString('base64'), c: corpo.toString('base64') };
}
export function abrir<T = unknown>(chave: Buffer, aad: string, e: Partial<Envelope>): T | null {
  try {
    const n = Buffer.from(String(e.n ?? ''), 'base64'); const tudo = Buffer.from(String(e.c ?? ''), 'base64');
    if (n.length !== 12 || tudo.length < 17) return null;
    const d = crypto.createDecipheriv('aes-256-gcm', chave, n);
    d.setAAD(Buffer.from(aad)); d.setAuthTag(tudo.subarray(tudo.length - 16));
    return JSON.parse(Buffer.concat([d.update(tudo.subarray(0, tudo.length - 16)), d.final()]).toString('utf8')) as T;
  } catch { return null; }
}

/** A chave da ponte: HKDF do segredo X25519 com o id da ponte como sal. */
export function chaveCombinada(minhaPrivada: crypto.KeyObject, publicaDele: string, ponteId: string): Buffer {
  const pub = crypto.createPublicKey({ key: Buffer.from(publicaDele, 'base64'), format: 'der', type: 'spki' });
  if (pub.asymmetricKeyType !== 'x25519') throw new HttpError(400, 'chave', 'A chave da ponte tem de ser X25519.');
  const s = crypto.diffieHellman({ privateKey: minhaPrivada, publicKey: pub });
  return Buffer.from(crypto.hkdfSync('sha256', s, Buffer.from(ponteId), Buffer.from(SAL_DO_CODIGO), 32));
}

/** Nonces vistos (repetição), por 2 minutos. */
export class Vistos {
  private readonly m = new Map<string, number>();
  novo(n: string, agora = Date.now()): boolean {
    if (this.m.size > 50_000) for (const [k, t] of this.m) if (agora - t > JANELA_MS) this.m.delete(k);
    if (this.m.has(n)) return false;
    this.m.set(n, agora); return true;
  }
}
export const dentroDaJanela = (t: unknown, agora = Date.now()) => typeof t === 'number' && Math.abs(agora - t) <= JANELA_MS;
