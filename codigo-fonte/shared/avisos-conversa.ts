/**
 * Os avisos do sistema na conversa (rc.51, padronização, ponto 1), iguais no servidor e na tela. O servidor grava o
 * código e os valores (messages.aviso) junto do texto em português de sempre (messages.content: o que os canais, a
 * cópia na nuvem e o histórico do agente leem); a tela desenha uma linha de evento (web/src/components/LinhaEvento.tsx)
 * com a frase do dicionário (`conversas.aviso.<codigo>`), no idioma dela. Mensagem de antes, sem código: o texto.
 *
 * Cada código diz o tipo (o ícone e a cor, os mesmos dos cartões) e se é um problema (o ícone de falha). Os valores
 * `lista`, `motivo` e `trecho` são o que abre no clique: o texto que veio do trabalho (nomes, títulos, o porquê).
 */
import type { TipoCartao } from './cartao-modelo.ts';

export interface DefAviso { tipo: TipoCartao; falhou?: boolean; cancelado?: boolean }

export const AVISOS = {
  // cards que a conversa abriu e o andamento deles
  planoDoCard: { tipo: 'tarefa' },
  cardTerminou: { tipo: 'tarefa' },
  cardsAbertos: { tipo: 'lote' },
  pediuAjuda: { tipo: 'passar' },
  cardsRenomeados: { tipo: 'tarefa' },
  cardsForaDoQuadro: { tipo: 'tarefa', falhou: true },
  cardCancelado: { tipo: 'tarefa', cancelado: true },
  // a ação que a conversa fez (o resumo vem do servidor)
  acaoFeita: { tipo: 'tarefa' },
  acoesNaoFeitas: { tipo: 'ajuste', falhou: true },
  // cartões decididos em que o agente não pôde continuar
  conexaoRecusada: { tipo: 'acesso', cancelado: true },
  aprovouSemContinuar: { tipo: 'acesso', falhou: true },
  recusouSemContinuar: { tipo: 'acesso', falhou: true },
  regraSemContinuar: { tipo: 'regra', falhou: true },
  acaoFeitaSemContinuar: { tipo: 'conta', falhou: true },
  acaoNaoFeitaSemContinuar: { tipo: 'conta', falhou: true },
  decisaoSemContinuar: { tipo: 'ajuste', falhou: true },
  // ferramentas e permissões
  autorizou: { tipo: 'chave' },
  autorizouContinua: { tipo: 'chave' },
  pedidoPassado: { tipo: 'passar' },
  // aprender (Treinar)
  agenteNaoAchado: { tipo: 'agente', falhou: true },
  linksNaoEstudados: { tipo: 'acesso', cancelado: true },
  comecouAEstudar: { tipo: 'memoria' },
  naoPodeEstudar: { tipo: 'memoria', falhou: true },
  // o que o agente disse e não aconteceu
  colegaNaoParticipou: { tipo: 'agente', falhou: true },
  calculoSoNoCard: { tipo: 'calculo', falhou: true },
  // a conversa
  novoAssunto: { tipo: 'passar' },
  comentarioEntregue: { tipo: 'pergunta' },
  correcoesPedidas: { tipo: 'pergunta' },
  // canais: o pedido que veio de fora e a primeira mensagem de uma conta ligada
  pedidoAprovadoNoApp: { tipo: 'canal' },
  primeiraMensagem: { tipo: 'canal' },
  primeiraMensagemEquipe: { tipo: 'canal' },
  // o fim da resposta que não chegou (runs.ts)
  interrompeu: { tipo: 'tarefa', cancelado: true },
  parou: { tipo: 'tarefa', cancelado: true },
  falhou: { tipo: 'tarefa', falhou: true },
} as const satisfies Record<string, DefAviso>;

export type CodigoAviso = keyof typeof AVISOS;
export type ValoresAviso = Record<string, string | number>;
/** O que vai gravado em messages.aviso. */
export interface Aviso { c: CodigoAviso; v: ValoresAviso }

/** Os valores que abrem no clique (o resto vai na frase). */
export const VALORES_DO_CORPO = ['lista', 'motivo', 'trecho'] as const;

export const ehCodigoAviso = (c: unknown): c is CodigoAviso => typeof c === 'string' && Object.prototype.hasOwnProperty.call(AVISOS, c);

/** O aviso como vai para o banco (JSON); valores longos cortados. */
export function avisoGravado(c: CodigoAviso, v: ValoresAviso = {}): string {
  const curto: ValoresAviso = {};
  for (const [k, x] of Object.entries(v)) curto[k] = typeof x === 'string' ? x.slice(0, 4000) : x;
  return JSON.stringify({ c, v: curto } satisfies Aviso);
}

/** Lê o aviso gravado (null: mensagem sem código, de antes, ou um código que esta versão não conhece). */
export function lerAviso(raw: unknown): Aviso | null {
  let x: unknown = raw;
  if (typeof raw === 'string') { try { x = JSON.parse(raw); } catch { return null; } }
  if (!x || typeof x !== 'object') return null;
  const a = x as { c?: unknown; v?: unknown };
  if (!ehCodigoAviso(a.c)) return null;
  const v: ValoresAviso = {};
  if (a.v && typeof a.v === 'object') for (const [k, y] of Object.entries(a.v as Record<string, unknown>)) if (typeof y === 'string' || typeof y === 'number') v[k] = y;
  return { c: a.c, v };
}
