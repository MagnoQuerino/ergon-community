/**
 * Modelo de erro (rc.51, padronização, peça 3): o que aconteceu, o porquê em uma linha, o que fazer. O técnico fica
 * recolhido. O servidor já manda o porquê em palavras de gente (recusas de validação traduzidas, rc.50); o que chega
 * técnico (sem conexão, exceção, inglês de biblioteca) vira uma frase pelo código HTTP, e o original vai para o técnico.
 */

export type PorqueDoErro = 'semConexao' | 'servidor' | 'sessao' | 'permissao' | 'sumiu' | 'devagar' | 'generico';
export type AcaoDoErro = 'tentarDeNovo' | 'entrar' | null;
export interface ErroNaTela {
  /** a frase do servidor, quando é de gente; senão null e a tela usa `porqueCodigo` */
  porque: string | null;
  porqueCodigo: PorqueDoErro;
  /** o que vai recolhido em "Detalhes técnicos" (null: nada a mostrar) */
  tecnico: string | null;
  acao: AcaoDoErro;
}

/** Mensagem que não é para gente: exceção, rede, inglês de biblioteca, JSON, pilha. */
const TECNICA = /(^|\b)([A-Z][a-zA-Z]*Error|ECONN[A-Z]*|ETIMEDOUT|ENOTFOUND|Failed to fetch|NetworkError|Load failed|fetch failed|Unexpected token|undefined|null is not|is not a function|status code \d{3}|Internal Server Error|Bad Gateway|Service Unavailable)\b|^\s*[[{]|\n\s+at /;

function porCodigo(status: number): PorqueDoErro {
  if (status === 0) return 'semConexao';
  if (status === 401) return 'sessao';
  if (status === 403) return 'permissao';
  if (status === 404) return 'sumiu';
  if (status === 429) return 'devagar';
  if (status >= 500) return 'servidor';
  return 'generico';
}

export function erroNaTela(e: unknown): ErroNaTela {
  const msg = (e instanceof Error ? e.message : String(e ?? '')).trim();
  // o ApiError de lib/api.ts (status e code), reconhecido pela forma: assim esta peça não carrega o cliente da API
  const api = e instanceof Error && typeof (e as { status?: unknown }).status === 'number' ? e as Error & { status: number; code?: string } : null;
  // o fetch sem rede falha com TypeError ('Failed to fetch', 'Load failed', 'NetworkError…'); outro TypeError é defeito, não rede
  const semRede = e instanceof TypeError && /Failed to fetch|Load failed|NetworkError|fetch failed|network/i.test(msg);
  const status = api ? api.status : semRede ? 0 : -1;
  const codigo = api && typeof api.code === 'string' ? api.code : null;
  const deGente = !!msg && msg.length <= 400 && !TECNICA.test(msg) && !(status >= 500);
  const porqueCodigo = status >= 0 ? porCodigo(status) : 'generico';
  const partes = [status > 0 ? String(status) : '', codigo ?? '', deGente ? '' : msg].filter(Boolean);
  const acao: AcaoDoErro = porqueCodigo === 'sessao' ? 'entrar' : ['semConexao', 'servidor', 'devagar'].includes(porqueCodigo) ? 'tentarDeNovo' : null;
  return { porque: deGente ? msg : null, porqueCodigo, tecnico: partes.length ? partes.join(' · ').slice(0, 2000) : null, acao };
}
