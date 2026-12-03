/**
 * Atalhos de teclado (rc.50, item 8): um registro só de ações, o mesmo que a paleta (Ctrl+K) e a folha de atalhos (`?`)
 * mostram. Cada ação tem id, grupo, onde vale (escopo) e o atalho padrão; a pessoa troca, desliga ou importa os seus
 * (preferências dela, no servidor). O validador recusa o que atropela edição e sistema, e o que já é de outra ação no
 * mesmo escopo; avisa o que o navegador usa.
 *
 * As telas registram o que fazer (registrarAtalho) enquanto estão abertas; o ouvinte único (ouvirAtalhos, no App)
 * lê a tecla, acha a ação e chama.
 */
import { useEffect } from 'react';

export type Escopo = 'global' | 'conversa' | 'cidade' | 'quadro';
export type Grupo = 'navegar' | 'paleta' | 'conversar' | 'trabalho' | 'tela' | 'desfazer';
export interface AcaoAtalho {
  id: string; grupo: Grupo; escopo: Escopo;
  /** o padrão no conjunto "Padrão" (null = sem atalho até a pessoa gravar) */
  padrao: string | null;
  /** fica no conjunto "Mínimo" */
  minimo?: boolean;
}

/** As ações com atalho (só as que a tela sabe fazer; o teste confere que nenhum padrão repete nem é reservado). */
export const ACOES: readonly AcaoAtalho[] = [
  { id: 'nav.voltar', grupo: 'navegar', escopo: 'global', padrao: 'Alt+←' },
  { id: 'nav.avancar', grupo: 'navegar', escopo: 'global', padrao: 'Alt+→' },
  { id: 'nav.cidade', grupo: 'navegar', escopo: 'global', padrao: 'Alt+H' },
  { id: 'nav.tarefas', grupo: 'navegar', escopo: 'global', padrao: 'Alt+Q' },
  { id: 'nav.fluxos', grupo: 'navegar', escopo: 'global', padrao: 'F4' },
  { id: 'nav.aguardando', grupo: 'navegar', escopo: 'global', padrao: 'Alt+W' },
  { id: 'nav.rotinas', grupo: 'navegar', escopo: 'global', padrao: 'Alt+R' },
  { id: 'nav.documentos', grupo: 'navegar', escopo: 'global', padrao: 'Alt+A' },
  { id: 'nav.conexoes', grupo: 'navegar', escopo: 'global', padrao: 'Alt+X' },
  { id: 'nav.agentes', grupo: 'navegar', escopo: 'global', padrao: 'Alt+G' },
  { id: 'nav.configuracoes', grupo: 'navegar', escopo: 'global', padrao: 'Ctrl+,' },
  { id: 'nav.ajuda', grupo: 'navegar', escopo: 'global', padrao: 'F1', minimo: true },
  { id: 'nav.folha', grupo: 'navegar', escopo: 'global', padrao: '?' },
  { id: 'paleta', grupo: 'paleta', escopo: 'global', padrao: 'Ctrl+K', minimo: true },
  { id: 'conversa.coordenador', grupo: 'conversar', escopo: 'global', padrao: 'F2' },
  { id: 'conversa.campo', grupo: 'conversar', escopo: 'conversa', padrao: 'Alt+M' },
  { id: 'conversa.parar', grupo: 'conversar', escopo: 'conversa', padrao: 'Ctrl+.' },
  { id: 'trabalho.revisao', grupo: 'trabalho', escopo: 'conversa', padrao: 'Alt+Shift+R' },
  { id: 'tela.foco', grupo: 'tela', escopo: 'global', padrao: 'F9' },
  { id: 'tela.recolher', grupo: 'tela', escopo: 'global', padrao: 'Ctrl+\\' },
  { id: 'tela.tema', grupo: 'tela', escopo: 'global', padrao: 'Alt+Shift+T' },
  { id: 'desfazer', grupo: 'desfazer', escopo: 'global', padrao: 'Ctrl+Z', minimo: true },
  { id: 'refazer', grupo: 'desfazer', escopo: 'global', padrao: 'Ctrl+Shift+Z', minimo: true },
];
export const GRUPOS: readonly Grupo[] = ['navegar', 'paleta', 'conversar', 'trabalho', 'tela', 'desfazer'];

/**
 * Nunca aceitos (edição e sistema). Ctrl+Z, Ctrl+Shift+Z e Ctrl+Y ficam de fora desta lista só para o desfazer do
 * Ergon, e só fora de um campo de texto (dentro dele, continuam desfazendo o texto).
 */
const RESERVADAS_CTRL = ['C', 'V', 'X', 'A', 'S', 'P', 'F', 'R', 'T', 'W', 'N', 'TAB', 'L', 'D', 'H', 'J', 'Q', '+', '-', '=', '0'];
const RESERVADOS = new Set(['Alt+F4', 'Alt+Tab', 'Ctrl+Alt+Delete', 'F5', 'F11', 'F12', 'Escape', 'Enter', 'Tab', 'Shift+Tab',
  ...RESERVADAS_CTRL.flatMap((k) => [`Ctrl+${k}`, `Ctrl+Shift+${k}`, `Meta+${k}`, `Meta+Shift+${k}`])]);
const DESFAZER = new Set(['Ctrl+Z', 'Ctrl+Shift+Z', 'Ctrl+Y', 'Meta+Z', 'Meta+Shift+Z']);
/** O que o navegador usa (o app desktop não): aceito, com aviso. */
const DO_NAVEGADOR = new Set(['Alt+F', 'Alt+E', 'Alt+D', 'F3', 'F6', 'F7', 'F10']);
/** No Firefox, abrem os menus. */
const DO_FIREFOX = new Set(['Alt+H', 'Alt+T', 'Alt+V', 'Alt+S', 'Alt+B']);

export const ehMac = (): boolean => typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

const SETAS: Record<string, string> = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓' };
/**
 * A tecla apertada como texto ("Alt+Shift+K"). Letras pela posição física no Mac (lá Option+letra digita ç, ƒ, ©) e pela
 * letra do teclado no resto (o C do ABNT2 é o C). null = só modificador.
 */
export function comboDe(e: Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey'>, mac = ehMac()): string | null {
  if (['Control', 'Alt', 'Shift', 'Meta', 'AltGraph', 'CapsLock'].includes(e.key)) return null;
  let k = e.key;
  if (mac && e.altKey && /^Key[A-Z]$/.test(e.code)) k = e.code.slice(3);
  else if (/^Digit\d$/.test(e.code) && (e.altKey || e.ctrlKey)) k = e.code.slice(5);
  if (SETAS[k]) k = SETAS[k];
  else if (k === ' ') k = 'Space';
  else if (k.length === 1) k = k.toUpperCase();
  // "?" já é Shift+/ : a folha de atalhos é o "?" puro
  const shift = e.shiftKey && !(k === '?' && !e.ctrlKey && !e.altKey && !e.metaKey);
  return [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', shift && 'Shift', e.metaKey && 'Meta', k].filter(Boolean).join('+');
}

/** O padrão no Mac: Alt vira Ctrl+Alt (Option+letra digita caracteres lá). */
export function noSistema(combo: string, mac = ehMac()): string {
  return mac && /^Alt\+/.test(combo) && !/^Alt\+[←→↑↓]$/.test(combo) ? `Ctrl+${combo}` : combo;
}

export type Conjunto = 'padrao' | 'minimo' | 'lista';
export interface PrefAtalhos { conjunto: Conjunto; desligados: boolean; meus: Record<string, string | null> }
export const PREF_PADRAO: PrefAtalhos = { conjunto: 'padrao', desligados: false, meus: {} };

/** Teclado de lista (como no Gmail): letras sozinhas, só se a pessoa escolher o conjunto. */
const DA_LISTA: Record<string, string> = { 'nav.tarefas': 'G', 'nav.cidade': 'H', 'conversa.coordenador': 'C' };

/** O mapa em vigor: ação → combinação (sem as desligadas). */
export function mapaDe(p: PrefAtalhos, mac = ehMac()): Map<string, string> {
  const m = new Map<string, string>();
  if (p.desligados) return m;
  for (const a of ACOES) {
    const base = p.conjunto === 'minimo' ? (a.minimo ? a.padrao : null) : p.conjunto === 'lista' ? DA_LISTA[a.id] ?? a.padrao : a.padrao;
    const c = a.id in p.meus ? p.meus[a.id] : base && noSistema(base, mac);
    if (c) m.set(a.id, c);
  }
  return m;
}

const escopoDe = (id: string): Escopo => ACOES.find((a) => a.id === id)?.escopo ?? 'global';
/** Escopos que valem ao mesmo tempo: o global com todos; conversa, cidade e quadro nunca juntos. */
const sobrepoe = (a: Escopo, b: Escopo) => a === 'global' || b === 'global' || a === b;
const temModificador = (c: string) => /^(Ctrl|Alt|Meta)\+/.test(c) || /^(Shift\+)?F\d{1,2}$/.test(c) || /^Shift\+/.test(c) && c.split('+').length > 2;

export type Validacao =
  | { ok: false; motivo: 'reservado' | 'conflito' | 'vazio'; com?: string }
  | { ok: true; aviso?: 'navegador' | 'firefox' | 'altgr' | 'tecla' };
/** Pode gravar esta combinação para esta ação? Recusa reservados e conflitos; avisa o que o navegador usa. */
export function validar(combo: string, acao: string, mapa: Map<string, string>): Validacao {
  if (!combo) return { ok: false, motivo: 'vazio' };
  if (RESERVADOS.has(combo) || (DESFAZER.has(combo) && acao !== 'desfazer' && acao !== 'refazer')) return { ok: false, motivo: 'reservado' };
  const esc = escopoDe(acao);
  for (const [outra, c] of mapa) if (outra !== acao && c === combo && sobrepoe(esc, escopoDe(outra))) return { ok: false, motivo: 'conflito', com: outra };
  if (DO_NAVEGADOR.has(combo)) return { ok: true, aviso: 'navegador' };
  if (DO_FIREFOX.has(combo)) return { ok: true, aviso: 'firefox' };
  if (/^Ctrl\+Alt\+/.test(combo) && !ehMac()) return { ok: true, aviso: 'altgr' };
  if (!temModificador(combo) && combo !== '?') return { ok: true, aviso: 'tecla' };
  return { ok: true };
}

/** Os conflitos de um arquivo importado, antes de aplicar (ação → motivo). */
export function conflitosDe(meus: Record<string, string | null>, base: PrefAtalhos): Array<{ acao: string; combo: string; motivo: string; com?: string }> {
  const mapa = mapaDe({ ...base, meus: {} });
  const out: Array<{ acao: string; combo: string; motivo: string; com?: string }> = [];
  for (const [acao, combo] of Object.entries(meus)) {
    if (!ACOES.some((a) => a.id === acao)) { out.push({ acao, combo: String(combo), motivo: 'desconhecida' }); continue; }
    if (combo === null) { mapa.delete(acao); continue; }
    const v = validar(combo, acao, mapa);
    if (!v.ok) out.push({ acao, combo, motivo: v.motivo, com: v.com });
    else mapa.set(acao, combo);
  }
  return out;
}

// ---- o ouvinte único ---------------------------------------------------------------------------------------------
type Fazer = () => void;
const feitos = new Map<string, Fazer[]>();
/** Uma tela diz o que fazer numa ação enquanto está aberta (a mais recente vence). */
export function registrarAtalho(id: string, fazer: Fazer): () => void {
  const l = feitos.get(id) ?? [];
  l.push(fazer); feitos.set(id, l);
  return () => { const x = feitos.get(id) ?? []; const i = x.lastIndexOf(fazer); if (i >= 0) x.splice(i, 1); };
}
export function useAtalho(id: string, fazer: Fazer | null): void {
  useEffect(() => (fazer ? registrarAtalho(id, fazer) : undefined), [id, fazer]);
}
const emCampo = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
};
let gravando = false;
/** Enquanto a tela de Atalhos grava uma tecla, nenhum atalho dispara. */
export function setGravando(v: boolean): void { gravando = v; }

/** O ouvinte do App: lê a tecla, acha a ação no mapa em vigor e chama quem registrou. */
export function ouvirAtalhos(mapa: () => Map<string, string>): () => void {
  const on = (e: KeyboardEvent) => {
    if (gravando || e.isComposing || e.defaultPrevented) return;
    const combo = comboDe(e);
    if (!combo) return;
    const campo = emCampo(e.target);
    // dentro de um campo: só atalho com Ctrl/Alt/⌘ ou tecla F; Ctrl+Z ali é o desfazer do texto
    if (campo && (!temModificador(combo) || DESFAZER.has(combo))) return;
    for (const [id, c] of mapa()) {
      if (c !== combo) continue;
      const f = feitos.get(id)?.at(-1);
      if (!f) continue;
      e.preventDefault();
      f();
      return;
    }
  };
  addEventListener('keydown', on);
  return () => removeEventListener('keydown', on);
}
