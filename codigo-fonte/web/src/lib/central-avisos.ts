/**
 * "Aguardando você" como central única (rc.51, padronização, ponto 10): cada pedido vira um aviso com o tipo do catálogo
 * (os mesmos dos cartões: lib/cartao-tipo.ts) e o trabalho a que pertence (o card, a conversa ou a equipe). A tela filtra
 * por tipo e agrupa por trabalho; aqui só a decisão, sem tela.
 */
import { modeloDeReserva, type TipoCartao } from './cartao-tipo.ts';
import type { Decisions } from './types.ts';

/** De onde veio o aviso (cada um tem os seus botões na tela). */
export type OrigemDoAviso = 'card' | 'proposta' | 'rotina' | 'espera' | 'vinculo' | 'regra';
/** O trabalho do aviso: um card, uma conversa ou a equipe (o resto). */
export interface Trabalho { chave: string; tipo: 'card' | 'conversa' | 'equipe'; id: string | null; numero: number | null; titulo: string | null; agentId: string | null; nome: string | null }
export interface Aviso { chave: string; origem: OrigemDoAviso; id: string; tipo: TipoCartao; trabalho: Trabalho }
/** O filtro da central: todos, um tipo do catálogo, ou as Salas (menções e pedidos de cessão). */
export type FiltroDaCentral = 'todos' | 'salas' | TipoCartao;

/** A ordem dos tipos no filtro: o que pede resposta primeiro, depois o que mexe fora, depois o resto. */
export const ORDEM_DOS_TIPOS: readonly TipoCartao[] = [
  'pergunta', 'tarefa', 'chave', 'acesso', 'envio', 'conta', 'pagamento', 'gasto', 'apagar', 'programa', 'calculo', 'canal',
  'passar', 'rotina', 'regra', 'agente', 'setor', 'memoria', 'lote', 'ajuste',
];

const EQUIPE: Trabalho = { chave: 'equipe', tipo: 'equipe', id: null, numero: null, titulo: null, agentId: null, nome: null };
const doCard = (id: string, numero: number | null, titulo: string | null): Trabalho => ({ chave: `card:${id}`, tipo: 'card', id, numero, titulo, agentId: null, nome: null });
const daConversa = (id: string, agentId: string | null, nome: string | null): Trabalho => ({ chave: `conversa:${id}`, tipo: 'conversa', id, numero: null, titulo: null, agentId, nome });

/** O tipo do card que espera você: pergunta quando pede uma informação; tarefa no resto (aprovar, revisar, repetir). */
export const tipoDoCardEsperando = (need: string): TipoCartao => (need === 'info' ? 'pergunta' : 'tarefa'); // i18n-ok: código do servidor

/** Os avisos da central, na ordem da tela (cards, propostas da equipe, rotinas, perguntas, vínculos, regras). */
export function avisosDaCentral(d: Decisions): Aviso[] {
  const titulos = new Map<string, { numero: number; titulo: string }>();
  for (const c of d.cards) titulos.set(c.id, { numero: c.number, titulo: c.title });
  for (const l of d.linkList) if (!titulos.has(l.task_id)) titulos.set(l.task_id, { numero: l.number, titulo: l.title });
  const card = (id: string, numero?: number | null) => doCard(id, titulos.get(id)?.numero ?? numero ?? null, titulos.get(id)?.titulo ?? null);
  const out: Aviso[] = [];
  for (const c of d.cards) out.push({ chave: `card:${c.id}`, origem: 'card', id: c.id, tipo: tipoDoCardEsperando(c.need), trabalho: card(c.id) });
  const rotina = (k: string) => k === 'routine' || k === 'routine_edit';
  for (const p of d.proposals) {
    const tipo = p.modelo?.tipo ?? modeloDeReserva(p.kind, p.summary).tipo;
    const trabalho = p.task_id ? card(p.task_id, p.task_number) : p.conversation_id ? daConversa(p.conversation_id, p.agent_id, p.agent_name) : EQUIPE;
    out.push({ chave: `proposta:${p.id}`, origem: rotina(p.kind) ? 'rotina' : 'proposta', id: p.id, tipo, trabalho });
  }
  for (const w of d.waiting) out.push({ chave: `espera:${w.id}`, origem: 'espera', id: w.id, tipo: 'pergunta', trabalho: w.conversation_id ? daConversa(w.conversation_id, w.agent_id, w.agent_name) : EQUIPE });
  for (const l of d.linkList) out.push({ chave: `vinculo:${l.id}`, origem: 'vinculo', id: l.id, tipo: 'lote', trabalho: card(l.task_id, l.number) });
  for (const r of d.ruleList) out.push({ chave: `regra:${r.id}`, origem: 'regra', id: r.id, tipo: 'regra', trabalho: EQUIPE });
  return out;
}

/** Os tipos que aparecem, com quantos de cada, na ordem do filtro. */
export function tiposPresentes(avisos: readonly Aviso[]): Array<{ tipo: TipoCartao; n: number }> {
  const n = new Map<TipoCartao, number>();
  for (const a of avisos) n.set(a.tipo, (n.get(a.tipo) ?? 0) + 1);
  const ordem = (t: TipoCartao) => { const i = ORDEM_DOS_TIPOS.indexOf(t); return i < 0 ? ORDEM_DOS_TIPOS.length : i; };
  return [...n].sort((a, b) => ordem(a[0]) - ordem(b[0])).map(([tipo, q]) => ({ tipo, n: q }));
}

/** O filtro que vale: o escolhido, ou "todos" quando o tipo escolhido acabou (decidiu o último). */
export function filtroValido(f: FiltroDaCentral, avisos: readonly Aviso[], salas: number): FiltroDaCentral {
  if (f === 'todos') return f;
  if (f === 'salas') return salas > 0 ? f : 'todos';
  return avisos.some((a) => a.tipo === f) ? f : 'todos';
}

/** Os avisos do filtro, agrupados pelo trabalho (na ordem em que o primeiro de cada grupo aparece; a equipe por último). */
export function agruparPorTrabalho(avisos: readonly Aviso[], f: FiltroDaCentral = 'todos'): Array<{ trabalho: Trabalho; avisos: Aviso[] }> {
  if (f === 'salas') return [];
  const grupos = new Map<string, { trabalho: Trabalho; avisos: Aviso[] }>();
  for (const a of avisos) {
    if (f !== 'todos' && a.tipo !== f) continue;
    const g = grupos.get(a.trabalho.chave);
    if (g) g.avisos.push(a); else grupos.set(a.trabalho.chave, { trabalho: a.trabalho, avisos: [a] });
  }
  const lista = [...grupos.values()];
  return [...lista.filter((g) => g.trabalho.tipo !== 'equipe'), ...lista.filter((g) => g.trabalho.tipo === 'equipe')];
}
