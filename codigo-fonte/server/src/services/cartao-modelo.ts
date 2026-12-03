/**
 * O modelo fixo de cada cartão de aprovação (rc.50, item 13; protótipo em ergon-world/docs/mockups/cartoes-aprovacao.html).
 * Antes, o cartão era o parágrafo do resumo, todo da mesma cor, com ids no meio do texto (captura de 23/11). Agora cada
 * cartão chega à tela com: o tipo (ícone e cor da família), um título com verbo, até 4 tópicos curtos e os selos fixos;
 * o texto inteiro e o técnico (ids, comando) ficam atrás de "Mostrar detalhes".
 *
 * Montado aqui, a partir do que cada tipo já guarda (o payload), nunca adivinhado pela tela. O agente não escreve o
 * cartão: o servidor monta.
 */
import type { Db } from '../db/db.ts';
import { ehGrau, grauDoComando, type Grau } from '../../../shared/grau.ts';
import { grauDoKind, selosDoKind, tipoDoGrau, tipoDoKind, type ModeloCartao, type SeloCartao, type TipoCartao } from '../../../shared/cartao-modelo.ts';

export type { ModeloCartao, TipoCartao } from '../../../shared/cartao-modelo.ts';
export type Selo = SeloCartao;

const TITULO_MAX = 90;
const TOPICO_MAX = 110;
const TOPICOS_MAX = 4;

/** ids e códigos que a pessoa não precisa ler no cartão (eles ficam em "Mostrar detalhes"). */
const ID = /\b(?:[a-z]{2,12}:)?[A-Za-z0-9_-]{22,}\b|\b(?:apr|tsk|cnv|art|agt|rtn|sec|int|trn|run|lib)_[0-9a-f]{12,}\b/g;
export const semIds = (t: string): string => t.replace(ID, '').replace(/\s+([,.;:)])/g, '$1').replace(/\(\s*\)/g, '').replace(/[ \t]{2,}/g, ' ').trim();
const curto = (t: string, max: number): string => {
  const s = semIds(t).replace(/\s+/g, ' ').trim().replace(/[.:;,\s]+$/, '');
  return s.length <= max ? s : `${s.slice(0, max - 1).trimEnd()}…`;
};
const linhas = (t: string): string[] => String(t ?? '').split('\n').map((l) => l.trim()).filter(Boolean);

/** A ação de gestão pelo prefixo do id (agente.criar → agente). */
export function tipoDaGestao(acao: string): TipoCartao {
  const a = acao.split('.')[0];
  return a === 'agente' ? 'agente' : a === 'setor' ? 'setor' : a === 'rotina' ? 'rotina' : a === 'tarefa' || a === 'quadro' ? 'tarefa'
    : a === 'memoria' ? 'memoria' : a === 'conector' || a === 'conexao' || a === 'conta' ? 'conta' : a === 'seguranca' || a === 'acesso' ? 'acesso' : 'ajuste';
}

/** O modelo de um cartão a partir do tipo, do resumo gravado e do payload (que nunca vai à tela). */
export function modeloDoCartao(db: Db, x: { kind: string; summary: string; payload?: string | null }): ModeloCartao {
  let p: Record<string, unknown> = {};
  try { p = x.payload ? JSON.parse(x.payload) as Record<string, unknown> : {}; } catch { p = {}; }
  const ls = linhas(x.summary);
  const base = (tipo: TipoCartao, titulo: string, topicos: string[], selos: Selo[] = [], grau: Grau | null = null): ModeloCartao => ({
    tipo: grau ? tipoDoGrau(grau) : tipo, titulo: curto(titulo, TITULO_MAX), topicos: topicos.map((t) => curto(t, TOPICO_MAX)).filter(Boolean).slice(0, TOPICOS_MAX),
    // rc.51: pedido de grau máximo leva a classe e o selo, sempre
    selos: grau && !selos.includes('grauMaximo') ? [...selos, 'grauMaximo'] : selos, ...(grau ? { grau } : {}),
  });

  if (x.kind === 'conexao') {
    // o payload: { conexao, conta, detalhe, resumo, porque, acaoId }; o risco e a origem estão na linha da ação
    const a = typeof p.acaoId === 'string' ? db.get<{ risco: string; origem: string; leu_de_fora: number; grau: string | null }>('SELECT risco, origem, leu_de_fora, grau FROM conexao_acoes WHERE id = ?', p.acaoId) : undefined;
    const tipo: TipoCartao = a?.risco === 'enviar' ? 'envio' : a?.risco === 'apagar' ? 'apagar' : 'conta';
    const selos: Selo[] = [a?.origem === 'pessoa' ? 'pedidoSeu' : 'iniciativa'];
    if (a?.leu_de_fora) selos.push('deFora');
    if (a?.risco === 'enviar') selos.push('envia');
    if (a?.risco === 'apagar') selos.push('apaga');
    const detalhe = String(p.detalhe ?? '').split(/\s·\s|\n/).filter(Boolean);
    return base(tipo, String(p.resumo ?? ls.at(-1) ?? ''), [[p.conexao, p.conta].filter(Boolean).join(' · '), ...detalhe, p.porque ? `Pede porque ${p.porque}` : ''].map(String), selos, ehGrau(a?.grau) ? a!.grau as Grau : null);
  }
  if (x.kind === 'gestao') {
    // "Aristóteles quer: Criar um agente." e uma linha por campo; o fim ("Nada muda até você aplicar.") sai
    const acao = String(p.acao ?? '');
    const corpo = ls.filter((l) => !/^Nada muda até você aplicar/.test(l));
    const titulo = (/\bquer:\s*(.+)$/.exec(corpo[0] ?? '')?.[1]) ?? corpo[0] ?? '';
    return base(tipoDaGestao(acao), titulo, corpo.slice(1), ['validado']);
  }
  if (x.kind === 'aprovacao') {
    const r = String(p.risco ?? '');
    const selos: Selo[] = [];
    const resumo = ls[0] ?? '';
    // a etiqueta que o cartão mostra (aprovacao-cartao.ts) vira o selo e escolhe o ícone
    const calcula = /só calcula/.test(x.summary) || r === 'calcula';
    if (calcula) selos.push('soCalcula');
    const grau = ehGrau(p.grau) ? p.grau : grauDoComando(String(p.comando ?? ''));
    return base(calcula ? 'calculo' : 'programa', resumo, ls.slice(1), selos, grau);
  }
  const tipo = tipoDoKind(x.kind);
  // o resto: a primeira linha é o título; as outras (ou as partes separadas por " · ") são os tópicos
  const [primeira = '', ...resto] = ls;
  const [titulo, ...partes] = primeira.split(/\s+—\s+|\s·\s/);
  return base(tipo, titulo, [...partes, ...resto], selosDoKind(x.kind), grauDoKind(x.kind));
}
