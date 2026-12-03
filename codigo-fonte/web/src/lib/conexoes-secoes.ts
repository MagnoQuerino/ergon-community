/**
 * Conexões com um modelo só (rc.51, padronização, ponto 5): a grade de aplicativos, cada um com o logo e o selo do
 * dicionário de estados (lib/estados.ts), e o cartão de cada aplicativo com as mesmas seções, nesta ordem: Contas, O que
 * os agentes podem fazer, Regras e Registro. Aqui só as decisões (qual selo, quais linhas do registro); a tela traduz.
 */
import type { Estado } from './estados.ts';

/** As seções do cartão de um aplicativo, na ordem em que aparecem; o ícone de cada uma vem do catálogo (lib/icones.ts). */
export const SECOES_DO_APP = ['contas', 'agentes', 'regras', 'registro'] as const;
export type SecaoDoApp = (typeof SECOES_DO_APP)[number];
export const ICONE_DA_SECAO: Record<SecaoDoApp, string> = { contas: 'k-conta', agentes: 'k-agente', regras: 'k-regra', registro: 'activity' };

/**
 * O selo de uma conexão de conta. "Em breve" não é estado (nada a fazer, nada aconteceu): null, e a tela mostra o selo
 * apagado de sempre. Conectando é andamento; com problema, falhou.
 */
export function estadoDaConexao(i: { state: 'off' | 'pending' | 'connected' | 'error'; auth?: string }): Estado | null {
  if (i.auth === 'soon') return null;
  return ({ off: 'desligado', pending: 'andamento', connected: 'conectado', error: 'falhou' } as const)[i.state] ?? null; // i18n-ok: código do dicionário de estados
}

/** O selo de um canal de conversa (Telegram, Discord, Teams…): ligado, desligado, ou null quando não está disponível. */
export function estadoDoCanal(c: { ligado: unknown; disponivel: boolean } | null | undefined): Estado | null {
  if (!c) return null;
  return c.ligado ? 'conectado' : c.disponivel ? 'desligado' : null;
}

/** Uma linha do registro da Atividade (GET /api/activity). */
export interface LinhaDoRegistro { id: string; action: string; target_type: string | null; target_id: string | null; result: string; created_at: string }

/** As ações do registro e o estado que cada uma mostra; o que é ajuste (nome, conta principal, permissões) fica sem selo. */
const ESTADO_DA_ACAO: Array<[RegExp, Estado]> = [
  [/(\.error|\.recusado|\.negada)$/, 'falhou'], // i18n-ok: código do dicionário de estados
  [/^integration\.(connect|link)$/, 'conectado'],
  [/^integration\.(disconnect|unlink)$/, 'desligado'],
  [/^conexao\.confirmacao$/, 'voce'],
  [/^conexao\.recusada$/, 'cancelado'],
  [/^(conexao\.acao|codigo\.envio|codigo\.concessao|sala\.conexao\.cedida)$/, 'feito'], // i18n-ok: código do dicionário de estados
];
export function estadoDaAcao(action: string): Estado | null {
  return ESTADO_DA_ACAO.find(([re]) => re.test(action))?.[1] ?? null;
}

/** O registro de um aplicativo: as linhas cujo alvo é ele, das mais novas para as mais antigas, até `max`. */
export function registroDoApp<L extends LinhaDoRegistro>(linhas: readonly L[], kind: string, max = 8): L[] {
  return linhas.filter((l) => l.target_type === 'integration' && l.target_id === kind)
    .sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0))
    .slice(0, max);
}

/** Uma regra de conexão (GET /api/conexoes/regras), no que a tela de um aplicativo precisa. */
export interface RegraDeConexao { id: string; tipo: string; alcance: string; oque?: string[]; conexoes?: string[] }

/** A regra de sempre "criar e organizar sem pedir aprovação" neste aplicativo (a caixa de marcar do cartão), se houver. */
export function regraSemAprovacao<R extends RegraDeConexao>(regras: readonly R[], kind: string): R | null {
  return regras.find((x) => x.tipo === 'acao' && x.alcance === 'sempre' && (x.oque ?? []).includes('organizar') && (x.conexoes ?? []).includes(kind)) ?? null;
}

/**
 * As outras regras que citam este aplicativo, cada uma com Desfazer no cartão dele; a da caixa de marcar não se repete
 * na lista.
 */
export function regrasDoApp<R extends RegraDeConexao>(regras: readonly R[], kind: string): R[] {
  const caixa = regraSemAprovacao(regras, kind);
  return regras.filter((r) => r !== caixa && (r.conexoes ?? []).includes(kind));
}
