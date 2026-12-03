/**
 * A linha de andamento de cada resposta (rc.51, padronização, ponto 2): o ícone de cada tipo de passo e a ordem dos
 * ícones na linha. Os tipos vêm do servidor (shared/andamento.ts); as palavras, do dicionário
 * (`conversas.andamento.tipo.<tipo>` para o que fez, `conversas.andamento.agora.<tipo>` para o que está fazendo).
 */
import { TIPOS_DE_PASSO, resumirPassos, type PassoDaResposta, type ResumoDoAndamento, type TipoDePasso } from '../../../shared/andamento.ts';

export { TIPOS_DE_PASSO, resumirPassos, type PassoDaResposta, type ResumoDoAndamento, type TipoDePasso };

/** O ícone de cada tipo (lib/icones.ts). */
export const ICONE_DO_PASSO: Record<TipoDePasso, string> = {
  busca: 'search', pagina: 'globe', imagem: 'eye', desenho: 'image', programa: 'code', arquivos: 'file', escreveu: 'edit',
  competencia: 'book', passos: 'list', memoria: 'k-memoria', conta: 'plug', lembrou: 'clock', reforco: 'users', audio: 'voz', outro: 'gear',
};

export const ehTipoDePasso = (x: unknown): x is TipoDePasso => typeof x === 'string' && (TIPOS_DE_PASSO as readonly string[]).includes(x);

/** O resumo que chegou do servidor, conferido (tipo conhecido, número positivo). */
export function resumoValido(x: unknown): ResumoDoAndamento[] {
  if (!Array.isArray(x)) return [];
  return x.filter((y): y is ResumoDoAndamento => !!y && typeof y === 'object' && ehTipoDePasso((y as ResumoDoAndamento).tipo) && Number((y as ResumoDoAndamento).n) > 0)
    .map((y) => ({ tipo: y.tipo, n: Number(y.n), ...(Number(y.falhou) > 0 ? { falhou: Number(y.falhou) } : {}) }));
}

/** Quantos passos ao todo. */
export const totalDePassos = (r: readonly ResumoDoAndamento[]): number => r.reduce((s, x) => s + x.n, 0);

/** Os ícones da linha: no máximo `max` tipos à vista; o resto conta no "+n". */
export function iconesDaLinha(r: readonly ResumoDoAndamento[], max = 5): { visiveis: ResumoDoAndamento[]; resto: number } {
  const visiveis = r.slice(0, max);
  return { visiveis, resto: totalDePassos(r.slice(max)) };
}
