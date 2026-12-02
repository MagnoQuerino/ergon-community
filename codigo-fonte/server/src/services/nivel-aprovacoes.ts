/**
 * O nível de aprovações do workspace (rc.50, item 3). Decisão do fundador (22/11): o Ergon economiza o tempo da pessoa;
 * o padrão é liberdade máxima, e quem quer mais trava liga nas Configurações.
 *
 *   livre (padrão das instalações novas): o que a própria pessoa pediu, sem nada de fora lido naquele trabalho, é feito
 *     sem cartão — criar, organizar, enviar, apagar o que é do Ergon, ajustar rotinas, mexer em tarefas, setores e agentes.
 *     Continua pedindo só o que não é pedido dela: o que nasceu de conteúdo de fora (o boleto falso que virou tarefa), a
 *     iniciativa do agente, rotinas, quem tem papel de leitura; e as sempre-protegidas (senhas, pagamentos, apagar de vez,
 *     dar acesso), que só a liberdade total de uma ponte (rc.51, com o PIN ou "Sem PIN") resolve.
 *   equilibrado: o comportamento de antes da rc.50 (quem já usava o Ergon fica nele: migração 0068).
 *   restrito: tudo que escreve pede o cartão (as regras que a pessoa aprovou continuam valendo).
 *
 * "Pedido da pessoa" e "nada de fora lido" são marcados pelo sistema (conexoes.origem e conexoes.leu), nunca pelo que o
 * modelo diz.
 */
import type { Db } from '../db/db.ts';
import { getSetting, setSetting } from './sectors.ts';

export const NIVEIS = ['livre', 'equilibrado', 'restrito'] as const;
export type Nivel = (typeof NIVEIS)[number];
export const NIVEL_KEY = 'aprovacoes.nivel';

export function lerNivel(db: Db, workspaceId: string): Nivel {
  const v = getSetting(db, workspaceId, NIVEL_KEY);
  return (NIVEIS as readonly string[]).includes(v ?? '') ? (v as Nivel) : 'livre';
}
export function gravarNivel(db: Db, workspaceId: string, nivel: Nivel): void { setSetting(db, workspaceId, NIVEL_KEY, nivel); }

/**
 * As propostas que o coordenador escreve na resposta e que, no nível livre e a pedido da própria pessoa, são aplicadas
 * sem cartão. Fora daqui, de propósito: dar ferramentas ou permissões, regras de "mandar sem me pedir", apagar de vez.
 */
export const PROPOSTAS_LIVRES: ReadonlySet<string> = new Set(['task', 'delete_task', 'routine', 'routine_edit', 'sector', 'sector_new', 'sector_edit',
  'edit_agent', 'create_agent', 'deactivate_agent', 'reactivate_agent', 'batch']);

/**
 * rc.51 (simbiose §9, ajuste 9): o que o nível de uma ponte faz com os pedidos que chegam por ela, sem ambiguidade. Uma
 * linha por nível; os fluxos de aprovação da empresa (rc.50, item 14) valem sempre por cima, e o "Liberar tudo" nunca
 * vale onde quem administra o proibiu.
 *
 *   ponte        nível efetivo   Liberar tudo         grau máximo (pagamento, senha, apagar de vez)
 *   (nenhuma)    o do workspace  o de sempre          cartão (o clique no app ou a prova do PIN pela ponte)
 *   total        livre           ligado               "Sem PIN": sai só com o pedido; com PIN: cartão + prova do PIN
 *   livre        livre           o de sempre          cartão
 *   restrito     restrito        desligado            cartão
 */
export type NivelDaPonte = 'restrito' | 'livre' | 'total';
export interface EfeitoDaPonte { nivel: Nivel; liberarTudo: boolean; grauSoComPedido: boolean }
export const TABELA_DA_PONTE: Readonly<Record<NivelDaPonte, (liberarTudo: boolean, proibido: boolean, semPin: boolean) => Omit<EfeitoDaPonte, 'nivel'> & { nivel: Nivel | null }>> = {
  total: (_l, proibido, semPin) => ({ nivel: 'livre', liberarTudo: !proibido, grauSoComPedido: semPin }),
  livre: (l) => ({ nivel: 'livre', liberarTudo: l, grauSoComPedido: false }),
  restrito: () => ({ nivel: 'restrito', liberarTudo: false, grauSoComPedido: false }),
};
export function efeitoDaPonte(nivelWs: Nivel, liberarTudo: boolean, proibido: boolean, ponte: { nivel: NivelDaPonte; grau_maximo: 'pin' | 'sem_pin' } | null): EfeitoDaPonte {
  if (!ponte) return { nivel: nivelWs, liberarTudo, grauSoComPedido: false };
  const e = TABELA_DA_PONTE[ponte.nivel](liberarTudo, proibido, ponte.grau_maximo === 'sem_pin');
  return { nivel: e.nivel ?? nivelWs, liberarTudo: e.liberarTudo, grauSoComPedido: e.grauSoComPedido };
}
