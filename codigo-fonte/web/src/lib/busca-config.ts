/**
 * Busca nas Configurações (rc.51, padronização, ponto 9): cada opção das abas, com o rótulo curto, o padrão e o que
 * muda em uma linha. A busca procura no idioma da tela (o texto vem do dicionário na hora: `traduzir`), sem acento e sem
 * caixa; o resultado leva à aba, à sub-aba e à opção (que abre o "Ajustes finos" se estiver lá dentro). O mesmo índice
 * desenha a linha "Padrão · o que muda" debaixo de cada opção (components/PadraoMuda.tsx): um texto só para os dois.
 */
import type { Chave } from '../i18n/index.ts';

export type AbaCfg = 'ia' | 'conta' | 'workspace' | 'documentos' | 'seguranca' | 'saude' | 'pessoas' | 'world' | 'atualizacoes' | 'atalhos' | 'aparencia';
export type SubCfg = 'ferramentas' | 'modelos' | 'capacidades' | 'consumo';
/** quem vê a aba: quem administra, só no computador (local), os dois, ou com o Ergon World nesta instalação */
export type QuemVe = 'admin' | 'local' | 'adminLocal' | 'world';

export interface OpcaoCfg {
  /** a opção; também o id do elemento na tela que a busca leva à vista */
  id: string;
  alvo: string;
  aba: AbaCfg;
  sub?: SubCfg;
  /** dentro de "Ajustes finos" (recolhido) */
  avancado?: boolean;
  so?: QuemVe;
}

/** As chaves de texto de cada opção: configuracoes.op.<id>.rotulo | .muda | .padrao (só as que têm padrão) | .palavras */
const PADRAO = new Set(['pausa', 'autorun', 'iniciativa', 'limite', 'diario', 'passos', 'raciocinio', 'ajudantes', 'compactacao', 'memoria', 'arrumar', 'reserva',
  'naoTreinar', 'buscaPrivada', 'trava', 'avisoVersao', 'tema']);

export const OPCOES: readonly OpcaoCfg[] = [
  // Ferramentas da equipe › Ferramentas
  { id: 'ferramentas', alvo: 'bloco-cfg-ferramentas', aba: 'ia', sub: 'ferramentas' }, // i18n-ok: códigos da aba
  { id: 'pausa', alvo: 'bloco-cfg-andamento', aba: 'ia', sub: 'ferramentas' }, // i18n-ok: códigos da aba
  { id: 'autorun', alvo: 'cfg-autorun', aba: 'ia', sub: 'ferramentas' }, // i18n-ok: códigos da aba
  { id: 'iniciativa', alvo: 'cfg-iniciativa', aba: 'ia', sub: 'ferramentas' }, // i18n-ok: códigos da aba
  { id: 'limite', alvo: 'proc-limit', aba: 'ia', sub: 'ferramentas' }, // i18n-ok: códigos da aba
  { id: 'diario', alvo: 'daily-limit', aba: 'ia', sub: 'ferramentas' }, // i18n-ok: códigos da aba
  { id: 'passos', alvo: 'passos-pedido', aba: 'ia', sub: 'ferramentas', avancado: true }, // i18n-ok: códigos da aba
  { id: 'raciocinio', alvo: 'raciocinio', aba: 'ia', sub: 'ferramentas', avancado: true }, // i18n-ok: códigos da aba
  { id: 'ajudantes', alvo: 'cfg-ajudantes', aba: 'ia', sub: 'ferramentas', avancado: true }, // i18n-ok: códigos da aba
  { id: 'compactacao', alvo: 'cfg-compactar', aba: 'ia', sub: 'ferramentas', avancado: true }, // i18n-ok: códigos da aba
  { id: 'memoria', alvo: 'anotar-memoria', aba: 'ia', sub: 'ferramentas', avancado: true }, // i18n-ok: códigos da aba
  { id: 'arrumar', alvo: 'arrumar-competencias', aba: 'ia', sub: 'ferramentas', avancado: true }, // i18n-ok: códigos da aba
  // › Modelos
  { id: 'reserva', alvo: 'cfg-reserva', aba: 'ia', sub: 'modelos' }, // i18n-ok: códigos da aba
  { id: 'conselho', alvo: 'bloco-cfg-conselho', aba: 'ia', sub: 'modelos' }, // i18n-ok: códigos da aba
  { id: 'modelosEntrega', alvo: 'modelos-ent-t', aba: 'ia', sub: 'modelos' }, // i18n-ok: códigos da aba
  // › Capacidades
  { id: 'capacidades', alvo: 'capacidades', aba: 'ia', sub: 'capacidades' }, // i18n-ok: códigos da aba
  { id: 'computador', alvo: 'pc-ajustes-t', aba: 'ia', sub: 'capacidades' }, // i18n-ok: códigos da aba
  // › Consumo
  { id: 'consumo', alvo: 'cfg-consumo', aba: 'ia', sub: 'consumo' }, // i18n-ok: códigos da aba
  { id: 'composicao', alvo: 'bloco-cfg-composicao', aba: 'ia', sub: 'consumo' }, // i18n-ok: códigos da aba
  // as outras abas
  { id: 'nome', alvo: 'conta-nome', aba: 'conta' },
  { id: 'idioma', alvo: 'cfg-minha-conta', aba: 'conta' },
  { id: 'meusDados', alvo: 'cfg-minha-conta', aba: 'conta' },
  { id: 'workspaces', alvo: 'cfg-workspaces', aba: 'workspace' },
  { id: 'identidade', alvo: 'cfg-identidade', aba: 'documentos' },
  { id: 'tema', alvo: 'aparencia-titulo', aba: 'aparencia' },
  { id: 'atalhos', alvo: 'cfg-atalhos', aba: 'atalhos' },
  { id: 'senha', alvo: 'cfg-seg-senha', aba: 'seguranca' },
  { id: 'trava', alvo: 'cfg-seg-trava', aba: 'seguranca' },
  { id: 'recuperacao', alvo: 'cfg-seg-recuperacao', aba: 'seguranca' },
  { id: 'autenticador', alvo: 'cfg-seg-totp', aba: 'seguranca' },
  { id: 'passkeys', alvo: 'cfg-seg-passkeys', aba: 'seguranca' },
  { id: 'naoTreinar', alvo: 'nao-treinar', aba: 'seguranca' },
  { id: 'buscaPrivada', alvo: 'busca-privada', aba: 'seguranca' },
  { id: 'sessoes', alvo: 'cfg-seg-sessoes', aba: 'seguranca' },
  { id: 'contaNova', alvo: 'cfg-pessoas-conta-nova', aba: 'pessoas', so: 'adminLocal' },
  { id: 'world', alvo: 'cfg-aba-world', aba: 'world', so: 'world' },
  { id: 'verificar', alvo: 'cfg-atual', aba: 'atualizacoes', so: 'local' },
  { id: 'avisoVersao', alvo: 'cfg-atual-aviso', aba: 'atualizacoes', so: 'local' },
  { id: 'voltarVersao', alvo: 'cfg-atual-voltar', aba: 'atualizacoes', so: 'local' },
  { id: 'backup', alvo: 'cfg-saude', aba: 'saude', so: 'admin' },
  { id: 'diagnostico', alvo: 'cfg-saude-diag', aba: 'saude', so: 'admin' },
];

export const temPadrao = (id: string): boolean => PADRAO.has(id);
export const chaveRotulo = (id: string) => `configuracoes.op.${id}.rotulo` as Chave;
export const chaveMuda = (id: string) => `configuracoes.op.${id}.muda` as Chave;
export const chavePadrao = (id: string) => `configuracoes.op.${id}.padrao` as Chave;
export const chavePalavras = (id: string) => `configuracoes.op.${id}.palavras` as Chave;
export const chaveAba = (a: AbaCfg) => `configuracoes.abas.${a === 'ia' ? 'ferramentas' : a === 'world' ? 'contaErgon' : a}` as Chave;
export const chaveSub = (s: SubCfg) => `configuracoes.sub.${s}` as Chave;

export const opcaoPorId = (id: string): OpcaoCfg | undefined => OPCOES.find((o) => o.id === id);

/** Sem acento e sem caixa (a mesma regra da busca da Ajuda). */
export const normalizar = (s: string): string => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ').trim();

export interface ResultadoCfg { opcao: OpcaoCfg; rotulo: string; muda: string; padrao: string | null; onde: string }

/**
 * As opções que batem com o texto, na ordem: primeiro as que têm todas as palavras no rótulo, depois no resto (o que
 * muda, o padrão, as palavras de busca, a aba). `pode`: as abas que a pessoa vê. Texto vazio: nada (a tela mostra as abas).
 */
export function buscarOpcoes(q: string, traduzir: (k: Chave) => string, pode: (o: OpcaoCfg) => boolean = () => true): ResultadoCfg[] {
  const termos = normalizar(q).split(' ').filter(Boolean);
  if (!termos.length) return [];
  const achados: Array<{ r: ResultadoCfg; peso: number; i: number }> = [];
  OPCOES.forEach((o, i) => {
    if (!pode(o)) return;
    const rotulo = traduzir(chaveRotulo(o.id));
    const muda = traduzir(chaveMuda(o.id));
    const padrao = temPadrao(o.id) ? traduzir(chavePadrao(o.id)) : null;
    const onde = o.sub ? `${traduzir(chaveAba(o.aba))} › ${traduzir(chaveSub(o.sub))}` : traduzir(chaveAba(o.aba));
    const noRotulo = normalizar(rotulo);
    const tudo = normalizar([rotulo, muda, padrao ?? '', traduzir(chavePalavras(o.id)), onde].join(' '));
    if (!termos.every((t) => tudo.includes(t))) return;
    const peso = termos.every((t) => noRotulo.includes(t)) ? (noRotulo.startsWith(termos[0]) ? 0 : 1) : 2;
    achados.push({ r: { opcao: o, rotulo, muda, padrao, onde }, peso, i });
  });
  return achados.sort((a, b) => a.peso - b.peso || a.i - b.i).map((x) => x.r);
}

/** Quem vê a aba da opção (as mesmas regras das abas em ConfiguracaoView). */
export function podeVer(o: OpcaoCfg, quem: { admin: boolean; local: boolean; world: boolean }): boolean {
  if (o.so === 'admin') return quem.admin;
  if (o.so === 'local') return quem.local;
  if (o.so === 'adminLocal') return quem.admin && quem.local;
  if (o.so === 'world') return quem.world;
  return true;
}
