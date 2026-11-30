/**
 * O nível de aprovações do workspace (rc.50, item 3). Decisão do fundador (22/11): o Ergon economiza o tempo da pessoa;
 * o padrão é liberdade máxima, e quem quer mais trava liga nas Configurações.
 *
 *   livre (padrão das instalações novas): o que a própria pessoa pediu, sem nada de fora lido naquele trabalho, é feito
 *     sem cartão — criar, organizar, enviar, apagar o que é do Ergon, ajustar rotinas, mexer em tarefas, setores e agentes.
 *     Continua pedindo só o que não é pedido dela: o que nasceu de conteúdo de fora (o boleto falso que virou tarefa), a
 *     iniciativa do agente, rotinas, quem tem papel de leitura; e as sempre-protegidas (senhas, pagamentos, apagar de vez,
 *     dar acesso), que só o modo soberano (rc.51) tira.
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
