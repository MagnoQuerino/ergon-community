/**
 * Ajustes de uma rotina em lista (rc.50, item 10). Antes, os ajustes eram um texto só de até 600 caracteres: cada ajuste
 * novo tinha de ser gravado junto com todos os anteriores no mesmo campo, e a rotina que já tinha quadros, contas e
 * regras ficava sem espaço para melhorar (o caso de 23/11). Agora cada ajuste é um item, de até AJUSTE_MAX caracteres;
 * o total não tem teto de produto (tarefa grande gasta mais, mas não é proibida). `config.extra` continua existindo e é
 * sempre o texto que vai ao modelo, montado da lista atual: o histórico das versões (routine_versions) nunca vai.
 */
import { id as novoId, now } from '../lib/util.ts';

/** Um ajuste por envio: o bastante para uma regra detalhada (o fundador pediu 4.000). */
export const AJUSTE_MAX = 4000;
/** Só um freio contra laço ou abuso; não um limite de uso. */
export const AJUSTES_MAX = 200;

export interface AjusteRotina { id: string; texto: string; em: string }
/** O que muda na lista. `substituir` troca a lista inteira (o texto único de antes vira um item). */
export interface MudancaAjustes { acrescentar?: string[]; editar?: Array<{ id: string; texto: string }>; remover?: string[]; substituir?: string[] }

const limpo = (t: string) => t.replace(/\r\n?/g, '\n').trim();

/** A lista atual; rotina de antes da rc.50 (só o texto) vira um item, sem perder nada. */
export function ajustesDe(c: { ajustes?: AjusteRotina[]; extra?: string } | null | undefined): AjusteRotina[] {
  if (Array.isArray(c?.ajustes)) return c!.ajustes.filter((a) => a && typeof a.texto === 'string' && a.texto.trim());
  const t = limpo(c?.extra ?? '');
  return t ? [{ id: 'aj_inicial', texto: t, em: '' }] : [];
}

/** O texto que vai ao modelo: um ajuste sai como está; vários, um por linha. */
export function textoDosAjustes(lista: readonly AjusteRotina[]): string {
  if (lista.length <= 1) return lista[0]?.texto ?? '';
  return lista.map((a) => `- ${a.texto.replace(/\n/g, '\n  ')}`).join('\n');
}

/** Erro que a rota mostra à pessoa (e a gestão devolve ao agente) quando um ajuste passa do limite. */
export class AjusteGrande extends Error {
  readonly tamanho: number;
  constructor(tamanho: number) { super(`um ajuste tem ${tamanho} caracteres; o máximo por ajuste é ${AJUSTE_MAX}: divida em dois ajustes`); this.tamanho = tamanho; }
}

function conferir(t: string): string {
  const x = limpo(t);
  if (x.length > AJUSTE_MAX) throw new AjusteGrande(x.length);
  return x;
}

/** Aplica a mudança e devolve a lista nova (nunca corta texto em silêncio: o grande demais é recusado). */
export function mudarAjustes(atual: readonly AjusteRotina[], m: MudancaAjustes): AjusteRotina[] {
  const em = now();
  let lista: AjusteRotina[] = m.substituir ? m.substituir.map(conferir).filter(Boolean).map((texto) => ({ id: novoId('aj'), texto, em })) : [...atual];
  if (m.remover?.length) { const fora = new Set(m.remover); lista = lista.filter((a) => !fora.has(a.id)); }
  for (const e of m.editar ?? []) {
    const texto = conferir(e.texto);
    lista = texto ? lista.map((a) => (a.id === e.id ? { ...a, texto, em } : a)) : lista.filter((a) => a.id !== e.id);
  }
  for (const t of m.acrescentar ?? []) {
    const texto = conferir(t);
    // o mesmo ajuste duas vezes não duplica (o agente que repete o pedido)
    if (texto && !lista.some((a) => a.texto === texto)) lista.push({ id: novoId('aj'), texto, em });
  }
  return lista.slice(0, AJUSTES_MAX);
}
