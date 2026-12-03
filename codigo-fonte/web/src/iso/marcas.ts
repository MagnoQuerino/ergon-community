/**
 * As marcas sobre a cabeça dos agentes na cidade (o que o agente está fazendo) e a legenda delas (rc.51, padronização,
 * ponto 12): cada marca é uma palavra do dicionário de estados (lib/estados.ts), a mesma do resto do app. Fica fora do
 * motor para a legenda (HTML) desenhar a mesma marca sem carregar o palco.
 */
import type { Visual } from '../scene/agentState.ts';
import { estadoDe, type Estado } from '../lib/estados.ts';
import type { Theme } from './theme.ts';

export type Marca = Exclude<Visual, 'idle'>;
/** O desenho de cada marca em pixels: o = contorno, c = cor do estado, g = traço interno. */
export const MARK_ROWS: Record<Marca, string[]> = {
  attention: ['.ooooo.', 'occgcco', 'occgcco', 'occgcco', 'occccco', 'occgcco', '.ooooo.', '...o...'],
  working: ['.ooooo.', 'occccgo', 'occcgco', 'occgcco', 'ocgccco', 'occccco', '.ooooo.', '...o...'],
  waiting: ['.ooooo.', 'ocgggco', 'occccgo', 'occggco', 'occccco', 'occgcco', '.ooooo.', '...o...'],
};

/**
 * A cor de cada marca, do tema (ou da skin) da cidade, seguindo o dicionário: só "Esperando você" no amarelo de atenção;
 * a fila neutra (o tom do papiro); em andamento, o teal de trabalho. (As etiquetas de papiro e as janelas acesas seguem
 * com as cores delas: o validador de legibilidade das skins confere as etiquetas.)
 */
export function corDaMarca(th: Pick<Theme, 'marks' | 'papyrus'>, m: Marca): string {
  return m === 'waiting' ? th.marks.attention : m === 'attention' ? th.papyrus[1] : th.marks.working;
}

/** O código do servidor (run_status) de cada marca: o mesmo que lib/estados.ts traduz para a palavra. */
const CODIGO_DA_MARCA: Record<Marca, string> = { attention: 'queued', working: 'running', waiting: 'waiting_user' }; // i18n-ok: códigos do servidor

/** A legenda da cidade: cada marca e a palavra dela, na ordem do trabalho (na fila, em andamento, esperando você). */
export const LEGENDA_DA_CIDADE: ReadonlyArray<{ marca: Marca; estado: Estado }> = (['attention', 'working', 'waiting'] as const)
  .map((marca) => ({ marca, estado: estadoDe('agente', CODIGO_DA_MARCA[marca]) as Estado }));
