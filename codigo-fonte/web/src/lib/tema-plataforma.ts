// Tema da plataforma (rc.51): as cores da interface, a fonte do texto, a densidade e a largura, do pacote da empresa
// ou da própria pessoa. Vale no claro e no escuro; no alto contraste, não (ali a leitura manda). A marca não muda: o
// tema só tem as variáveis de shared/tema-plataforma.ts.
import { variaveisDoTema, type TemaPlataforma } from '../../../shared/tema-plataforma.ts';
import { api } from './api.ts';
import { ouvirEventos } from './live.ts';

let ativo: TemaPlataforma | null = null;
let previa: TemaPlataforma | null = null;
let postas: string[] = [];

function aplicar(): void {
  if (typeof document === 'undefined') return;
  const raiz = document.documentElement;
  for (const k of postas) raiz.style.removeProperty(k);
  postas = [];
  const t = previa ?? ativo;
  const modo = raiz.dataset.theme === 'dark' ? 'escuro' : raiz.dataset.theme === 'light' ? 'claro' : null;
  if (!t || !modo) return;
  for (const [k, v] of Object.entries(variaveisDoTema(t, modo))) { raiz.style.setProperty(k, v); postas.push(k); }
}

export interface Aparencia { empresa: { id: string; titulo: string; tema: TemaPlataforma } | null; pessoal: TemaPlataforma | null; pessoalPermitido: boolean; podeAdministrar: boolean }

export async function carregarAparencia(): Promise<Aparencia | null> {
  try {
    const a = await api.get<Aparencia>('/api/aparencia');
    ativo = a.pessoal ?? a.empresa?.tema ?? null;
    aplicar();
    return a;
  } catch { return null; }
}
/** Mostra um tema sem gravar (a prévia da tela); null volta ao gravado. */
export function preverTema(t: TemaPlataforma | null): void { previa = t; aplicar(); }

let ligado = false;
/** Liga uma vez, depois da entrada: aplica, segue a troca de claro/escuro e o aviso de que o tema mudou. */
export function ligarTemaDaPlataforma(): void {
  if (ligado || typeof document === 'undefined') return;
  ligado = true;
  new MutationObserver(aplicar).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  ouvirEventos((tipo) => { if (tipo === 'aparencia.changed' || tipo === 'packages.changed' || tipo === 'resync') void carregarAparencia(); });
  void carregarAparencia();
}
