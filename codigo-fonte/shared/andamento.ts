/**
 * O andamento do agente numa resposta (rc.51, padronização, ponto 2), igual no servidor e na tela: cada ferramenta que
 * o motor usa vira um tipo de passo (buscou, leu uma página, abriu um programa…), sem o nome interno da ferramenta. O
 * servidor conta os passos de cada resposta (run_tools); a tela mostra uma linha por resposta, com o ícone de cada tipo,
 * que abre no clique com os passos.
 */
export const TIPOS_DE_PASSO = ['busca', 'pagina', 'imagem', 'desenho', 'programa', 'arquivos', 'escreveu', 'competencia', 'passos', 'memoria', 'conta', 'lembrou', 'reforco', 'audio', 'outro'] as const;
export type TipoDePasso = (typeof TIPOS_DE_PASSO)[number];

const REGRAS: Array<[RegExp, TipoDePasso]> = [
  [/^web_search$/, 'busca'], [/^(web_extract|browser)/, 'pagina'], [/^vision/, 'imagem'], [/^image_generate/, 'desenho'],
  [/^(terminal|execute_code|process)/, 'programa'], [/^(read_file|search_files)/, 'arquivos'], [/^(write_file|patch)/, 'escreveu'],
  [/^skill/, 'competencia'], [/^todo/, 'passos'], [/^memory/, 'memoria'], [/^conexoes_/, 'conta'], [/^session_search/, 'lembrou'],
  [/^(delegate|mixture)/, 'reforco'], [/^text_to_speech/, 'audio'],
];

/** O tipo do passo pela ferramenta do motor. */
export function tipoDoPasso(tool: string | null | undefined): TipoDePasso {
  const t = (tool ?? '').toLowerCase();
  return REGRAS.find(([re]) => re.test(t))?.[1] ?? 'outro';
}

/** Os tipos em que o detalhe do passo é o que a pessoa pediu (o que buscou, a página que leu) e pode ir à tela. */
export const PASSO_COM_DETALHE: ReadonlySet<TipoDePasso> = new Set(['busca', 'pagina']);

/** Um passo da resposta, como a tela recebe. ok: null enquanto roda. */
export interface PassoDaResposta { tipo: TipoDePasso; detalhe?: string; ok: boolean | null; ms: number | null }
/** O resumo da resposta: quantos passos de cada tipo, na ordem em que apareceram. */
export interface ResumoDoAndamento { tipo: TipoDePasso; n: number; falhou?: number }

/** Junta os passos por tipo, na ordem do primeiro de cada um. */
export function resumirPassos(passos: ReadonlyArray<Pick<PassoDaResposta, 'tipo' | 'ok'>>): ResumoDoAndamento[] {
  const out: ResumoDoAndamento[] = [];
  for (const p of passos) {
    let x = out.find((y) => y.tipo === p.tipo);
    if (!x) { x = { tipo: p.tipo, n: 0 }; out.push(x); }
    x.n++;
    if (p.ok === false) x.falhou = (x.falhou ?? 0) + 1;
  }
  return out;
}
