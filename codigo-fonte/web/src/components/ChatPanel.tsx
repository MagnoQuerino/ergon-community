import { Documento } from './Documento.tsx';
import { daSemente } from '../i18n/sementes.ts';
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { fmtDataHora, fmtHora, idiomaAtual, tn, useT } from '../i18n/index.ts';
import { falarMensagem, idiomaDaFala, temFalaDoSistema, type Fala } from '../lib/fala.ts';
import { textoFalado } from '../lib/conversa-voz.ts';
import { AudioDaMensagem } from './AudioDaMensagem.tsx';
import { ApiError, api, errMsg, requestId, uploadFile } from '../lib/api.ts';
import { dragHasFiles, inlinePreview, isImage, kindOf, size } from '../lib/files.ts';
import { useLiveEvent, useResource } from '../lib/live.ts';
import { useAtalho } from '../lib/atalhos.ts';
import { plainText, toWordHtml } from '../lib/markdown.ts';
import { openCard } from '../lib/open.ts';
import { stripControl, type Agent, type AiStatus, type Attachment, type Conversation, type Message, type Proposal } from '../lib/types.ts';
import { ConfirmPopup } from './ConfirmPopup.tsx';
import { HandoffCard, PermissionCard, QuestionCard, RequestCard, SecretCard, SystemNote } from './ChatCards.tsx';
import { AvisoNaConversa } from './AvisoNaConversa.tsx';
import { LinhaAndamento } from './LinhaAndamento.tsx';
import { ErroDaConversa } from './ErroDaConversa.tsx';
import { Estado } from './Estado.tsx';
import { estadoDe, type Estado as CodigoEstado } from '../lib/estados.ts';
import { lerAviso } from '../lib/avisos-conversa.ts';
import { ehTipoDePasso, resumoValido, type ResumoDoAndamento, type TipoDePasso } from '../lib/andamento.ts';
import { ComandosBar, DicaDeAtalhos, MarcaDoComando, useFraseDoComando, type ResultadoComando } from './Comandos.tsx';
import { Icon } from './Icon.tsx';
import { NavegadorAoVivo } from './NavegadorAoVivo.tsx';
import { OrientarCampo } from './AjustesEquipe.tsx';
import { TextoLongo } from './TextoLongo.tsx';
import { CartaoModelo } from './CartaoModelo.tsx';
import { EscolhaLiberar, extraDeLiberar, TextoDaAprovacao, type Liberar } from './CartaoAprovacao.tsx';
import { BotoesPrazo, BotoesRegra, alcanceSugerido } from './CartaoRegra.tsx';
import { ACAO, FILEIRA } from '../lib/cartoes-acoes.ts';
import { AgentProfile, type ProfileFields } from './AgentProfile.tsx';
import { Markdown } from './Markdown.tsx';
import { RECURSOS, ehAudio, type RecursosEstado } from '../lib/recursos.ts';
import { ConversaPorVoz } from './ConversaPorVoz.tsx';
import { GravadorDeVoz } from './GravadorDeVoz.tsx';
import { AgentAvatar } from './AgentAvatar.tsx';
import { MaisDoCampo } from './MaisDoCampo.tsx';
import { CenaVazio } from '../arte/Cena.tsx';
import { BotaoCompartilhar, CartaoCompartilhado, CompartilharDialogo } from './Compartilhar.tsx';
import { useVisuaisDaConversa } from '../visuais/conversa.ts';
import { ContextoVisuais } from '../visuais/contexto.ts';
import { visuaisComoTexto } from '../../../shared/visuais/texto.ts';
import { votoDe } from '../../../shared/visuais/cercas.ts';

/** Rascunhos das conversas (por agente), só na memória da aba: nada de conteúdo da conversa em disco ou na URL. */
const DRAFTS = new Map<string, string>();

/** Sugestões da conversa vazia, no jeito de cada colega (clicar põe no campo; nada de comando para decorar). */
const COLEGAS_COM_SUGESTAO = ['aristoteles', 'hipatia', 'herodoto', 'arquimedes', 'fidias', 'socrates', 'platao', 'hesiodo', 'diogenes', 'aspasia', 'euclides', 'hipodamo'] as const;
type ComSugestao = (typeof COLEGAS_COM_SUGESTAO)[number] | 'outro';
const temSugestao = (k: string | null): k is (typeof COLEGAS_COM_SUGESTAO)[number] => (COLEGAS_COM_SUGESTAO as readonly string[]).includes(k ?? '');
/** as chaves das três sugestões do colega (as que terminam em espaço continuam no campo) */
const suggestionsFor = (a: { char_key: string | null }): Array<`conversas.sugestao.${ComSugestao}${1 | 2 | 3}`> => {
  const k: ComSugestao = temSugestao(a.char_key) ? a.char_key : 'outro';
  return [`conversas.sugestao.${k}1`, `conversas.sugestao.${k}2`, `conversas.sugestao.${k}3`];
};

/**
 * O colega da conversa: a linha leve que quem abriu já tem (nome, papel, setor, cor) basta para conversar; com o
 * perfil completo (GET /api/agents/:id), o cabeçalho fora das janelas mostra também a história e o perfil.
 */
type ChatAgent = Pick<Agent, 'id' | 'name' | 'role' | 'color' | 'sector_name' | 'char_key'> & Partial<ProfileFields>;

/** Corta um texto em uma linha (citação, marcadas). */
const clip1 = (t: string, n: number) => { const x = t.replace(/\s+/g, ' ').trim(); return x.length > n ? `${x.slice(0, n - 1)}…` : x; };

/** O estado do card que saiu da conversa, no dicionário de estados (rc.51, ponto 4): feito, esperando você ou em andamento. */
const CARD_STATE = (c: { completed: number; work_state: string | null }): CodigoEstado => (Number(c.completed) ? 'feito' : c.work_state === 'aguardando_aprovacao' ? 'voce' : 'andamento'); // i18n-ok: códigos do dicionário de estados

/** O que a lista de mensagens traz além do tipo comum (rc.51): o aviso com código e o andamento da resposta. */
type ExtrasDaMensagem = { aviso?: unknown; andamento?: unknown };

/** Arquivo subindo ou pronto para ir junto da mensagem. */
interface Pending { key: string; file: File; progress: number; art: Attachment | null; error: string | null; abort: AbortController }

/** Mensagem que você acabou de mandar (aparece na hora, antes de o servidor confirmar). */
interface Optimistic { key: string; text: string; files: Attachment[]; serverId: string | null; queued: boolean }

/** A nota do sistema virou o quê: ficha simples, falha com "tentar de novo", parada, ou ação de Documentos com desfazer. */
function systemKind(text: string): { kind: 'fail' | 'stop' | 'docs' | 'note'; text: string; undo: string | null } {
  const undo = text.match(/\{\{desfazer:(aud_[a-f0-9]{32})\}\}/)?.[1] ?? null;
  const clean = text.replace(/\s*\{\{desfazer:aud_[a-f0-9]{32}\}\}/, '').replace(/^Sistema — /, '');
  if (/^Não deu certo desta vez: /.test(clean)) return { kind: 'fail', text: clean, undo: null };
  // i18n-ok: reconhece a nota que o servidor escreve (em português); a nota em si vem pronta de lá
  if (clean === 'Você interrompeu.' || /^Parou: /.test(clean)) return { kind: 'stop', text: clean, undo: null };
  if (/^Documentos — /.test(clean)) return { kind: 'docs', text: clean.replace(/^Documentos — /, ''), undo };
  return { kind: 'note', text: clean, undo: null };
}

function download(name: string, mime: string, body: string) {
  const url = URL.createObjectURL(new Blob([body], { type: mime }));
  const a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Ficha de um arquivo da mensagem (imagem com miniatura; o resto com o tipo); clicar abre ou baixa. */
function FileChip({ f, progress, error, onRemove }: { f: { filename: string; mime: string; size: number; id?: string }; progress?: number; error?: string | null; onRemove?: () => void }) {
  const t = useT();
  const href = f.id ? `/api/artifacts/${f.id}/download${inlinePreview(f.mime) ? '?inline=1' : ''}` : undefined;
  // .md abre como documento formatado (rc.42), não baixa
  const md = !!f.id && (f.mime === 'text/markdown' || /\.(md|markdown)$/i.test(f.filename));
  const [doc, setDoc] = useState(false);
  const body = (
    <>
      {f.id && isImage(f.mime) ? <img src={`/api/artifacts/${f.id}/download?inline=1`} alt="" loading="lazy" /> : <span className="fchip__icon"><Icon name={f.mime.startsWith('image/') ? 'image' : 'file'} size={16} /></span>}
      <span className="fchip__txt"><b title={f.filename}>{f.filename}</b><small>{error ? error : progress !== undefined && progress < 1 && !f.id ? t('conversas.arquivo.subindo', { pct: Math.round(progress * 100) }) : `${kindOf(f.filename, f.mime)} · ${size(f.size)}`}</small></span>
      {progress !== undefined && !f.id && !error && <span className="fchip__bar" style={{ width: `${Math.round(progress * 100)}%` }} />}
    </>
  );
  return (
    <span className={`fchip ${error ? 'fchip--err' : ''}`}>
      {href ? <a className="fchip__main" href={href} target="_blank" rel="noreferrer" title={t('conversas.arquivo.abrir')}
        onClick={md ? (e) => { e.preventDefault(); setDoc(true); } : undefined}>{body}</a> : <span className="fchip__main">{body}</span>}
      {doc && f.id && <Documento fonte={{ artifactId: f.id, tamanho: f.size }} onClose={() => setDoc(false)} />}
      {onRemove && <button type="button" className="fchip__x" onClick={onRemove} aria-label={t('conversas.arquivo.tirar', { nome: f.filename })}><Icon name="x" size={12} /></button>}
    </span>
  );
}

/** "Platão está escrevendo…", com as reticências animadas (o que ele faz agora vai na linha de andamento). */
function Typing({ who, status }: { who: string; status: string | null }) {
  const t = useT();
  const what = status === 'queued' ? t('conversas.digitando.fila', { nome: who }) : status === 'waiting_user' ? t('conversas.digitando.esperando', { nome: who })
    : t('conversas.digitando.escrevendo', { nome: who });
  return (
    <div className="msg msg--agent msg--typing" aria-live="polite">
      <span className="typing" aria-hidden="true"><i /><i /><i /></span>
      <span className="typing__txt">{what}</span>
    </div>
  );
}

export function ChatPanel({ agent, onClose, compact, draft, embedded, conversationId, hidePicker, focusMessage, onOpenConversation }: {
  agent: ChatAgent; onClose?: () => void; compact?: boolean; draft?: string | null; embedded?: boolean; conversationId?: string | null;
  /** a lista de conversas ao lado já mostra os assuntos: sem o seletor de cima */
  hidePicker?: boolean;
  /** abre já nesta mensagem (busca, marcadas): rola até ela e destaca */
  focusMessage?: string | null;
  /** outro assunto aberto daqui (bifurcar) */
  onOpenConversation?: (agentId: string, conversationId: string) => void;
}) {
  const t = useT();
  const convs = useResource<Conversation[]>(`/api/conversations?agentId=${agent.id}`, ['messages.changed']);
  const [convId, setConvId] = useState<string | null>(conversationId ?? null);
  // rascunho por agente, na memória desta aba: fechar a janela ou trocar de agente não apaga o que você digitou
  // rascunho por assunto (cada conversa guarda o que você começou a escrever nela)
  const draftKey = `${agent.id}:${conversationId ?? 'nova'}`;
  const [text, setTextRaw] = useState(() => draft ?? DRAFTS.get(draftKey) ?? '');
  const keyRef = useRef(draftKey);
  const setText = (v: string) => { setTextRaw(v); if (v) DRAFTS.set(keyRef.current, v); else DRAFTS.delete(keyRef.current); };
  useEffect(() => { if (draft) setText(draft); }, [draft]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setTextRaw(draft ?? DRAFTS.get(draftKey) ?? ''); }, [agent.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // rc.51 (ponto 3): o erro vai inteiro para o modelo de erro (ErroDaConversa); a frase pronta da tela também vale
  const [err, setErr] = useState<unknown>(null);
  const [hint, setHint] = useState<string | null>(null);
  const msgs = useResource<Message[]>(convId ? `/api/conversations/${convId}/messages` : null, ['messages.changed', 'runs.changed']);
  // propostas da coordenação (mudar setor, criar agente, ferramentas): nada muda até você aplicar
  const props = useResource<Proposal[]>(convId ? `/api/proposals?conversationId=${convId}` : null, ['proposals.changed']);
  // o cartão diz que está indo enquanto a ação roda (enviar pode levar alguns segundos) e não aceita o segundo clique;
  // já decidida noutro lugar (o painel "Aguardando você", outra aba): só relê, sem erro
  // (guarda qual foi a decisão: quem recusou não lê "Enviando…")
  const [deciding, setDeciding] = useState<Record<string, 'apply' | 'reject'>>({});
  // extra: o alcance do cartão de regra ou o prazo do cartão de aprovação (o botão escolhido)
  const decidindo = useRef(new Set<string>());
  // rc.50 (item 13): o resultado do cartão decidido (o cartão recolhe numa linha com ele)
  // rc.51 (ponto 4): a palavra do dicionário de estados (feito, cancelado, falhou), a mesma em todo cartão
  const RESULTADO = (p: Proposal) => { const e = estadoDe('cartao', p.status); return e ? <Estado e={e} /> : null; };
  // rc.50: "e liberar" no cartão de um programa que só calcula (por cartão; o padrão é só desta vez)
  const [liberarDe, setLiberarDe] = useState<Record<string, Liberar>>({});
  const decide = async (id: string, decision: 'apply' | 'reject', extra: { alcance?: string; prazo?: string; liberar?: string } = {}) => {
    if (decidindo.current.has(id)) return;
    decidindo.current.add(id);
    setErr(null); setDeciding((x) => ({ ...x, [id]: decision }));
    try { await api.post(`/api/proposals/${id}`, { decision, ...extra }); }
    catch (e) { if (!(e instanceof ApiError && e.status === 409 && e.code === 'decided')) setErr(e); }
    finally { decidindo.current.delete(id); setDeciding((x) => { const y = { ...x }; delete y[id]; return y; }); props.reload(); }
  };
  // várias propostas de uma vez (um tema inteiro, por exemplo): aplicar ou recusar todas, na ordem em que vieram
  const batch = (props.data ?? []).filter((p) => p.status === 'proposed' && !['question', 'permission', 'info_request', 'handoff', 'conexao', 'depois_de_ler', 'aprovacao', 'regra', 'segredo', 'gestao'].includes(p.kind));
  const [batchBusy, setBatchBusy] = useState(false);
  const [batchDecisao, setBatchDecisao] = useState<'apply' | 'reject'>('apply');
  const decideAll = async (decision: 'apply' | 'reject') => {
    if (batchBusy) return;
    setBatchBusy(true); setBatchDecisao(decision); setErr(null);
    const failed: string[] = [];
    for (const p of [...batch].sort((a, b) => a.created_at.localeCompare(b.created_at))) {
      try { await api.post(`/api/proposals/${p.id}`, { decision }); } catch (e) { failed.push(`${p.summary.slice(0, 60)} (${errMsg(e)})`); }
    }
    setBatchBusy(false); props.reload();
    if (failed.length) setErr(t('conversas.proposta.falharam', { n: failed.length, lista: failed.join(' · ') }));
  };

  const picked = useRef(!!conversationId);
  useEffect(() => { setConvId(conversationId ?? null); setErr(null); picked.current = !!conversationId; }, [agent.id, conversationId]); // eslint-disable-line react-hooks/exhaustive-deps
  // abre na conversa comum mais recente; as das rotinas (entregas, recomendações) ficam na lista, sem tomar a frente.
  // Sem conversa comum ainda, começa uma nova ao enviar (nada cai na conversa de entrega de uma rotina).
  useEffect(() => {
    if (picked.current || convId || !convs.data) return;
    picked.current = true;
    const common = convs.data.find((c) => !c.purpose);
    if (common) setConvId(common.id);
  }, [convs.data, convId]);

  // abrir a conversa (ou trocar de conversa) já deixa o cursor no campo: é só escrever
  const input = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { const h = window.setTimeout(() => input.current?.focus({ preventScroll: true }), 60); return () => window.clearTimeout(h); }, [convId, agent.id]);
  // o campo cresce com o texto até 4 linhas; dali em diante rola por dentro (sem barra à vista) e volta a uma linha
  // depois de enviar
  useLayoutEffect(() => {
    const el = input.current; if (!el) return;
    const cs = getComputedStyle(el);
    const linha = Number.parseFloat(cs.lineHeight) || 21;
    const extra = ['paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth'].reduce((n, k) => n + (Number.parseFloat(cs[k as 'paddingTop']) || 0), 0);
    const max = Math.round(linha * 4 + extra);
    el.style.height = 'auto';
    el.style.height = `${Math.min(max, Math.max(42, el.scrollHeight))}px`;
    el.style.overflowY = el.scrollHeight > max ? 'auto' : 'hidden';
  }, [text]);

  // sem nenhum provedor de IA conectado, os agentes não conversam: em toda tentativa, o aviso com "Conectar agora"
  const ai = useResource<AiStatus>('/api/ai/status', ['ai.changed']);
  const semIa = !!ai.data && ai.data.executor === 'real' && !ai.data.accounts.some((x) => x.connected) && !(ai.data.byok ?? []).some((x) => x.connected) && !ai.data.default.model;
  const [avisoIa, setAvisoIa] = useState(false);

  const list = msgs.data ?? [];
  const lastRun = [...list].reverse().find((m) => m.run_id);
  const busy = !!lastRun && ['queued', 'running', 'waiting_user'].includes(lastRun.run_status ?? '');
  const lastAgentId = [...list].reverse().find((m) => m.role === 'agent')?.id ?? null;

  // resposta chegando ao vivo: o texto até aqui e o que o colega faz agora (o servidor avisa; o texto vem sob pedido)
  const liveRun = busy ? lastRun?.run_id ?? null : null;
  // rc.51 (ponto 2): o passo de agora em código (a tela traduz) e o que ele já fez nesta resposta
  const [live, setLive] = useState<{ text: string; activity: string | null; passo: TipoDePasso | null; detalhe: string | null; passos: ResumoDoAndamento[] } | null>(null);
  const fetchLive = useCallback(async () => {
    if (!liveRun) return;
    try {
      const l = await api.get<{ text: string; activity: string | null; passo?: unknown; detalhe?: unknown; passos?: unknown }>(`/api/runs/${liveRun}/live`);
      setLive({ text: l.text, activity: l.activity, passo: ehTipoDePasso(l.passo) ? l.passo : null, detalhe: typeof l.detalhe === 'string' ? l.detalhe : null, passos: resumoValido(l.passos) });
    } catch { /* segue com as reticências */ }
  }, [liveRun]);
  useEffect(() => { setLive(null); if (liveRun) void fetchLive(); }, [liveRun, fetchLive]);
  useLiveEvent('runs.live', (d) => { if (d.id === liveRun) void fetchLive(); });

  // mensagem enviada aparece na hora; some quando o servidor já a mostra
  const [optimistic, setOptimistic] = useState<Optimistic[]>([]);
  const shownOptimistic = optimistic.filter((o) => !o.serverId || !list.some((m) => m.id === o.serverId));
  useEffect(() => { if (optimistic.length && optimistic.length !== shownOptimistic.length) setOptimistic(shownOptimistic); }, [list.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // rolagem: só desce sozinha se você está no fim; senão, a pílula "novas mensagens"
  const box = useRef<HTMLDivElement>(null);
  const [atEnd, setAtEnd] = useState(true);
  const [fresh, setFresh] = useState(0);
  const seen = useRef<{ conv: string | null; ids: Set<string>; ready: boolean }>({ conv: null, ids: new Set(), ready: false });
  if (seen.current.conv !== convId) seen.current = { conv: convId, ids: new Set(), ready: false };
  const isNew = (id: string) => seen.current.ready && !seen.current.ids.has(id);
  useEffect(() => {
    if (!msgs.data) return;
    const s = seen.current;
    const added = msgs.data.filter((m) => !s.ids.has(m.id));
    for (const m of msgs.data) s.ids.add(m.id);
    if (!s.ready) { s.ready = true; requestAnimationFrame(() => { box.current?.scrollTo({ top: box.current.scrollHeight }); }); return; }
    if (!added.length) return;
    if (atEnd || added.some((m) => m.role === 'user')) requestAnimationFrame(() => box.current?.scrollTo({ top: box.current.scrollHeight, behavior: 'smooth' }));
    else setFresh((n) => n + added.filter((m) => m.role !== 'user').length);
  }, [msgs.data]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (atEnd && (live?.text || busy)) box.current?.scrollTo({ top: box.current.scrollHeight }); }, [live?.text, busy]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (atEnd) box.current?.scrollTo({ top: box.current.scrollHeight, behavior: 'smooth' }); }, [props.data?.length, shownOptimistic.length]); // eslint-disable-line react-hooks/exhaustive-deps
  // rc.33: a lista encolhe quando a barra "Orientar sem interromper" aparece (e cresce quando ela some): quem estava no
  // fim continua vendo a última mensagem, em vez de ela ficar escondida debaixo da barra
  const fimRef = useRef(true);
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let altura = el.clientHeight;
    const ro = new ResizeObserver(() => {
      if (el.clientHeight !== altura && fimRef.current) el.scrollTop = el.scrollHeight;
      altura = el.clientHeight;
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [convId]);
  const onScroll = () => {
    const el = box.current; if (!el) return;
    const end = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
    fimRef.current = end;
    setAtEnd(end);
    if (end) setFresh(0);
  };
  const toEnd = () => { box.current?.scrollTo({ top: box.current.scrollHeight, behavior: 'smooth' }); setFresh(0); };

  // lida: a conversa aberta, com a janela à vista e você no fim
  const readMark = useRef<string | null>(null);
  useEffect(() => {
    if (!convId || !atEnd) return;
    const lastAgent = [...list].reverse().find((m) => m.role === 'agent');
    if (!lastAgent || readMark.current === `${convId}:${lastAgent.id}`) return;
    const mark = () => {
      if (document.visibilityState !== 'visible') return;
      readMark.current = `${convId}:${lastAgent.id}`;
      void api.post(`/api/conversations/${convId}/read`).catch(() => { readMark.current = null; });
    };
    mark();
    document.addEventListener('visibilitychange', mark);
    return () => document.removeEventListener('visibilitychange', mark);
  }, [convId, atEnd, list]);

  // arquivos: arrastar para qualquer lugar da conversa, colar (Ctrl+V) ou o clipe
  const [files, setFiles] = useState<Pending[]>([]);
  const [drag, setDrag] = useState(false);
  const dragDepth = useRef(0);
  const picker = useRef<HTMLInputElement>(null);
  const ensureConv = async (): Promise<string> => {
    if (convId) return convId;
    const c = await api.post<Conversation>('/api/conversations', { agentId: agent.id });
    setConvId(c.id); picked.current = true; convs.reload();
    return c.id;
  };
  const addFiles = async (list: FileList | File[]) => {
    const arr = [...list].filter((f) => f.size > 0);
    if (!arr.length) return;
    setErr(null);
    let cid: string;
    try { cid = await ensureConv(); } catch (e) { setErr(e); return; }
    for (const file of arr) {
      const p: Pending = { key: requestId(), file, progress: 0, art: null, error: null, abort: new AbortController() };
      setFiles((cur) => [...cur, p]);
      const upd = (patch: Partial<Pending>) => setFiles((cur) => cur.map((x) => (x.key === p.key ? { ...x, ...patch } : x)));
      uploadFile<Attachment>(file, { conversationId: cid }, (v) => upd({ progress: v }), p.abort.signal)
        .then((art) => upd({ art, progress: 1 }))
        .catch((e) => { if (!(e instanceof ApiError && e.code === 'aborted')) upd({ error: errMsg(e) }); });
    }
    input.current?.focus({ preventScroll: true });
  };
  const removeFile = (key: string) => setFiles((cur) => { cur.find((x) => x.key === key)?.abort.abort(); return cur.filter((x) => x.key !== key); });
  const uploading = files.some((f) => !f.art && !f.error);
  const [sendWhenReady, setSendWhenReady] = useState(false);

  const pending = useRef<{ id: string; text: string } | null>(null);
  /** Enter envia; com o colega trabalhando, a mensagem entra na fila e vai quando ele terminar (editável até ir). */
  const fraseComando = useFraseDoComando();
  // rc.50 (item 8): os atalhos da conversa (o campo, parar o agente, revisão da última resposta)
  useAtalho('conversa.campo', () => input.current?.focus());
  useAtalho('conversa.parar', () => { if (working) void stop(); });
  useAtalho('trabalho.revisao', () => { if (lastAgentId) void revisarMensagem(lastAgentId); });
  // rc.50 (item 4): "Revisar" no balão: um colega revisa aquela resposta (com os arquivos dela); o parecer volta aqui
  const revisarMensagem = async (mid: string) => {
    if (!convId) return;
    setErr(null);
    try { setHint(fraseComando(await api.post<ResultadoComando>(`/api/conversations/${convId}/comandos`, { tipo: 'revisao', alvo: { tipo: 'mensagem', ref: mid } }))); }
    catch (e) { setErr(e); }
  };
  async function send() {
    const txt = text.trim();
    const ready = files.filter((f) => f.art).map((f) => f.art!);
    if (!txt && !ready.length && !uploading) return;
    if (semIa) { setAvisoIa(true); ai.reload(); return; }
    // arquivo ainda subindo: a mensagem sai sozinha quando ele terminar (sem botão esperando)
    if (uploading) { setSendWhenReady(true); setHint(t('conversas.campo.aguardandoArquivos')); return; }
    setErr(null); setHint(null); setSendWhenReady(false);
    // colega trabalhando (ou a anterior ainda indo): esta entra na fila
    const queue = busy || optimistic.some((o) => !o.serverId);
    const key = requestId();
    setOptimistic((cur) => [...cur, { key, text: txt, files: ready, serverId: null, queued: queue }]);
    // o campo limpa na hora: dá para escrever a próxima enquanto esta vai; se não for, o texto volta
    setText(''); setFiles([]);
    const restore = () => setTextRaw((cur) => { const v = cur ? cur : txt; DRAFTS.set(keyRef.current, v); return v; });
    try {
      const id = await ensureConv();
      // mesmo identificador ao reenviar após falha de rede: o servidor não duplica
      if (!pending.current || pending.current.text !== txt) pending.current = { id: requestId(), text: txt };
      const body = { text: txt, clientRequestId: pending.current.id, ...(ready.length ? { attachments: ready.map((f) => f.id) } : {}), ...(replying ? { replyTo: replying.id } : {}) };
      setReplying(null);
      const post = (q: boolean) => api.post<{ messageId: string }>(`/api/conversations/${id}/messages`, { ...body, ...(q ? { queue: true } : {}) });
      // a tela ainda não sabia que ele começou a responder: a mensagem vai para a fila em vez de voltar
      const r = await post(queue).catch((e) => { if (e instanceof ApiError && e.code === 'busy' && !queue) return post(true); throw e; });
      pending.current = null;
      // atalho (/meta, /goal…): virou um comando; o que aconteceu aparece como dica, não como mensagem
      const comando = (r as { comando?: ResultadoComando }).comando;
      if (comando) setHint(fraseComando(comando));
      if (comando && !r.messageId) setOptimistic((cur) => cur.filter((o) => o.key !== key));
      else setOptimistic((cur) => cur.map((o) => (o.key === key ? { ...o, serverId: r.messageId } : o)));
      msgs.reload(); convs.reload();
    } catch (e) {
      setOptimistic((cur) => cur.filter((o) => o.key !== key));
      restore();
      setErr(e);
    } finally { input.current?.focus({ preventScroll: true }); }
  }
  useEffect(() => { if (sendWhenReady && !uploading) void send(); }, [sendWhenReady, uploading]); // eslint-disable-line react-hooks/exhaustive-deps

  // parar: a resposta de agora (e, se a conversa abriu um card que ainda anda, a opção de parar ele também)
  const [cards, setCards] = useState<Array<{ id: string; number: number; title: string }>>([]);
  const [stopCard, setStopCard] = useState<{ id: string; number: number; title: string } | null>(null);
  // acabou de mandar e a tela ainda não viu a resposta começar: o Esc e o Parar já valem
  const working = busy || shownOptimistic.some((o) => !o.queued);
  async function stop() {
    let runId = busy ? lastRun?.run_id ?? null : null;
    try {
      if (!runId && convId) {
        const fresh = await api.get<Message[]>(`/api/conversations/${convId}/messages`);
        runId = [...fresh].reverse().find((m) => m.run_id && ['queued', 'running', 'waiting_user'].includes(m.run_status ?? ''))?.run_id ?? null;
      }
      if (!runId) return;
      await api.post(`/api/runs/${runId}/cancel`);
      msgs.reload();
      if (convId) setCards(await api.get(`/api/conversations/${convId}/cards`));
    } catch (e) { setErr(e); }
  }
  useEffect(() => setCards([]), [convId]);
  async function retry() {
    if (!convId) return;
    try { await api.post(`/api/conversations/${convId}/retry`); msgs.reload(); } catch (e) { setErr(e); }
  }
  async function undoDocs(id: string) {
    try { await api.post(`/api/documents/undo/${id}`); setHint(t('conversas.acao.desfeito')); } catch (e) { setErr(e); }
  }

  // fila: editar ou tirar o que ainda não foi
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const saveEdit = async () => {
    if (!editing) return;
    try { await api.patch(`/api/messages/${editing.id}`, { text: editing.text }); setEditing(null); msgs.reload(); } catch (e) { setErr(e); }
  };
  const dropQueued = async (id: string) => { try { await api.del(`/api/messages/${id}`); msgs.reload(); } catch (e) { setErr(e); } };

  // voz e conselho (rc.27): os botões só aparecem onde a equipe deste computador sabe fazer
  const rec = useResource<RecursosEstado>(RECURSOS, []);
  const [tocando, setTocando] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const falaAtual = useRef<Fala | null>(null);
  // "Ouvir" (rc.49): a voz da equipe, com a voz de cada agente; sem ela, a voz do sistema
  const podeOuvir = !!rec.data?.voz.falar || temFalaDoSistema();
  const ouvir = async (m: Message) => {
    if (tocando === m.id) { falaAtual.current?.parar(); audioRef.current?.pause(); setTocando(null); return; }
    falaAtual.current?.parar();
    setTocando(m.id);
    // 1º uso do Piper: a voz é baixada agora (uns 60 MB); a pessoa sabe por que demora
    if (rec.data?.voz.preparar?.falar) setHint(t('conversas.recursos.preparandoVoz'));
    try {
      const a = audioRef.current ?? (audioRef.current = new Audio());
      const f = await falarMensagem({ id: m.id, content: m.content, autor: agent.name }, { podeEquipe: !!rec.data?.voz.falar, idioma: idiomaDaFala(idiomaAtual()), audio: a });
      setHint(null);
      if (rec.data?.voz.preparar?.falar) rec.reload();
      if (!f) { setTocando(null); return; }
      falaAtual.current = f;
      void f.fim.then(() => { if (falaAtual.current === f) { falaAtual.current = null; setTocando((x) => (x === m.id ? null : x)); } });
    } catch (e) { setTocando(null); setHint(null); setErr(e); }
  };
  useEffect(() => () => { falaAtual.current?.parar(); }, []);
  // falou, ouve (rc.49): a resposta a um áudio que a pessoa mandou é lida em voz alta sozinha, assim que chega
  const vistas = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!msgs.data) return;
    if (vistas.current === null) { vistas.current = new Set(list.map((m) => m.id)); return; }
    const k = vistas.current;
    for (const m of list) {
      if (k.has(m.id) || m.role !== 'agent') continue;
      if (m.run_status !== 'succeeded' && m.run_status !== 'failed' && m.run_status !== 'cancelled') continue;
      k.add(m.id);
      const pedido = list.find((x) => x.role === 'user' && x.run_id && x.run_id === m.run_id);
      if (!vozAberta && podeOuvir && pedido?.attachments?.some((f) => ehAudio(f)) && textoFalado(m.content)) void ouvir(m);
    }
  }, [list]); // eslint-disable-line react-hooks/exhaustive-deps
  // a transcrição é do servidor (gravada ligada ao áudio, e vai ao agente); aqui só o "tentar de novo"
  // o pedido responde quando a transcrição termina (pode levar minutos); a mensagem já mostra "transcrevendo…" pelo aviso ao vivo
  const tentarTranscrever = (f: Attachment) => {
    void api.post(`${RECURSOS}/voz/transcrever`, { arquivo: f.id }).catch((e: unknown) => setErr(e)).finally(() => msgs.reload());
    window.setTimeout(() => msgs.reload(), 400);
  };
  // gravar um áudio (rc.33): sobe pelo anexo de sempre; "enviar" manda a mensagem assim que o arquivo terminar de subir
  const [gravando, setGravando] = useState(false);
  const gravado = async (f: File, motivo: 'enviar' | 'limite') => {
    await addFiles([f]);
    if (motivo === 'enviar') setSendWhenReady(true);
    else setHint(t('conversas.gravador.limite'));
  };
  // conversa por voz (rc.41): o canal de voz ao lado da barra (components/ConversaPorVoz.tsx); manda e recebe pela conversa de sempre
  const [vozAberta, setVozAberta] = useState(false);
  const [conselho, setConselho] = useState(false);
  const pedirConselho = async () => {
    setConselho(false);
    try { await api.post(`/api/conversations/${convId}/conselho`, { clientRequestId: requestId() }); msgs.reload(); } catch (e) { setErr(e); }
  };

  const [copied, setCopied] = useState<string | null>(null);
  const copy = async (m: Message) => {
    try { await navigator.clipboard.writeText(plainText(visuaisComoTexto(stripControl(m.content)))); setCopied(m.id); window.setTimeout(() => setCopied(null), 1600); } catch { setErr(t('conversas.acao.naoCopiou')); }
  };
  const title = convs.data?.find((c) => c.id === convId)?.title ?? t('conversas.conversa.com', { nome: agent.name });
  const saveDoc = (m: Message) => download(`${title.replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 60).trim() || t('conversas.arquivo.entrega')}.doc`, 'application/msword', toWordHtml(stripControl(m.content), title));

  // o assunto atual e a última leitura dele (o divisor "Novas mensagens" fica onde você parou)
  const conv = convs.data?.find((c) => c.id === convId) ?? null;
  useEffect(() => { keyRef.current = `${agent.id}:${convId ?? 'nova'}`; }, [agent.id, convId]);
  const [newMark, setNewMark] = useState<{ conv: string | null; at: string | null }>({ conv: null, at: null });
  useEffect(() => { if (conv && newMark.conv !== conv.id) setNewMark({ conv: conv.id, at: conv.read_at ?? null }); }, [conv?.id, conv?.read_at]); // eslint-disable-line react-hooks/exhaustive-deps
  const firstNew = newMark.at ? list.find((m) => m.role === 'agent' && m.created_at > newMark.at!)?.id ?? null : null;

  // responder citando, marcar, bifurcar, revisar uma entrega
  const [replying, setReplying] = useState<Message | null>(null);
  // rc.55: escolher várias mensagens e levar para uma sala, um tópico ou alguém
  const [selecao, setSelecao] = useState<Set<string> | null>(null);
  const [levar, setLevar] = useState(false);
  const byId = useMemo(() => new Map(list.map((m) => [m.id, m])), [list]);
  const quoteOf = (m: Message) => clip1(m.role === 'agent' ? plainText(visuaisComoTexto(stripControl(m.content), { curto: true })) : m.content, 160);
  const toggleMark = async (m: Message) => { try { await api.put(`/api/messages/${m.id}/mark`, { on: !m.marked }); msgs.reload(); marks.reload(); } catch (e) { setErr(e); } };
  const fork = async (m: Message) => {
    try { const r = await api.post<{ id: string; agentId: string }>(`/api/messages/${m.id}/fork`); convs.reload(); if (onOpenConversation) onOpenConversation(r.agentId, r.id); else setConvId(r.id); }
    catch (e) { setErr(e); }
  };
  const [revising, setRevising] = useState<{ taskId: string; number: number; text: string } | null>(null);
  const sendRevise = async () => {
    if (!revising || revising.text.trim().length < 3) return;
    try { await api.post(`/api/tasks/${revising.taskId}/revise`, { text: revising.text.trim() }); setRevising(null); msgs.reload(); props.reload(); setHint(t('conversas.card.voltou', { numero: revising.number })); }
    catch (e) { setErr(e); }
  };
  const copyMine = async (m: Message) => { try { await navigator.clipboard.writeText(m.content); setCopied(m.id); window.setTimeout(() => setCopied(null), 1600); } catch { setErr(t('conversas.acao.naoCopiou')); } };

  // ir até uma mensagem (busca, marcadas, citação): rola e destaca
  const [flash, setFlash] = useState<string | null>(null);
  const goTo = (id: string) => {
    const el = box.current?.querySelector<HTMLElement>(`[data-mid="${id}"]`);
    if (!el) return;
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    setFlash(id); window.setTimeout(() => setFlash((x) => (x === id ? null : x)), 1800);
  };
  const focused = useRef<string | null>(null);
  useEffect(() => { if (focusMessage && list.some((m) => m.id === focusMessage) && focused.current !== focusMessage) { focused.current = focusMessage; window.setTimeout(() => goTo(focusMessage), 120); } }, [focusMessage, list.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // busca dentro da conversa (Ctrl+F), marcadas e "Arquivos e links"
  const [panel, setPanel] = useState<'busca' | 'marcadas' | 'midia' | null>(null);
  const [q, setQ] = useState('');
  const [hitAt, setHitAt] = useState(0);
  const folded = (x: string) => x.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const hits = useMemo(() => { const alvo = folded(q.trim()); return alvo.length < 2 ? [] : list.filter((m) => m.role !== 'system' && folded(m.content).includes(alvo)).map((m) => m.id); }, [q, list]);
  useEffect(() => { setHitAt(hits.length ? hits.length - 1 : 0); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (panel === 'busca' && hits[hitAt]) goTo(hits[hitAt]); }, [hitAt, hits.join('|')]); // eslint-disable-line react-hooks/exhaustive-deps
  const marks = useResource<Array<{ id: string; role: string; content: string; created_at: string }>>(panel === 'marcadas' && convId ? `/api/conversations/${convId}/marks` : null, ['messages.changed']);
  const media = useResource<{ files: Attachment[]; links: Array<{ url: string; message_id: string; created_at: string }> }>(panel === 'midia' && convId ? `/api/conversations/${convId}/media` : null, ['messages.changed', 'artifacts.changed']);
  const searchInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const on = (e: globalThis.KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f' && box.current?.isConnected && box.current.closest('.chat')?.contains(document.activeElement ?? null)) { e.preventDefault(); setPanel('busca'); window.setTimeout(() => searchInput.current?.focus(), 30); } };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);

  // blocos visuais (rc.42): os votos das enquetes (mensagens só com o voto, fora da linha do tempo) e votar
  const visuais = useVisuaisDaConversa(list, convId, msgs.reload);
  const abrirVoz = () => { if (semIa) { setAvisoIa(true); ai.reload(); } else setVozAberta(true); };
  const timeline = useMemo(() => [...list.filter((m) => !(m.role === 'user' && votoDe(m.content))).map((m) => ({ at: m.created_at, m, p: null as Proposal | null })), ...(props.data ?? []).map((p) => ({ at: p.created_at, m: null as Message | null, p }))]
    .sort((a, b) => a.at.localeCompare(b.at)), [list, props.data]);
  const lastMsg = list[list.length - 1];

  const keyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
    if (e.shiftKey) return;
    e.preventDefault(); void send();
  };

  return (
    <section className={`chat ${compact ? 'chat--compact' : ''} ${embedded ? 'chat--embedded' : ''} ${drag ? 'chat--drag' : ''}`} aria-label={t('conversas.conversa.com', { nome: agent.name })}
      onDragEnter={(e) => { if (!dragHasFiles(e)) return; e.preventDefault(); dragDepth.current++; setDrag(true); }}
      onDragOver={(e) => { if (dragHasFiles(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } }}
      onDragLeave={() => { dragDepth.current = Math.max(0, dragDepth.current - 1); if (!dragDepth.current) setDrag(false); }}
      onDrop={(e) => { if (!dragHasFiles(e)) return; e.preventDefault(); dragDepth.current = 0; setDrag(false); void addFiles(e.dataTransfer.files); }}>
      {!embedded && <header className="chat__head">
        <AgentAvatar agent={agent} size={34} />
        <div className="chat__who">
          <strong>{agent.name}</strong>
          <span>{busy ? <span className="chat__status">{t('conversas.conversa.trabalhando')}</span> : `${daSemente(agent.role)} · ${daSemente(agent.sector_name)}`}</span>
        </div>
        {onClose && <button className="icon-btn" onClick={onClose} aria-label={t('conversas.conversa.fechar')}><Icon name="x" /></button>}
      </header>}
      {agent.char_key && !embedded && agent.skills && agent.tools && (
        <details className="chat__profile">
          <summary>{agent.bio ? agent.bio.split(/(?<=[.!?])\s/)[0] : t('conversas.conversa.perfil')} <span className="muted">{t('conversas.conversa.perfilCurto')}</span></summary>
          <AgentProfile agent={{ bio: agent.bio ?? null, skills: agent.skills, tools: agent.tools, model: agent.model ?? null, model_hint: agent.model_hint ?? null }} />
        </details>
      )}
      {!hidePicker && <div className="chat__convs">
        <select value={convId ?? ''} onChange={(e) => setConvId(e.target.value || null)} aria-label={t('conversas.conversa.seletor')}>
          {(!convs.data?.length || !convId) && <option value="">{convs.data?.length ? t('conversas.conversa.nova') : t('conversas.conversa.nenhuma')}</option>}
          {convs.data?.map((c) => <option key={c.id} value={c.id}>{c.title} · {fmtDataHora(c.last_at ?? c.created_at)}</option>)}
        </select>
        <button className="btn btn--ghost" onClick={async () => { setErr(null); try { const c = await api.post<Conversation>('/api/conversations', { agentId: agent.id }); setConvId(c.id); picked.current = true; convs.reload(); } catch (e) { setErr(e); } }}><Icon name="plus" size={14} /> {t('conversas.conversa.novaCurto')}</button>
      </div>}
      {convId && (
        <div className="chat__tools">
          {panel === 'busca' ? (
            <div className="chat__find" role="search">
              <Icon name="search" size={14} />
              <input ref={searchInput} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('conversas.ferramentas.buscar')} aria-label={t('conversas.ferramentas.buscar')}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (hits.length) setHitAt((i) => (e.shiftKey ? (i + 1) % hits.length : (i - 1 + hits.length) % hits.length)); } if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setPanel(null); setQ(''); } }} />
              <span className="muted small">{q.trim().length < 2 ? '' : hits.length ? t('conversas.ferramentas.posicao', { atual: hits.length - hitAt, total: hits.length }) : t('conversas.ferramentas.nada')}</span>
              <button type="button" className="icon-btn" disabled={!hits.length} onClick={() => setHitAt((i) => (i - 1 + hits.length) % hits.length)} aria-label={t('conversas.ferramentas.anterior')} title={t('conversas.ferramentas.anterior')}><Icon name="chevron-up" size={14} /></button>
              <button type="button" className="icon-btn" disabled={!hits.length} onClick={() => setHitAt((i) => (i + 1) % hits.length)} aria-label={t('conversas.ferramentas.proxima')} title={t('conversas.ferramentas.proxima')}><Icon name="chevron" size={14} /></button>
              <button type="button" className="icon-btn" onClick={() => { setPanel(null); setQ(''); }} aria-label={t('conversas.ferramentas.fecharBusca')}><Icon name="x" size={14} /></button>
            </div>
          ) : <span className="grow" />}
          {panel !== 'busca' && <button type="button" className="icon-btn" onClick={() => { setPanel('busca'); window.setTimeout(() => searchInput.current?.focus(), 30); }} title={t('conversas.ferramentas.buscarDica')} aria-label={t('conversas.ferramentas.buscar')}><Icon name="search" size={15} /></button>}
          <button type="button" className={`icon-btn ${panel === 'marcadas' ? 'is-on' : ''}`} onClick={() => setPanel(panel === 'marcadas' ? null : 'marcadas')} title={t('conversas.ferramentas.marcadas')} aria-label={t('conversas.ferramentas.marcadas')}><Icon name="pin" size={15} /></button>
          {convId && <button type="button" className={`icon-btn ${selecao ? 'is-on' : ''}`} onClick={() => setSelecao((x) => (x ? null : new Set()))} title={t('conversas.compartilhar.selecionar')} aria-label={t('conversas.compartilhar.selecionar')} aria-pressed={!!selecao}><Icon name="check" size={15} /></button>}
          <button type="button" className={`icon-btn ${panel === 'midia' ? 'is-on' : ''}`} onClick={() => setPanel(panel === 'midia' ? null : 'midia')} title={t('conversas.ferramentas.midiaDica')} aria-label={t('conversas.ferramentas.midiaDica')}><Icon name="clip" size={15} /></button>
        </div>
      )}
      {panel === 'marcadas' && (
        <div className="chat__panel" aria-label={t('conversas.ferramentas.marcadas')}>
          {!marks.data?.length ? <p className="muted small">{t('conversas.ferramentas.nenhumaMarcada')}</p>
            : marks.data.map((m) => <button key={m.id} type="button" className="chat__panel-item" onClick={() => goTo(m.id)}><b>{m.role === 'user' ? t('conversas.conversa.voce') : agent.name}</b><span>{m.content}</span><time className="muted small">{fmtDataHora(m.created_at)}</time></button>)}
        </div>
      )}
      {panel === 'midia' && (
        <div className="chat__panel" aria-label={t('conversas.ferramentas.midia')}>
          {!media.data?.files.length && !media.data?.links.length && <p className="muted small">{t('conversas.ferramentas.semMidia')}</p>}
          {!!media.data?.files.length && <div className="msg__files">{media.data.files.map((x) => <FileChip key={x.id} f={x} />)}</div>}
          {media.data?.links.map((l) => <a key={`${l.message_id}-${l.url}`} className="chat__panel-item" href={l.url} target="_blank" rel="noreferrer noopener"><Icon name="compass" size={13} /><span>{l.url}</span></a>)}
        </div>
      )}
      <ContextoVisuais.Provider value={visuais}>
      <div className="chat__msgs" role="log" aria-live="polite" ref={box} onScroll={onScroll}>
        {!list.length && !shownOptimistic.length && (
          <div className="chat__empty">
            <CenaVazio figs={['hipatia', 'aristoteles']}><p>{t('conversas.conversa.vazia', { nome: agent.name })}</p></CenaVazio>
            <div className="chat__suggest">
              {suggestionsFor(agent).map((k) => { const s = t(k); return <button key={k} type="button" className="chip" onClick={() => { setText(s); input.current?.focus(); }}>{s.trim()}</button>; })}
            </div>
          </div>
        )}
        {/* mensagens e cartões (perguntas, propostas, permissões) na ordem em que aconteceram */}
        {timeline.map(({ m, p }, i) => {
          if (m) {
            const prev = timeline[i - 1]?.m;
            const cont = !!prev && prev.role === m.role && m.role !== 'system' && Date.parse(m.created_at) - Date.parse(prev.created_at) < 3 * 60_000;
            const anim = isNew(m.id) ? 'msg--in' : '';
            if (m.role === 'system') {
              // rc.51 (ponto 1): o aviso com código vira a linha de evento, no idioma da tela; o de antes segue como texto
              const aviso = lerAviso((m as Message & ExtrasDaMensagem).aviso);
              if (aviso) {
                return (
                  <div key={m.id} data-mid={m.id} className={`msg msg--aviso ${anim}`}>
                    <AvisoNaConversa aviso={aviso} em={m.created_at} onTentar={aviso.c === 'falhou' && m.id === lastMsg?.id && !busy ? () => void retry() : null}
                      extra={m.comando && convId ? <MarcaDoComando marca={m.comando} conversationId={convId} /> : null} />
                  </div>
                );
              }
              const k = systemKind(m.content);
              return (
                <div key={m.id} className={`msg msg--system msg--${k.kind} ${anim}`}>
                  {m.comando && convId && <MarcaDoComando marca={m.comando} conversationId={convId} />}
                  <div className="msg__body">{k.kind === 'note' ? <SystemNote text={k.text} /> : k.text}</div>
                  {k.kind === 'fail' && m.id === lastMsg?.id && !busy && <span className={FILEIRA}><button type="button" className={ACAO.principal} onClick={() => void retry()}><Icon name="repeat" size={14} /> {t('conversas.acao.tentarDeNovo')}</button></span>}
                  {k.kind === 'docs' && k.undo && <button type="button" className={ACAO.leve} onClick={() => void undoDocs(k.undo!)}><Icon name="undo" size={12} /> {t('conversas.acao.desfazer')}</button>}
                </div>
              );
            }
            if (m.queued && editing?.id === m.id) {
              return (
                <form key={m.id} className="msg msg--user msg--queued msg--editing" onSubmit={(e) => { e.preventDefault(); void saveEdit(); }}>
                  <textarea autoFocus value={editing.text} rows={2} onChange={(e) => setEditing({ id: m.id, text: e.target.value })} aria-label={t('conversas.acao.editarFila')}
                    onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void saveEdit(); } if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setEditing(null); } }} />
                  <div className="row"><button className="btn btn--sm btn--primary">{t('conversas.acao.salvar')}</button><button type="button" className="btn btn--sm btn--ghost" onClick={() => setEditing(null)}>{t('conversas.acao.cancelar')}</button></div>
                </form>
              );
            }
            const body = m.role === 'agent' ? stripControl(m.content) : m.content;
            const quoted = m.reply_to ? byId.get(m.reply_to) : null;
            return (
              <Fragment key={m.id}>
              {m.id === firstNew && <div className="chat__new" role="separator"><span>{t('conversas.conversa.novasMensagens')}</span></div>}
              <div data-mid={m.id} onClick={selecao && !m.queued ? () => setSelecao((x) => { const n = new Set(x); if (n.has(m.id)) n.delete(m.id); else n.add(m.id); return n; }) : undefined}
                aria-selected={selecao ? selecao.has(m.id) : undefined} className={`msg msg--${m.role} ${selecao ? 'msg--escolhendo' : ''} ${selecao?.has(m.id) ? 'msg--escolhida' : ''} ${m.queued ? 'msg--queued' : ''} ${cont ? 'msg--cont' : ''} ${anim} ${flash === m.id ? 'msg--flash' : ''} ${panel === 'busca' && hits.includes(m.id) ? (hits[hitAt] === m.id ? 'msg--hit msg--hit-on' : 'msg--hit') : ''} ${m.marked ? 'msg--marked' : ''} ${m.id === lastAgentId ? 'msg--ultima' : ''}`}>
                {quoted && <button type="button" className="msg__quote" onClick={() => goTo(quoted.id)}><b>{quoted.role === 'user' ? t('conversas.conversa.voce') : agent.name}</b>{quoteOf(quoted)}</button>}
                {m.role === 'agent' && m.mode === 'simulated' && <span className="badge badge--warn">{t('conversas.conversa.semIa')}</span>}
                {m.role === 'agent' && m.run_id && <LinhaAndamento runId={m.run_id} nome={agent.name} resumo={resumoValido((m as Message & ExtrasDaMensagem).andamento)} />}
                {m.comando && convId && <MarcaDoComando marca={m.comando} conversationId={convId} />}
                {body && <div className="msg__body">{m.role === 'agent' ? <Markdown text={body} /> : body}</div>}
                {m.cartao && <CartaoCompartilhado c={m.cartao} messageId={m.id} onMudou={msgs.reload} />}
                {!!m.attachments?.length && <div className="msg__files">{m.attachments.map((f) => (
                  <Fragment key={f.id}>
                    {ehAudio(f) ? <AudioDaMensagem f={f} onTentar={tentarTranscrever} podeTranscrever={!!rec.data?.voz.transcrever} /> : <FileChip f={f} />}
                  </Fragment>
                ))}</div>}
                <div className="msg__foot">
                  <time>{m.queued ? t('conversas.conversa.naFilaVai', { nome: agent.name }) : fmtHora(m.created_at)}</time>
                  {m.queued ? (
                    <span className="msg__acts">
                      <button type="button" className="linkish" onClick={() => setEditing({ id: m.id, text: m.content })}><Icon name="edit" size={12} /> {t('conversas.acao.editar')}</button>
                      <button type="button" className="linkish" onClick={() => void dropQueued(m.id)}><Icon name="x" size={12} /> {t('conversas.acao.tirar')}</button>
                    </span>
                  ) : !selecao && (body || m.attachments?.length || m.cartao) ? (
                    <span className="msg__acts">
                      <button type="button" className="linkish" onClick={() => void (m.role === 'agent' ? copy(m) : copyMine(m))} title={t('conversas.acao.copiarDica')}><Icon name={copied === m.id ? 'check' : 'copy'} size={12} /> {copied === m.id ? t('conversas.acao.copiado') : t('conversas.acao.copiar')}</button>
                      <button type="button" className="linkish" onClick={() => { setReplying(m); input.current?.focus(); }} title={t('conversas.acao.responderDica')}><Icon name="undo" size={12} /> {t('conversas.acao.responder')}</button>
                      <button type="button" className={`linkish ${m.marked ? 'is-on' : ''}`} onClick={() => void toggleMark(m)} title={m.marked ? t('conversas.acao.tirarMarca') : t('conversas.acao.marcarDica')}><Icon name="pin" size={12} /> {m.marked ? t('conversas.acao.marcada') : t('conversas.acao.marcar')}</button>
                      {convId && <BotaoCompartilhar alvo={{ tipo: 'mensagens', ref: convId, ids: [m.id] }} className="linkish" pequeno />}
                      <button type="button" className="linkish" onClick={() => void fork(m)} title={t('conversas.acao.novoAssuntoDica')}><Icon name="plus" size={12} /> {t('conversas.acao.novoAssunto')}</button>
                      {m.role === 'agent' && body.length > 1200 && <button type="button" className="linkish" onClick={() => saveDoc(m)} title={t('conversas.acao.documentoDica')}><Icon name="download" size={12} /> {t('conversas.acao.documento')}</button>}
                      {m.role === 'agent' && body && podeOuvir && <button type="button" className={`linkish ${tocando === m.id ? 'is-on' : ''}`} onClick={() => void ouvir(m)} title={t('conversas.recursos.ouvirDica')}><Icon name={tocando === m.id ? 'stop' : 'play'} size={12} /> {tocando === m.id ? t('conversas.recursos.parar') : t('conversas.recursos.ouvir')}</button>}
                      {m.role === 'agent' && body && !m.comando && convId && <button type="button" className="linkish" onClick={() => void revisarMensagem(m.id)} title={t('conversas.comando.revisarDica')}><Icon name="shield" size={12} /> {t('conversas.comando.revisar')}</button>}
                      {m.role === 'agent' && body && rec.data && m.id === lastAgentId && !busy && <button type="button" className="linkish" onClick={() => setConselho(true)} title={t('conversas.recursos.conselhoDica')}><Icon name="users" size={12} /> {t('conversas.recursos.conselho')}</button>}
                    </span>
                  ) : null}
                </div>
                {!!m.cards?.length && (
                  <div className="msg__cards">
                    {m.cards.map((c) => (
                      <div key={c.id} className="msg__card">
                        <button type="button" className={ACAO.leve} onClick={() => openCard(c.id)}>#{c.number}</button>
                        <Estado e={CARD_STATE(c)} />{c.review_round > 1 && <small className="muted">v{c.review_round}</small>}
                        {revising?.taskId === c.id ? (
                          <form className="msg__revise" onSubmit={(e) => { e.preventDefault(); void sendRevise(); }}>
                            <input autoFocus value={revising.text} onChange={(e) => setRevising({ ...revising, text: e.target.value })} placeholder={t('conversas.card.revisarCampo')} aria-label={t('conversas.card.revisarAria')}
                              onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setRevising(null); } }} />
                            <button className={ACAO.principal}>{t('conversas.card.revisar')}</button>
                          </form>
                        ) : Number(c.completed) ? <button type="button" className={ACAO.secundario} onClick={() => setRevising({ taskId: c.id, number: c.number, text: '' })}><Icon name="repeat" size={12} /> {t('conversas.card.revisar')}</button> : null}
                      </div>
                    ))}
                  </div>
                )}
              </div>
              </Fragment>
            );
          }
          if (!p) return null;
          return p.kind === 'info_request' ? <RequestCard key={p.id} p={p} onDone={() => { props.reload(); msgs.reload(); }} />
            : p.kind === 'question' ? <QuestionCard key={p.id} p={p} onDone={() => { props.reload(); msgs.reload(); }} />
            : p.kind === 'segredo' ? <SecretCard key={p.id} p={p} onDone={() => { props.reload(); msgs.reload(); }} />
            : p.kind === 'handoff' ? <HandoffCard key={p.id} p={p} />
            : p.kind === 'permission' && p.status === 'proposed' ? <PermissionCard key={p.id} p={p} onDone={() => { props.reload(); msgs.reload(); }} onReject={() => decide(p.id, 'reject')} />
            : (
              <CartaoModelo key={p.id} id={p.id} fluxo={p.fluxo} kind={p.kind} summary={p.summary} modelo={p.modelo} status={p.status}
                meta={p.result && p.status !== 'proposed' ? <span>{p.result}</span> : null}
                detalhes={p.kind === 'aprovacao' ? <TextoDaAprovacao resumo={p.summary} risco={p.risco} detalhe={p.detalhe} /> : <TextoLongo texto={p.summary} />}
                resultado={p.status === 'proposed' ? null : RESULTADO(p)}
                acoes={p.status === 'proposed' && p.kind === 'regra' ? <BotoesRegra sugerido={alcanceSugerido(p.payload)} ocupado={deciding[p.id] === 'reject' ? 'recusar' : deciding[p.id] ? 'aplicar' : false} onEscolher={(alcance) => void decide(p.id, 'apply', { alcance })} onRecusar={() => void decide(p.id, 'reject')} />
                : p.status === 'proposed' && p.kind === 'depois_de_ler' ? <BotoesPrazo ocupado={deciding[p.id] === 'reject' ? 'recusar' : deciding[p.id] ? 'aplicar' : false} onEscolher={(prazo) => void decide(p.id, 'apply', { prazo })} onRecusar={() => void decide(p.id, 'reject')} />
                : p.status === 'proposed' ? (
                  // o cartão diz que está indo no próprio botão (aria-busy) e não aceita o segundo clique; apagar de vez é vermelho
                  <span className={FILEIRA}>
                    <button className={p.kind === 'purge' ? ACAO.perigoso : ACAO.principal} aria-busy={deciding[p.id] === 'apply'} onClick={() => void decide(p.id, 'apply', p.kind === 'aprovacao' && p.liberavel ? extraDeLiberar(liberarDe[p.id]) : {})}>{deciding[p.id] === 'apply' ? (p.kind === 'conexao' ? t('conversas.proposta.enviando') : p.kind === 'depois_de_ler' || p.kind === 'aprovacao' ? t('conversas.proposta.aprovando') : p.kind === 'purge' ? t('conversas.proposta.apagando') : t('conversas.proposta.aplicando'))
                      : p.kind === 'conexao' ? t('conversas.proposta.confirmar') : p.kind === 'depois_de_ler' || p.kind === 'aprovacao' ? t('conversas.proposta.aprovar') : p.kind === 'routine' ? t('conversas.proposta.ativarRotina') : p.kind === 'batch' ? t('conversas.proposta.abrirTodos') : p.kind === 'purge' ? t('conversas.proposta.apagarDeVez') : t('conversas.proposta.aplicar')}</button>
                    {p.kind === 'aprovacao' && p.liberavel && <EscolhaLiberar valor={liberarDe[p.id] ?? 'uma'} onChange={(v) => setLiberarDe((x) => ({ ...x, [p.id]: v }))} />}
                    <button className={ACAO.secundario} aria-busy={deciding[p.id] === 'reject'} onClick={() => void decide(p.id, 'reject')}>{deciding[p.id] === 'reject' ? t('conversas.proposta.recusando') : t('conversas.proposta.recusar')}</button>
                  </span>
                ) : null} />
            );
        })}
        {shownOptimistic.map((o) => (
          <div key={o.key} className="msg msg--user msg--in msg--sending">
            {o.text && <div className="msg__body">{o.text}</div>}
            {!!o.files.length && <div className="msg__files">{o.files.map((f) => <FileChip key={f.id} f={f} />)}</div>}
            <div className="msg__foot"><time>{o.queued ? t('conversas.conversa.naFila') : t('conversas.conversa.enviando')}</time></div>
          </div>
        ))}
        {batch.length >= 2 && (
          <div className="proposal-batch" role="group" aria-label={t('conversas.proposta.todasAria')}>
            <span>{t('conversas.proposta.esperando', { n: batch.length })}</span>
            <span className={FILEIRA}>
              <button className={ACAO.principal} aria-busy={batchBusy && batchDecisao === 'apply'} onClick={() => void decideAll('apply')}>{batchBusy && batchDecisao === 'apply' ? t('conversas.proposta.aplicando') : t('conversas.proposta.aplicarTodas')}</button>
              <button className={ACAO.secundario} aria-busy={batchBusy && batchDecisao === 'reject'} onClick={() => void decideAll('reject')}>{batchBusy && batchDecisao === 'reject' ? t('conversas.proposta.recusando') : t('conversas.proposta.recusarTodas')}</button>
            </span>
          </div>
        )}
        {convId && <NavegadorAoVivo conversa={convId} agente={agent.name} />}
        {busy && (live?.text
          ? (
            <div className="msg msg--agent msg--live">
              <div className="msg__body"><Markdown text={stripControl(live.text)} aoVivo /><span className="caret" aria-hidden="true" /></div>
              {liveRun && (live.passo || live.passos.length > 0) && <LinhaAndamento runId={liveRun} nome={agent.name} resumo={live.passos} agora={{ passo: live.passo, detalhe: live.detalhe }} />}
            </div>
          )
          : liveRun && lastRun?.run_status === 'running' && (live?.passo || live?.passos.length)
            ? <div className="msg msg--agent msg--typing msg--andamento" aria-live="polite"><LinhaAndamento runId={liveRun} nome={agent.name} resumo={live.passos} agora={{ passo: live.passo, detalhe: live.detalhe }} /></div>
            : <Typing who={agent.name} status={lastRun?.run_status ?? null} />)}
        {!busy && cards.length > 0 && (
          <div className="msg msg--system msg--stop">
            <div className="msg__body">{cards.length === 1 ? t('conversas.card.umContinua', { numero: cards[0].number }) : t('conversas.card.variosContinuam', { n: cards.length })}</div>
            {cards.map((c) => <button key={c.id} type="button" className={ACAO.secundario} onClick={() => setStopCard(c)}><Icon name="stop" size={12} /> {t('conversas.card.parar', { numero: c.number })}</button>)}
          </div>
        )}
      </div>
      </ContextoVisuais.Provider>
      {/* rc.27: a resposta está sendo feita: um recado que não interrompe (parar continua no botão de sempre) */}
      {busy && lastRun?.run_id && lastRun.run_status === 'running' && <OrientarCampo compacto rota={`/api/runs/${lastRun.run_id}/steer`} nome={agent.name} />}
      {fresh > 0 && <button type="button" className="chat__fresh" onClick={toEnd}>↓ {t('conversas.conversa.mensagensNovas', { n: fresh })}</button>}
      <ErroDaConversa erro={err} />
      {hint && <p className="chat__hint" role="status">{hint}</p>}
      {avisoIa && (
        <ConfirmPopup title={t('conversas.semIa.titulo')} confirmLabel={t('conversas.semIa.conectar')}
          onConfirm={() => { setAvisoIa(false); location.hash = '#conexoes'; }} onCancel={() => setAvisoIa(false)}>
          <p>{t('conversas.semIa.corpo')}</p>
        </ConfirmPopup>
      )}
      {conselho && (
        <ConfirmPopup title={t('conversas.recursos.conselhoTitulo')} confirmLabel={t('conversas.recursos.conselhoPedir')} onConfirm={() => void pedirConselho()} onCancel={() => setConselho(false)}>
          <p>{t('conversas.recursos.conselhoTexto')}</p>
        </ConfirmPopup>
      )}
      {stopCard && (
        <ConfirmPopup title={t('conversas.card.pararTitulo', { numero: stopCard.number })} confirmLabel={t('conversas.card.pararConfirmar')}
          onConfirm={async () => { const c = stopCard; setStopCard(null); try { await api.post(`/api/tasks/${c.id}/cancel`, {}); setCards((cur) => cur.filter((x) => x.id !== c.id)); } catch (e) { setErr(e); } }}
          onCancel={() => setStopCard(null)}>
          <p>{tn('conversas.card.pararCorpo', { titulo: stopCard.title, link: <button type="button" className="linkish" onClick={() => openCard(stopCard.id)}>{t('conversas.card.verCard')}</button> })}</p>
        </ConfirmPopup>
      )}
      {drag && <div className="chat__drop" aria-hidden="true"><Icon name="clip" size={28} /><b>{t('conversas.campo.solte', { nome: agent.name })}</b><small>{t('conversas.campo.qualquerTipo')}</small></div>}
      <ComandosBar compacto listaUrl={convId ? `/api/comandos?conversationId=${convId}` : null} postUrl={convId ? `/api/conversations/${convId}/comandos` : null}
        garantir={async () => `/api/conversations/${await ensureConv()}/comandos`} onFeito={(f) => setHint(f)} />
      {/^\/[\p{L}]*$/u.test(text) && <DicaDeAtalhos onEscolher={(inicio) => { setText(inicio); input.current?.focus(); }} />}
      {selecao && convId && (
        <div className="sala__selecao" role="toolbar" aria-label={t('conversas.compartilhar.selecionar')}>
          <span>{t('conversas.compartilhar.selecionadas', { n: selecao.size })}</span>
          <button type="button" className="btn btn--sm btn--ghost" onClick={() => setSelecao(null)}>{t('conversas.sala.criar.cancelar')}</button>
          <button type="button" className="btn btn--sm btn--primary" disabled={!selecao.size} onClick={() => setLevar(true)}><Icon name="share" size={13} /> {t('conversas.compartilhar.botao')}</button>
        </div>
      )}
      {levar && selecao && convId && <CompartilharDialogo alvo={{ tipo: 'mensagens', ref: convId, ids: (msgs.data ?? []).filter((m) => selecao.has(m.id)).map((m) => m.id) }} modo="lugar" onClose={() => setLevar(false)} onFeito={() => setSelecao(null)} />}
      <form className="chat__input" onSubmit={(e) => { e.preventDefault(); void send(); }}>
        {replying && <div className="chat__replying"><Icon name="undo" size={13} /><span><b>{replying.role === 'user' ? t('conversas.conversa.voce') : agent.name}</b> {quoteOf(replying)}</span><button type="button" className="icon-btn" onClick={() => setReplying(null)} aria-label={t('conversas.campo.naoCitar')}><Icon name="x" size={13} /></button></div>}
        {files.length > 0 && <div className="chat__files">{files.map((f) => <FileChip key={f.key} f={f.art ?? { filename: f.file.name, mime: f.file.type || 'application/octet-stream', size: f.file.size }} progress={f.progress} error={f.error} onRemove={() => removeFile(f.key)} />)}</div>}
        <div className={`chat__row ${!text.trim() && !files.length ? 'chat__row--vazio' : ''}`}>
          {/* no celular (rc.43): anexar e a voz num "+" ao lado do campo, e o microfone no lugar do enviar enquanto o campo
              está vazio — o campo de texto fica com a largura; no computador, tudo à vista como sempre */}
          {!gravando && !vozAberta && <MaisDoCampo itens={[
            { rotulo: t('conversas.campo.anexar'), icone: 'clip', fazer: () => picker.current?.click() },
            { rotulo: t('conversas.voz.abrir'), icone: 'voz', fazer: abrirVoz },
          ]} />}
          <button type="button" className="icon-btn chat__clip chat__extra" onClick={() => picker.current?.click()} aria-label={t('conversas.campo.anexar')} title={t('conversas.campo.anexarDica')}><Icon name="clip" /></button>
          <input ref={picker} type="file" multiple hidden onChange={(e) => { if (e.target.files) void addFiles(e.target.files); e.target.value = ''; }} />
          {/* com a voz ligada o microfone é dela: o gravador de áudio some até desligar */}
          {!vozAberta && <GravadorDeVoz onGravado={(f, motivo) => void gravado(f, motivo)} onAtivo={setGravando} />}
          {/* a voz é um canal ao lado da barra: ligada, o próprio botão mostra o estado e a barra segue livre */}
          {vozAberta
            ? <ConversaPorVoz agente={agent} mensagens={list} podeFalar={!!rec.data?.voz.falar} preparaVoz={!!rec.data?.voz.preparar?.falar}
              garantirConversa={ensureConv} recarregar={() => msgs.reload()} onFechar={() => setVozAberta(false)} />
            : !gravando && <button type="button" className="icon-btn chat__mic chat__voz chat__extra" aria-pressed="false" onClick={abrirVoz}
              aria-label={t('conversas.voz.abrir')} title={t('conversas.voz.abrirDica', { nome: agent.name })}><Icon name="voz" /></button>}
          <textarea hidden={gravando} ref={input} data-autofocus data-esc-own={working ? '' : undefined} value={text} onChange={(e) => { setText(e.target.value); if (hint) setHint(null); }} rows={1}
            placeholder={busy ? t('conversas.campo.proxima', { nome: agent.name }) : t('conversas.campo.falarCom', { nome: agent.name })}
            onPaste={(e) => { if (e.clipboardData.files.length) { e.preventDefault(); void addFiles(e.clipboardData.files); } }}
            // Enter envia (com o colega trabalhando, entra na fila) · Shift+Enter quebra a linha · Esc para a resposta
            onKeyDown={keyDown} aria-label={t('conversas.campo.mensagem')} aria-describedby={`chat-keys-${agent.id}`} />
          <span id={`chat-keys-${agent.id}`} hidden>{t('conversas.campo.teclas')}</span>
          {working && <button type="button" className="btn chat__stop" onClick={() => void stop()} aria-label={t('conversas.campo.parar')} title={t('conversas.campo.pararDica')}><Icon name="stop" /></button>}
          {!gravando && (!busy || text.trim() || files.length > 0) && (
            <button className="btn btn--primary chat__send" type="submit" aria-label={busy ? t('conversas.campo.porNaFila') : t('conversas.campo.enviar')} title={busy ? t('conversas.campo.porNaFilaDica') : t('conversas.campo.enviar')}>
              <Icon name={busy ? 'clock' : 'send'} />
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
