/**
 * O cartão de rotina com modelo (rc.51, padronização, ponto 6): gatilho com ícone, quando, de onde lê, para onde entrega,
 * a última execução com o selo do dicionário (lib/estados.ts), os ajustes em lista (rc.50, item 10) e o histórico como
 * linha do tempo, agrupado por dia. Aqui só as decisões; a tela traduz.
 */
import { estadoDe, type Estado } from './estados.ts';
import type { RoutineTrigger } from './types.ts';

/** O ícone do gatilho (lib/icones.ts): no horário, o relógio; quando você pede, o play. */
export const iconeDoGatilho = (g: RoutineTrigger | { kind: string }): string => (g.kind === 'schedule' ? 'clock' : 'play');

/** O selo da última execução: rodando agora é "Em andamento"; senão, a palavra do dicionário para o estado dela. */
export function estadoDaUltima(r: { running?: boolean; last?: { status: string } | null }): Estado | null {
  if (r.running) return 'andamento';
  return estadoDe('execucao', r.last?.status);
}

/** Os ajustes da rotina, um por item (a rotina de antes tinha um texto só: vira um item). */
export function ajustesDaRotina(c: { ajustes?: Array<{ texto: string }>; extra?: string }): string[] {
  const lista = c.ajustes?.length ? c.ajustes.map((a) => a.texto) : c.extra ? [c.extra] : [];
  return lista.map((x) => x.trim()).filter(Boolean);
}

/** O dia local (AAAA-MM-DD) de um instante, para agrupar o histórico; data inválida fica no grupo "". */
export function diaLocal(iso: string | null | undefined): string {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return '';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** O histórico em dias, na ordem em que veio (o servidor manda das mais novas para as mais antigas). */
export function porDia<T extends { started_at?: string | null; created_at: string }>(execucoes: readonly T[]): Array<{ dia: string; itens: T[] }> {
  const grupos: Array<{ dia: string; itens: T[] }> = [];
  for (const x of execucoes) {
    const dia = diaLocal(x.started_at ?? x.created_at);
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && ultimo.dia === dia) ultimo.itens.push(x); else grupos.push({ dia, itens: [x] });
  }
  return grupos;
}
