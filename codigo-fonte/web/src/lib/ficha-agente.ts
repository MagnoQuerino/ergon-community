/**
 * A ficha do agente (rc.51, padronização, ponto 8): a mesma para todo agente, na Equipe, na janela do agente, na conversa e
 * na Cidade — função, setor, voz, modelo, ferramentas em chips com os ícones do catálogo (lib/icones.ts), memória e "meus
 * papéis" (rc.50, item 7). Aqui só a decisão (que ícone, que estado, que papel), sem tela.
 */
import type { AgentTool, MemoriaDoAgente } from './types.ts';
import type { Estado } from './estados.ts';

/** O ícone de cada ferramenta, do catálogo (os k-* dos cartões e os de uso geral). */
export const ICONE_DA_FERRAMENTA: Readonly<Record<string, string>> = {
  agenda: 'clock', arquivos: 'folder', calculo: 'k-calculo', computador: 'monitor', conectores: 'plug', conexoes: 'plug',
  contas: 'k-conta', dados: 'chart', delegar: 'k-passar', diagnostico: 'pulse', discord: 'chat', encaminhar: 'send',
  habilidades: 'bulb', imagens: 'image', leitura: 'book', navegador: 'globe', passos: 'list', quadro: 'k-tarefa',
  regras: 'k-regra', revisao: 'e-revisao', saida: 'download', terminal: 'k-programa', video: 'play', videogen: 'image',
  visao: 'eye', voz: 'voz', web: 'search', xbusca: 'search', memoria: 'k-memoria',
};
/** Ferramenta nova (ou de um conector) sem ícone próprio: o do ajuste. */
export const iconeDaFerramenta = (id: string): string => ICONE_DA_FERRAMENTA[id] ?? 'k-ajuste';

/**
 * O estado da ferramenta no dicionário (o servidor manda a palavra em português, como código). Disponível não tem selo
 * (é o normal); "parcial" também não (funciona, com limite: a nota diz qual).
 */
const ESTADO_DA_FERRAMENTA: Readonly<Record<AgentTool['status'], Estado | null>> = {
  'disponível': null, parcial: null, desligada: 'desligado', bloqueada: 'bloqueado', preparado: 'fila', planejado: 'fila', atualizando: 'andamento', // i18n-ok: códigos do servidor
};
export const estadoDaFerramenta = (s: AgentTool['status']): Estado | null => ESTADO_DA_FERRAMENTA[s] ?? null;

/** As que funcionam primeiro (na ordem de antes); as paradas depois. */
export function ordenarFerramentas<T extends Pick<AgentTool, 'status'>>(tools: readonly T[]): T[] {
  return [...tools.map((x, i) => ({ x, i }))].sort((a, b) => Number(!!estadoDaFerramenta(a.x.status)) - Number(!!estadoDaFerramenta(b.x.status)) || a.i - b.i).map((p) => p.x);
}

/** "Meus papéis" (rc.50, item 7): quem revisa, checa e repete pela pessoa. */
export const PAPEIS = ['revisor', 'checador', 'repetidor'] as const; // i18n-ok: códigos da API /api/meus-papeis
export type Papel = (typeof PAPEIS)[number];
export type MeusPapeis = Record<Papel, { id: string; nome: string } | null>;

/** Os papéis que ESTE agente tem para a pessoa. */
export function papeisDoAgente(meus: Partial<MeusPapeis> | null | undefined, agentId: string): Papel[] {
  return PAPEIS.filter((p) => meus?.[p]?.id === agentId);
}
/** O corpo do PUT /api/meus-papeis ao tocar num papel: liga com este agente, ou desliga se ele já tinha. */
export function trocarPapel(meus: Partial<MeusPapeis> | null | undefined, agentId: string, papel: Papel): Partial<Record<Papel, string | null>> {
  return { [papel]: meus?.[papel]?.id === agentId ? null : agentId };
}

/** A memória em números: quantas anotações (linhas com texto) e quantas esperam a aprovação da pessoa. */
export function resumoDaMemoria(m: Pick<MemoriaDoAgente, 'pronta' | 'notas' | 'pessoa' | 'pendentes'> | null | undefined): { pronta: boolean; anotacoes: number; pendentes: number } | null {
  if (!m) return null;
  const linhas = (s: string) => String(s ?? '').split('\n').map((l) => l.replace(/^[\s>*•-]+/, '').trim()).filter((l) => l && !/^#+\s/.test(l)).length;
  return { pronta: !!m.pronta, anotacoes: linhas(m.notas) + linhas(m.pessoa), pendentes: m.pendentes?.reduce((n, p) => n + (p.itens?.length || 1), 0) ?? 0 };
}
