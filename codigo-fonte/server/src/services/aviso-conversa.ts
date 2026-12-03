/**
 * O aviso do sistema na conversa (rc.51, padronização, ponto 1): uma linha com o código e os valores (a tela escreve a
 * frase no idioma dela, shared/avisos-conversa.ts) e o texto em português de sempre no conteúdo (os canais, a cópia na
 * nuvem e o histórico do agente continuam lendo o texto). Todo aviso do sistema numa conversa passa por aqui.
 */
import type { Db } from '../db/db.ts';
import { clip, id, now } from '../lib/util.ts';
import type { Bus } from './bus.ts';
import { avisoGravado, lerAviso, type CodigoAviso, type ValoresAviso } from '../../../shared/avisos-conversa.ts';
import { msg, type Idioma } from '../lib/i18n.ts';

export type { CodigoAviso, ValoresAviso };
/** O código e os valores de um aviso (o que a tela traduz). */
export interface AvisoDaConversa { c: CodigoAviso; v?: ValoresAviso }

/** Grava o aviso na conversa (cifrado como o conteúdo) e avisa a tela. Volta o id da mensagem. */
export function avisarNaConversa(db: Db, bus: Bus | null, ws: string, conversationId: string, texto: string, aviso: AvisoDaConversa | null,
  opts: { runId?: string | null; limite?: number } = {}): string {
  const mid = id('msg');
  db.run(`INSERT INTO messages (id, workspace_id, conversation_id, role, content, mode, run_id, created_at, aviso) VALUES (?, ?, ?, 'system', ?, 'local', ?, ?, ?)`,
    mid, ws, conversationId, db.seal(ws, clip(texto, opts.limite ?? 4000)), opts.runId ?? null, now(), aviso ? db.seal(ws, avisoGravado(aviso.c, aviso.v ?? {})) : null);
  bus?.publish(ws, 'messages.changed', { conversationId });
  return mid;
}

/**
 * O aviso como vai a um canal (Teams, Telegram, WhatsApp, Discord), em texto, no idioma da pessoa (rc.51, ponto 15): o
 * fim da resposta que não chegou leva a palavra do estado da tela ("Falhou", "Cancelado") e o porquê; o resto, o texto
 * de sempre.
 */
export function textoDoAvisoNoCanal(lang: Idioma | null | undefined, aviso: unknown, texto: string): string {
  const a = aviso ? lerAviso(aviso) : null;
  if (!a) return texto;
  const motivo = typeof a.v.motivo === 'string' && a.v.motivo.trim() ? a.v.motivo.trim() : msg(lang, 'canal.semMotivo');
  if (a.c === 'falhou') return msg(lang, 'canal.comMotivo', { estado: msg(lang, 'estado.falhou'), motivo });
  if (a.c === 'parou') return msg(lang, 'canal.comMotivo', { estado: msg(lang, 'estado.cancelado'), motivo });
  if (a.c === 'interrompeu') return msg(lang, 'canal.comMotivo', { estado: msg(lang, 'estado.cancelado'), motivo: msg(lang, 'canal.voceInterrompeu') });
  return texto;
}

/** "Esperando você no Ergon" (com a quantidade, quando é mais de um), o título dos avisos de "Com você" nos canais. */
export function esperandoNoErgon(lang: Idioma | null | undefined, n = 1): string {
  return n > 1 ? msg(lang, 'canal.esperandoNoErgonN', { estado: msg(lang, 'estado.voce'), n }) : msg(lang, 'canal.esperandoNoErgon', { estado: msg(lang, 'estado.voce') });
}
