/**
 * "Comece aqui" (rc.51, padronização, ponto 14): os primeiros passos como cartões do modelo (ícone e cor da família,
 * o passo em cima, um título com verbo, uma linha e um botão), na Ajuda e no fim das boas-vindas. O texto longo dos
 * primeiros passos foi para o manual; aqui fica só o que fazer. Função pura (testes em comece-aqui.test.ts).
 */
import type { View } from './types.ts';

export type PassoId = 'ia' | 'conversar' | 'briefing' | 'equipe' | 'tarefas';
/** família de cor do cartão (as do modelo de cartão: .cmod--<familia>) e o ícone do catálogo (lib/icones.ts) */
export interface Passo { id: PassoId; familia: 'dourado' | 'info' | 'agua' | 'marca'; icone: string; ir: View | 'conversa'; feito: boolean }

const ORDEM: ReadonlyArray<Omit<Passo, 'feito'>> = [
  { id: 'ia', familia: 'dourado', icone: 'k-conta', ir: 'conexoes' },
  { id: 'conversar', familia: 'info', icone: 'k-pergunta', ir: 'conversa' },
  { id: 'briefing', familia: 'agua', icone: 'k-rotina', ir: 'rotinas' },
  { id: 'equipe', familia: 'marca', icone: 'k-agente', ir: 'agentes' },
  { id: 'tarefas', familia: 'info', icone: 'k-tarefa', ir: 'tarefas' },
];

/**
 * Os passos na ordem, com o que já se sabe feito (a conta de IA conectada). `sem`: os que não cabem ali (no fim das
 * boas-vindas, a conta de IA já foi a etapa anterior). O primeiro que falta é o "próximo" (destacado na tela).
 */
export function passosDoComeco(o: { iaConectada: boolean; sem?: readonly PassoId[] }): Passo[] {
  return ORDEM.filter((p) => !o.sem?.includes(p.id)).map((p) => ({ ...p, feito: p.id === 'ia' && o.iaConectada }));
}

export const proximoPasso = (passos: readonly Passo[]): PassoId | null => passos.find((p) => !p.feito)?.id ?? null;
