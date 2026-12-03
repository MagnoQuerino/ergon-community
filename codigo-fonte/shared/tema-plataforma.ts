/**
 * Tema da plataforma (rc.51, pacote .ergon do tipo `tema-plataforma`): muda as cores da interface inteira (claro e
 * escuro), a fonte do texto, o tamanho, a densidade, os cantos e a largura. Só dados. O nome Ergon, a logo e a fonte da
 * marca são fixos: o tema não tem campo para eles, e um pacote que tente mudar a marca é recusado.
 *
 * Contraste garantido: cada par de leitura (texto sobre fundo, texto sobre botão) é conferido e, se ficar abaixo de
 * 4,5:1, a cor do texto é ajustada; a lista de ajustes volta para a tela mostrar o porquê.
 */
import { ensureContrast, MIN_TEXTO, parseColor, ratioRgb, toHex, type Rgb } from './contraste.ts';

export const CORES_DO_TEMA = ['bg', 'panel', 'panel-2', 'line', 'ink', 'muted', 'link', 'inversa', 'inversa-2',
  'marca-cheio', 'marca-cheio-hover', 'marca-sobre', 'marca-suave', 'marca-texto', 'gold'] as const;
export type CorDoTema = typeof CORES_DO_TEMA[number];
export type ModoDoTema = 'claro' | 'escuro';
export const FONTES_DO_TEMA = { sistema: '"Segoe UI", system-ui, -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif',
  humanista: 'Optima, Candara, "Noto Sans", "Segoe UI", system-ui, sans-serif',
  serifa: 'Georgia, Cambria, "Times New Roman", serif',
  mono: 'ui-monospace, "Cascadia Code", Menlo, Consolas, monospace',
  arredondada: '"SF Pro Rounded", "Varela Round", Nunito, "Segoe UI", system-ui, sans-serif' } as const;
export type FonteDoTema = keyof typeof FONTES_DO_TEMA;
export const TAMANHOS = { pequeno: '14px', normal: '15px', grande: '17px' } as const;
export const DENSIDADES = { compacto: 0.8, normal: 1, espacoso: 1.25 } as const;
export const LARGURAS = { estreita: '960px', normal: '1280px', larga: '1600px' } as const;

export interface TemaPlataforma {
  nome?: string;
  claro: Partial<Record<CorDoTema, string>>;
  escuro: Partial<Record<CorDoTema, string>>;
  fonte?: FonteDoTema;
  tamanho?: keyof typeof TAMANHOS;
  densidade?: keyof typeof DENSIDADES;
  /** raio dos cantos, 0 a 20 px */
  raio?: number;
  largura?: keyof typeof LARGURAS;
}
export interface AjusteDoTema { modo: ModoDoTema; cor: CorDoTema; antes: string; depois: string; sobre: CorDoTema; razao: number }

/** As cores de fábrica que o contraste confere quando o tema não as muda. */
export const FABRICA: Record<ModoDoTema, Record<CorDoTema, string>> = {
  claro: { bg: '#f4efe6', panel: '#fffdf8', 'panel-2': '#f8f3ea', line: '#e3d9c8', ink: '#1d2a33', muted: '#686760', link: '#1f5b6b',
    inversa: '#1d184b', 'inversa-2': '#140c34', 'marca-cheio': '#1d184b', 'marca-cheio-hover': '#140c34', 'marca-sobre': '#ffffff',
    'marca-suave': '#ede4ff', 'marca-texto': '#4b2f8f', gold: '#b88b5b' },
  escuro: { bg: '#12151b', panel: '#1a1e26', 'panel-2': '#20252e', line: '#343b47', ink: '#e9ecf1', muted: '#aab2bf', link: '#6cc3d3',
    inversa: '#2a2566', 'inversa-2': '#0e0b26', 'marca-cheio': '#2f2a6b', 'marca-cheio-hover': '#3a3480', 'marca-sobre': '#ffffff',
    'marca-suave': '#251c39', 'marca-texto': '#c7bae8', gold: '#d6a874' },
};
/** Texto sobre fundo: o primeiro precisa de 4,5:1 sobre cada um dos fundos. */
const PARES: Array<[CorDoTema, CorDoTema[]]> = [
  ['ink', ['bg', 'panel', 'panel-2']], ['muted', ['bg', 'panel', 'panel-2']], ['link', ['bg', 'panel']],
  ['marca-sobre', ['marca-cheio', 'marca-cheio-hover']], ['marca-texto', ['marca-suave', 'panel']],
];
/** Campos que mexeriam na marca: um pacote com eles é recusado. */
const DA_MARCA = /^(logo|marca|brand|nome[-_]?da[-_]?marca|fonte[-_]?da[-_]?marca|brand[-_]?font|ergon)/i;
const HEX = /^#[0-9a-fA-F]{6}$/;

/** Confere e corrige um tema. Erros: o que não dá para aceitar (campo de marca, valor inválido). */
export function validarTemaPlataforma(x: unknown): { ok: true; tema: TemaPlataforma; ajustes: AjusteDoTema[] } | { ok: false; erros: string[] } {
  const erros: string[] = [];
  const o = x as Record<string, unknown> | null;
  if (!o || typeof o !== 'object' || Array.isArray(o)) return { ok: false, erros: ['tema: objeto obrigatório'] };
  for (const k of Object.keys(o)) {
    if (DA_MARCA.test(k)) erros.push(`tema: ${k} — o nome, a logo e a fonte do Ergon não mudam`);
    else if (!['nome', 'claro', 'escuro', 'fonte', 'tamanho', 'densidade', 'raio', 'largura'].includes(k)) erros.push(`tema: campo ${k} não permitido`);
  }
  const tema: TemaPlataforma = { claro: {}, escuro: {} };
  if (o.nome !== undefined) { if (typeof o.nome !== 'string' || o.nome.length > 60) erros.push('tema: nome até 60 caracteres'); else tema.nome = o.nome.trim(); }
  for (const modo of ['claro', 'escuro'] as const) {
    const c = o[modo];
    if (c === undefined) continue;
    if (!c || typeof c !== 'object' || Array.isArray(c)) { erros.push(`tema: ${modo} precisa ser um objeto de cores`); continue; }
    for (const [k, v] of Object.entries(c as Record<string, unknown>)) {
      if (!(CORES_DO_TEMA as readonly string[]).includes(k)) erros.push(DA_MARCA.test(k) ? `tema: ${modo}.${k} — a marca não muda` : `tema: cor ${modo}.${k} não existe`);
      else if (typeof v !== 'string' || !HEX.test(v)) erros.push(`tema: ${modo}.${k} precisa ser #rrggbb`);
      else tema[modo][k as CorDoTema] = v.toLowerCase();
    }
  }
  const escolha = <K extends string>(campo: string, valores: readonly K[]): K | undefined => {
    const v = o[campo];
    if (v === undefined) return undefined;
    if (typeof v === 'string' && (valores as readonly string[]).includes(v)) return v as K;
    erros.push(`tema: ${campo} deve ser ${valores.join(', ')}`); return undefined;
  };
  tema.fonte = escolha('fonte', Object.keys(FONTES_DO_TEMA) as FonteDoTema[]);
  tema.tamanho = escolha('tamanho', Object.keys(TAMANHOS) as Array<keyof typeof TAMANHOS>);
  tema.densidade = escolha('densidade', Object.keys(DENSIDADES) as Array<keyof typeof DENSIDADES>);
  tema.largura = escolha('largura', Object.keys(LARGURAS) as Array<keyof typeof LARGURAS>);
  if (o.raio !== undefined) { if (typeof o.raio !== 'number' || !Number.isFinite(o.raio) || o.raio < 0 || o.raio > 20) erros.push('tema: raio de 0 a 20'); else tema.raio = Math.round(o.raio); }
  for (const k of Object.keys(tema) as Array<keyof TemaPlataforma>) if (tema[k] === undefined) delete tema[k];
  if (erros.length) return { ok: false, erros };
  const { tema: legivel, ajustes } = legibilizarTema(tema);
  return { ok: true, tema: legivel, ajustes };
}

/** Ajusta o texto que ficaria ilegível (nunca o fundo: a cor da empresa fica). */
export function legibilizarTema(tema: TemaPlataforma): { tema: TemaPlataforma; ajustes: AjusteDoTema[] } {
  const ajustes: AjusteDoTema[] = [];
  const out: TemaPlataforma = { ...tema, claro: { ...tema.claro }, escuro: { ...tema.escuro } };
  for (const modo of ['claro', 'escuro'] as const) {
    const cor = (k: CorDoTema) => out[modo][k] ?? FABRICA[modo][k];
    for (const [texto, fundos] of PARES) {
      for (const fundo of fundos) {
        const antes = cor(texto);
        const r = ratioRgb(parseColor(antes)!.rgb, parseColor(cor(fundo))!.rgb);
        if (r >= MIN_TEXTO) continue;
        const depois = ensureContrast(antes, cor(fundo), MIN_TEXTO).toLowerCase();
        out[modo][texto] = depois;
        ajustes.push({ modo, cor: texto, antes, depois, sobre: fundo, razao: Math.round(r * 100) / 100 });
      }
    }
  }
  return { tema: out, ajustes };
}

// ---------------------------------------------------------------------------------------------- a partir da empresa

const rgbDe = (h: string): Rgb => parseColor(h)!.rgb;
const mistura = (a: Rgb, b: Rgb, t: number): Rgb => a.map((v, i) => v * (1 - t) + b[i] * t) as Rgb;
const BRANCO: Rgb = [255, 255, 255]; const PRETO: Rgb = [0, 0, 0];
const hex = (c: Rgb) => toHex(c).toLowerCase();

/**
 * "A partir das cores da minha empresa": 1 a 3 cores (#rrggbb). A primeira vira a cor da marca (botões, barra), a
 * segunda os links e destaques, a terceira o dourado. Os fundos ganham um toque da primeira. Contraste corrigido.
 */
export function temaDaEmpresa(cores: string[], nome?: string): TemaPlataforma {
  const v = cores.filter((c) => HEX.test(c)).slice(0, 3).map(rgbDe);
  if (!v.length) throw new Error('uma cor #rrggbb, pelo menos');
  const [p, s = p, t = s] = v;
  const tema: TemaPlataforma = {
    ...(nome ? { nome: nome.slice(0, 60) } : {}),
    claro: {
      bg: hex(mistura(BRANCO, p, 0.05)), panel: hex(mistura(BRANCO, p, 0.015)), 'panel-2': hex(mistura(BRANCO, p, 0.035)), line: hex(mistura(BRANCO, p, 0.14)),
      ink: hex(mistura(PRETO, p, 0.15)), muted: hex(mistura([90, 90, 90], p, 0.12)), link: hex(s),
      inversa: hex(mistura(p, PRETO, 0.35)), 'inversa-2': hex(mistura(p, PRETO, 0.55)),
      'marca-cheio': hex(p), 'marca-cheio-hover': hex(mistura(p, PRETO, 0.18)), 'marca-sobre': '#ffffff',
      'marca-suave': hex(mistura(BRANCO, p, 0.12)), 'marca-texto': hex(mistura(p, PRETO, 0.25)), gold: hex(t),
    },
    escuro: {
      bg: hex(mistura([16, 18, 22], p, 0.06)), panel: hex(mistura([24, 27, 33], p, 0.07)), 'panel-2': hex(mistura([30, 34, 41], p, 0.08)), line: hex(mistura([50, 56, 66], p, 0.12)),
      ink: '#e9ecf1', muted: '#aab2bf', link: hex(mistura(s, BRANCO, 0.45)),
      inversa: hex(mistura(p, PRETO, 0.25)), 'inversa-2': hex(mistura(p, PRETO, 0.6)),
      'marca-cheio': hex(mistura(p, PRETO, 0.1)), 'marca-cheio-hover': hex(mistura(p, BRANCO, 0.1)), 'marca-sobre': '#ffffff',
      'marca-suave': hex(mistura([24, 27, 33], p, 0.25)), 'marca-texto': hex(mistura(p, BRANCO, 0.6)), gold: hex(mistura(t, BRANCO, 0.3)),
    },
  };
  // os botões: o texto (branco, ou escuro se a cor for clara) precisa de 4,5:1 sobre a cor e sobre o "passar o mouse";
  // a cor da empresa escurece (ou clareia) só o necessário
  for (const modo of ['claro', 'escuro'] as const) {
    const base = rgbDe(tema[modo]['marca-cheio']!);
    const escuro = ratioRgb(PRETO, base) > ratioRgb(BRANCO, base) && ratioRgb([17, 17, 17], base) >= MIN_TEXTO;
    const texto: Rgb = escuro ? [17, 17, 17] : BRANCO; const rumo = escuro ? BRANCO : PRETO;
    const ate = (c: Rgb) => { let x = c; for (let i = 0; i < 40 && ratioRgb(texto, x) < MIN_TEXTO; i++) x = mistura(x, rumo, 0.06); return x; };
    const cheio = ate(base);
    tema[modo]['marca-cheio'] = hex(cheio);
    tema[modo]['marca-cheio-hover'] = hex(ate(mistura(cheio, rumo, 0.12)));
    tema[modo]['marca-sobre'] = hex(texto);
    for (const k of ['inversa', 'inversa-2'] as const) tema[modo][k] = hex((() => { let x = rgbDe(tema[modo][k]!); for (let i = 0; i < 40 && ratioRgb(BRANCO, x) < MIN_TEXTO; i++) x = mistura(x, PRETO, 0.06); return x; })());
  }
  return legibilizarTema(tema).tema;
}

/** As variáveis de CSS do tema num modo (a tela põe em :root). O que o tema não muda fica com o de fábrica. */
export function variaveisDoTema(tema: TemaPlataforma, modo: ModoDoTema): Record<string, string> {
  const v: Record<string, string> = {};
  for (const [k, c] of Object.entries(tema[modo] ?? {})) {
    if (!c) continue;
    v[`--${k}`] = c;
    if (k === 'link') v['--teal'] = c;
    if (k === 'marca-cheio') v['--navy'] = c;
  }
  if (tema.fonte) v['--font'] = FONTES_DO_TEMA[tema.fonte];
  if (tema.raio !== undefined) v['--radius'] = `${tema.raio}px`;
  if (tema.tamanho) v['--tema-tamanho'] = TAMANHOS[tema.tamanho];
  if (tema.densidade) v['--tema-densidade'] = String(DENSIDADES[tema.densidade]);
  if (tema.largura) v['--tema-largura'] = LARGURAS[tema.largura];
  return v;
}
