/**
 * Dicionário de estados (rc.51, padronização, peça 2; protótipo aprovado: ergon-world/docs/mockups/pecas-comuns.html).
 * Onze palavras para o app inteiro, cada uma com um ícone (para não depender só da cor) e um tom. "Esperando você" é o
 * único que pede ação: só ele usa o amarelo de atenção.
 */
export const ESTADOS = ['fila', 'andamento', 'voce', 'revisao', 'feito', 'falhou', 'pausado', 'desligado', 'bloqueado', 'conectado', 'cancelado'] as const; // i18n-ok: códigos, a palavra vem do dicionário
export type Estado = (typeof ESTADOS)[number];

/** O tom de cada estado: a família de cor (as mesmas dos cartões); "apagado" é o contorno neutro, sem fundo. */
export type TomDoEstado = 'neutro' | 'info' | 'atencao' | 'marca' | 'sucesso' | 'perigo' | 'apagado' | 'urgente' | 'agua';
export const TOM_DO_ESTADO: Record<Estado, TomDoEstado> = {
  fila: 'neutro', andamento: 'info', voce: 'atencao', revisao: 'marca', feito: 'sucesso', falhou: 'perigo',
  pausado: 'apagado', desligado: 'apagado', bloqueado: 'urgente', conectado: 'agua', cancelado: 'apagado',
};

/** O ícone de cada estado (lib/icones.ts, prefixo e-). */
export const iconeDoEstado = (e: Estado): string => `e-${e}`;

/** Só "Esperando você" pede ação da pessoa. */
export const pedeAcao = (e: Estado): boolean => e === 'voce';

/** Os códigos que o servidor manda, por área, viram uma palavra do dicionário (null: não mostrar selo). */
export const CODIGOS: Record<'execucao' | 'rotina' | 'agente' | 'cartao', Record<string, Estado | null>> = {
  // execução de rotina (RoutineRunStatus)
  execucao: { queued: 'fila', gathering: 'andamento', running: 'andamento', succeeded: 'feito', failed: 'falhou', skipped: 'cancelado', cancelled: 'cancelado', missed: 'cancelado' }, // i18n-ok
  // a rotina em si: ligada não tem selo (vale o da última execução)
  rotina: { setup: 'fila', active: null, paused: 'pausado' }, // i18n-ok
  // o que o agente está fazendo (run_status)
  agente: { queued: 'fila', running: 'andamento', waiting_user: 'voce' },
  // cartão de aprovação (Proposal.status)
  cartao: { proposed: 'voce', applied: 'feito', rejected: 'cancelado', failed: 'falhou' }, // i18n-ok
};
export function estadoDe(area: keyof typeof CODIGOS, codigo: string | null | undefined): Estado | null {
  if (!codigo) return null;
  return CODIGOS[area][codigo] ?? null;
}
