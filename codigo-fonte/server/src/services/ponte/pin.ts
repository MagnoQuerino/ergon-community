/**
 * O PIN digitado do grau máximo (rc.51, simbiose §2.2). A pessoa define o PIN em Segurança (no app); ele vale para todas
 * as pontes dela que usam PIN. A ponte nunca manda o PIN: pede um desafio, deriva a chave do PIN com scrypt (o sal vem
 * no desafio) e responde com HMAC-SHA256(chave, desafio). O Ergon guarda só o sal e a chave derivada (cifrada).
 *
 * 5 erros seguidos trancam o grau máximo daquela ponte até a pessoa destrancar no app. O PIN não aparece em registro,
 * erro, evento nem no tráfego.
 *
 * Na ponte (SDK):  chave = scrypt(pin, base64(sal), N=32768, r=8, p=1, 32 bytes)
 *                  prova = hex(HMAC-SHA256(chave, desafio))
 */
import crypto from 'node:crypto';
import type { Db } from '../../db/db.ts';
import { HttpError, now } from '../../lib/util.ts';
import { audit, type Bus } from '../bus.ts';
import type { PonteRow } from './nucleo.ts';

export const PIN_SCRYPT = { N: 32768, r: 8, p: 1, tamanho: 32 } as const;
export const PIN_ERROS_MAX = 5;
const DESAFIO_MS = 2 * 60_000;
const PIN = /^\d{4,12}$/;

export const derivarChaveDoPin = (pin: string, sal: Buffer): Buffer =>
  crypto.scryptSync(pin, sal, PIN_SCRYPT.tamanho, { N: PIN_SCRYPT.N, r: PIN_SCRYPT.r, p: PIN_SCRYPT.p, maxmem: 128 * PIN_SCRYPT.N * PIN_SCRYPT.r * 2 });
export const provaDoPin = (chave: Buffer, desafio: string): string => crypto.createHmac('sha256', chave).update(desafio).digest('hex');

export class PinsDaPonte {
  private readonly db: Db; private readonly bus: Bus;
  private readonly desafios = new Map<string, { ponte: string; expira: number }>();
  constructor(db: Db, bus: Bus) { this.db = db; this.bus = bus; }

  // ---------- no app (Segurança): definir, trocar, tirar
  tem(ws: string, userId: string): boolean { return !!this.db.get('SELECT 1 AS x FROM ponte_pin WHERE workspace_id = ? AND user_id = ?', ws, userId); }
  definir(ws: string, userId: string, pin: string): void {
    if (!PIN.test(pin)) throw new HttpError(400, 'pin', 'O PIN tem de 4 a 12 números.');
    if (/^(\d)\1+$/.test(pin) || '0123456789012'.includes(pin) || '9876543210987'.includes(pin)) throw new HttpError(400, 'pin_fraco', 'Escolha um PIN menos óbvio (nada de 1111 ou 1234).');
    const sal = crypto.randomBytes(16);
    const chave = derivarChaveDoPin(pin, sal).toString('base64');
    this.db.run(`INSERT INTO ponte_pin (workspace_id, user_id, sal, chave, updated_at) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT (workspace_id, user_id) DO UPDATE SET sal = excluded.sal, chave = excluded.chave, updated_at = excluded.updated_at`, ws, userId, sal.toString('base64'), this.db.seal(ws, chave), now());
    // PIN novo: as pontes dela voltam a ter as 5 tentativas
    this.db.run('UPDATE pontes SET pin_erros = 0 WHERE workspace_id = ? AND user_id = ?', ws, userId);
    audit(this.db, this.bus, { workspaceId: ws, actorType: 'user', actorId: userId, action: 'seguranca.pin', result: 'PIN das pontes definido' });
  }
  tirar(ws: string, userId: string): void {
    this.db.run('DELETE FROM ponte_pin WHERE workspace_id = ? AND user_id = ?', ws, userId);
    audit(this.db, this.bus, { workspaceId: ws, actorType: 'user', actorId: userId, action: 'seguranca.pin', result: 'PIN das pontes removido' });
  }

  // ---------- na ponte: o desafio e a prova
  desafio(p: PonteRow): { desafio: string; sal: string; scrypt: typeof PIN_SCRYPT; expira_em: string } {
    const r = this.db.get<{ sal: string }>('SELECT sal FROM ponte_pin WHERE workspace_id = ? AND user_id = ?', p.workspace_id, p.user_id);
    if (!r) throw new HttpError(409, 'sem_pin_definido', 'A pessoa ainda não definiu o PIN das pontes (no app: Segurança › PIN).');
    if (p.grau_trancado_em) throw new HttpError(423, 'grau_trancado', 'O grau máximo desta ponte está trancado (5 PINs errados). Destranque no app, em Conexões › Pontes.');
    const agora = Date.now();
    for (const [k, v] of this.desafios) if (v.expira < agora) this.desafios.delete(k);
    const desafio = crypto.randomBytes(24).toString('base64url');
    this.desafios.set(desafio, { ponte: p.id, expira: agora + DESAFIO_MS });
    return { desafio, sal: r.sal, scrypt: PIN_SCRYPT, expira_em: new Date(agora + DESAFIO_MS).toISOString() };
  }

  /** Confere a prova (uso único). Errou: conta; no 5º erro seguido, tranca o grau máximo desta ponte. */
  conferir(p: PonteRow, prova: { desafio?: unknown; prova?: unknown } | undefined): void {
    if (p.grau_trancado_em) throw new HttpError(423, 'grau_trancado', 'O grau máximo desta ponte está trancado (5 PINs errados). Destranque no app, em Conexões › Pontes.');
    const desafio = typeof prova?.desafio === 'string' ? prova.desafio : '';
    const h = typeof prova?.prova === 'string' ? prova.prova : '';
    const d = this.desafios.get(desafio);
    if (!d || d.ponte !== p.id || d.expira < Date.now()) throw new HttpError(403, 'precisa_pin', 'Este pedido é de grau máximo: peça um desafio (GET /ponte/v1/pin/desafio) e mande a prova do PIN digitado.');
    this.desafios.delete(desafio);
    const r = this.db.get<{ chave: string }>('SELECT chave FROM ponte_pin WHERE workspace_id = ? AND user_id = ?', p.workspace_id, p.user_id);
    let ok = false;
    if (r && /^[0-9a-f]{64}$/.test(h)) {
      const esperado = provaDoPin(Buffer.from(r.chave, 'base64'), desafio);
      ok = crypto.timingSafeEqual(Buffer.from(esperado, 'hex'), Buffer.from(h, 'hex'));
    }
    if (ok) { this.db.run('UPDATE pontes SET pin_erros = 0 WHERE id = ?', p.id); return; }
    const erros = (this.db.get<{ n: number }>('SELECT pin_erros AS n FROM pontes WHERE id = ?', p.id)?.n ?? 0) + 1;
    const trancou = erros >= PIN_ERROS_MAX;
    this.db.run('UPDATE pontes SET pin_erros = ?, grau_trancado_em = ? WHERE id = ?', erros, trancou ? now() : null, p.id);
    if (trancou) {
      audit(this.db, this.bus, { workspaceId: p.workspace_id, actorType: 'system', action: 'ponte.grau_trancado', targetType: 'ponte', targetId: p.id, result: `grau máximo da ponte "${p.nome}" trancado: ${PIN_ERROS_MAX} PINs errados` });
      this.bus.publish(p.workspace_id, 'pontes.changed', {});
      throw new HttpError(423, 'grau_trancado', 'PIN errado 5 vezes: o grau máximo desta ponte foi trancado. Destranque no app, em Conexões › Pontes.');
    }
    throw new HttpError(403, 'pin_errado', `PIN errado. Restam ${PIN_ERROS_MAX - erros} tentativa(s) antes de trancar.`);
  }

  /** No app: destrancar o grau máximo de uma ponte. */
  destrancar(ws: string, userId: string, p: PonteRow): void {
    this.db.run('UPDATE pontes SET pin_erros = 0, grau_trancado_em = NULL WHERE id = ?', p.id);
    audit(this.db, this.bus, { workspaceId: ws, actorType: 'user', actorId: userId, action: 'ponte.grau_destrancado', targetType: 'ponte', targetId: p.id, result: `grau máximo da ponte "${p.nome}" destrancado` });
    this.bus.publish(ws, 'pontes.changed', {});
  }
}
