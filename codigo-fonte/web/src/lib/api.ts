// Cliente HTTP: mesma origem, cookie HttpOnly e token CSRF em cabeçalho. Nenhum segredo no navegador.
// O idioma da tela vai em X-Ergon-Lang (o que o servidor gera na hora segue ele) e os textos que o servidor manda com
// código (campo_t) chegam já no idioma da tela (lib/textos-tela.ts: traduzirResposta).
import { idiomaAtual, t } from '../i18n/index.ts';
import { anotarCodigoErro } from './relato.ts';
import { traduzirResposta } from './textos-tela.ts';
import { erroNaTela } from './erro-tela.ts';
let csrf = '';
export function setCsrf(t: string) { csrf = t; }

export class ApiError extends Error {
  status: number; code: string;
  constructor(status: number, code: string, message: string) { super(message); this.status = status; this.code = code; }
}

/**
 * Guarda da sessão: tela trancada (423 locked) e confirmação de identidade (401 reauth) pausam o pedido até a
 * pessoa destrancar/confirmar, e então ele é refeito uma vez. Os demais (sem sessão, proteger, 2º fator) só avisam.
 */
type Guard = (code: string) => Promise<boolean>;
let guard: Guard | null = null;
export function setGuard(g: Guard | null) { guard = g; }

async function call<T>(method: string, url: string, body?: unknown, headers: Record<string, string> = {}, retried = false): Promise<T> {
  const init: RequestInit = { method, credentials: 'same-origin', headers: { 'X-Ergon-Lang': idiomaAtual(), ...headers } };
  if (method !== 'GET') (init.headers as Record<string, string>)['X-CSRF-Token'] = csrf;
  if (body instanceof Blob) init.body = body;
  else if (body !== undefined) { init.body = JSON.stringify(body); (init.headers as Record<string, string>)['Content-Type'] = 'application/json'; }
  const res = await fetch(url, init);
  const text = await res.text();
  let json: unknown = null;
  try { json = text ? traduzirResposta(JSON.parse(text)) : null; } catch { json = null; }
  if (!res.ok) {
    const j = (json ?? {}) as { error?: string; message?: string };
    const code = j.error ?? 'erro'; // i18n-ok: código interno do erro, não aparece na tela
    // só o código (ex.: world_offline), para os dados técnicos de "Relatar um problema" (lib/relato.ts)
    anotarCodigoErro(code);
    if (guard && !retried && ((res.status === 423 && code === 'locked') || (res.status === 401 && code === 'reauth'))) {
      if (await guard(code)) return call<T>(method, url, body, headers, true);
    } else if (guard && (res.status === 428 || (res.status === 401 && code === 'unauthenticated') || (res.status === 423 && (code === 'sealed' || code === 'person_sealed')))) void guard(code);
    throw new ApiError(res.status, code, j.message ?? `HTTP ${res.status}`);
  }
  // rc.51: "Ergon, bloquear sistema" (digitado ou falado aqui) travou o Ergon para a pessoa: a tela volta para a entrada
  if (json && typeof json === 'object' && (json as { bloqueado?: unknown }).bloqueado === true && url.startsWith('/api/conversations/')) {
    setTimeout(() => window.location.reload(), 50);
  }
  return json as T;
}

export const api = {
  get: <T>(url: string) => call<T>('GET', url),
  post: <T>(url: string, body?: unknown) => call<T>('POST', url, body ?? {}),
  patch: <T>(url: string, body: unknown) => call<T>('PATCH', url, body),
  put: <T>(url: string, body: unknown) => call<T>('PUT', url, body),
  /** POST que devolve um arquivo (o áudio do "Ouvir"); erro como nos outros */
  /** `cabecalhos`: quem precisa ler um cabeçalho da resposta (o "Ouvir" sabe se a voz foi a reserva) */
  postBlob: async (url: string, body: unknown, cabecalhos?: (h: Headers) => void): Promise<Blob> => {
    const res = await fetch(url, { method: 'POST', credentials: 'same-origin', body: JSON.stringify(body),
      headers: { 'X-Ergon-Lang': idiomaAtual(), 'X-CSRF-Token': csrf, 'Content-Type': 'application/json' } });
    if (res.ok) { cabecalhos?.(res.headers); return res.blob(); }
    let j: { error?: string; message?: string } = {};
    try { j = traduzirResposta(await res.json()) as typeof j; } catch { /* sem corpo */ }
    throw new ApiError(res.status, j.error ?? 'erro', j.message ?? `HTTP ${res.status}`); // i18n-ok: código interno do erro
  },
  del: <T>(url: string, body?: unknown) => call<T>('DELETE', url, body),
  /** bytes crus (o logo das entregas, já conferido e convertido em PNG na tela) */
  putBytes: <T>(url: string, data: Blob) => call<T>('PUT', url, data, { 'Content-Type': 'application/octet-stream' }),
  upload: <T>(file: File, taskId?: string) => call<T>('POST', '/api/artifacts', file, {
    'Content-Type': 'application/octet-stream', 'X-Filename': encodeURIComponent(file.name), 'X-File-Type': file.type || 'application/octet-stream',
    ...(taskId ? { 'X-Task-Id': taskId } : {}),
  }),
};

/**
 * Envia um arquivo com o andamento (0–1): a conversa e Documentos mostram a barra enquanto sobe. `where`: a conversa
 * (vai para a pasta do colega), a pasta escolhida ou o card.
 */
export function uploadFile<T>(file: File, where: { conversationId?: string; folderId?: string; taskId?: string }, onProgress?: (p: number) => void, signal?: AbortSignal): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('POST', '/api/artifacts');
    x.withCredentials = true;
    x.setRequestHeader('Content-Type', 'application/octet-stream');
    x.setRequestHeader('X-CSRF-Token', csrf);
    x.setRequestHeader('X-Ergon-Lang', idiomaAtual());
    x.setRequestHeader('X-Filename', encodeURIComponent(file.name));
    x.setRequestHeader('X-File-Type', file.type || 'application/octet-stream');
    if (where.conversationId) x.setRequestHeader('X-Conversation-Id', where.conversationId);
    if (where.folderId) x.setRequestHeader('X-Folder-Id', where.folderId);
    if (where.taskId) x.setRequestHeader('X-Task-Id', where.taskId);
    x.upload.onprogress = (e) => { if (e.lengthComputable) onProgress?.(e.loaded / e.total); };
    x.onload = () => {
      let j: { error?: string; message?: string } & Record<string, unknown> = {};
      try { j = traduzirResposta(JSON.parse(x.responseText || '{}')); } catch { /* sem corpo */ }
      if (x.status >= 200 && x.status < 300) resolve(j as T);
      else reject(new ApiError(x.status, j.error ?? 'erro', j.message ?? `HTTP ${x.status}`)); // i18n-ok: código interno do erro
    };
    x.onerror = () => reject(new ApiError(0, 'network', t('geral.arquivo.conexaoCaiu')));
    x.onabort = () => reject(new ApiError(0, 'aborted', t('geral.arquivo.envioCancelado')));
    signal?.addEventListener('abort', () => x.abort(), { once: true });
    x.send(file);
  });
}

/**
 * POST que devolve arquivo (ex.: o .ergon montado pelo editor, o ZIP de "Baixar meus dados"). A mesma guarda da sessão:
 * tela trancada ou confirmação de identidade pausam o pedido até a pessoa digitar a senha, e ele é refeito uma vez.
 */
export async function postForFile(url: string, body: unknown, retried = false): Promise<{ blob: Blob; headers: Headers }> {
  const res = await fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf, 'X-Ergon-Lang': idiomaAtual() }, body: JSON.stringify(body) });
  if (!res.ok) {
    const j = traduzirResposta(await res.json().catch(() => ({}))) as { error?: string; message?: string };
    const code = j.error ?? 'erro'; // i18n-ok: código interno do erro, não aparece na tela
    if (guard && !retried && ((res.status === 423 && code === 'locked') || (res.status === 401 && code === 'reauth'))) {
      if (await guard(code)) return postForFile(url, body, true);
    }
    throw new ApiError(res.status, code, j.message ?? `HTTP ${res.status}`);
  }
  return { blob: await res.blob(), headers: res.headers };
}

/** Entrega um arquivo para a pessoa salvar. */
export function salvarArquivo(blob: Blob, nome: string): void {
  const u = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = u; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
  window.setTimeout(() => URL.revokeObjectURL(u), 60_000);
}
/** O nome do arquivo no cabeçalho do servidor (attachment; filename="..."), ou o padrão se vier algo estranho. */
export function nomeDoAnexo(disposicao: string | null, padrao: string): string {
  const m = /filename="([^"]{1,120})"/.exec(disposicao ?? '');
  return m && /^[\w.() -]+$/.test(m[1]) ? m[1] : padrao;
}

export function requestId(): string {
  return crypto.randomUUID();
}

/** Evento da tela: o World pediu o e-mail confirmado; Configurações › Ergon World abre a caixa do código. */
export const EMAIL_PEDIDO = 'ergon:world-email-unverified';
let focoEmail = false;
/**
 * O World recusou (403 email_unverified: criar ou comprar sem o e-mail da conta confirmado): leva a pessoa à caixa de
 * confirmação (código e "reenviar") em Configurações › Ergon World, já com o campo do código em foco.
 */
export function pedirConfirmacaoEmail(): void {
  focoEmail = true;
  window.dispatchEvent(new Event(EMAIL_PEDIDO));
  if (!location.hash.startsWith('#configuracao?world')) location.hash = '#configuracao?world';
}
/** A caixa de confirmação pergunta, ao aparecer, se veio de um pedido (e então toma o foco); vale uma vez. */
export function tomarFocoEmail(): boolean { const v = focoEmail; focoEmail = false; return v; }

/**
 * O porquê do erro em uma linha, para a tela (rc.51, padronização, ponto 3: o caminho comum passa pelo modelo de erro de
 * lib/erro-tela.ts). A frase de gente do servidor vai como está; o técnico (exceção, rede, inglês de biblioteca, o
 * "HTTP 404" de reserva) vira a frase do código no idioma da tela. Quem quer o cartão inteiro usa <ErroCartao erro={e} />.
 */
export function errMsg(e: unknown): string {
  const x = erroNaTela(e, idiomaAtual());
  return x.porque ?? t(`geral.erro.${x.porqueCodigo}`);
}
