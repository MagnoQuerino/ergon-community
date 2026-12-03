/**
 * "O que muda" (rc.51, padronização, peça 6): antes e depois, linha a linha. O que não muda fica cinza (e pode ficar
 * de fora); o que entra é "nova"; o que sai, "sai". A mesma peça serve a ajustes, rotinas, versões de documento.
 */
export type TipoDaLinha = 'muda' | 'nova' | 'sai' | 'igual';
export interface LinhaQueMuda { campo: string; rotulo: string; antes: string | null; depois: string | null; tipo: TipoDaLinha }

const texto = (v: unknown): string | null => {
  if (v === undefined || v === null || v === '') return null;
  if (Array.isArray(v)) return v.length ? v.map((x) => texto(x) ?? '').filter(Boolean).join(', ') : null;
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
};

/** Compara dois registros campo a campo, na ordem dos rótulos (campos sem rótulo vêm depois, pelo nome). */
export function compararCampos(antes: Record<string, unknown>, depois: Record<string, unknown>, rotulos: Record<string, string> = {}): LinhaQueMuda[] {
  const campos = [...new Set([...Object.keys(rotulos), ...Object.keys(antes), ...Object.keys(depois)])]
    .filter((c) => c in antes || c in depois);
  return campos.map((campo) => {
    const a = texto(antes[campo]); const d = texto(depois[campo]);
    const tipo: TipoDaLinha = a === d ? 'igual' : a === null ? 'nova' : d === null ? 'sai' : 'muda';
    return { campo, rotulo: rotulos[campo] ?? campo, antes: a, depois: d, tipo };
  });
}

/** Quantas mudam, entram e saem (o resumo no topo da peça). */
export function resumoDaMudanca(linhas: LinhaQueMuda[]): { muda: number; nova: number; sai: number } {
  const r = { muda: 0, nova: 0, sai: 0 };
  for (const l of linhas) if (l.tipo !== 'igual') r[l.tipo]++;
  return r;
}
