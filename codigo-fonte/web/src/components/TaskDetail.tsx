import { CartaoExtras } from './CartaoExtras.tsx';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { ApiError, api } from '../lib/api.ts';
import { useResource } from '../lib/live.ts';
import { openConversation } from '../lib/open.ts';
import { useSurface } from '../lib/surface.ts';
import type { CloseWhy } from '../lib/surface-stack.ts';
import { SOURCE_LABEL, type Column, type Need } from '../lib/types.ts';
import { estadoDoCard, linhaDoHistorico, proximoPasso, tomDe, type AbaDoCard, type ChaveSimples, type LogRow } from '../lib/tarefa-tela.ts';
import { proximaAba } from '../lib/abas.ts';
import { Estado } from './Estado.tsx';
import { ErroCartao } from './ErroCartao.tsx';
import { DICA_NOME_PROVISORIO, motivoDaFalha } from '../lib/textos-tela.ts';
import { gravarNome } from '../lib/titulo-card.ts';
import { fmtDataHora, tn, useT } from '../i18n/index.ts';
import { Loading } from '../brand/Brand.tsx';
import { BotaoCompartilhar, EmDiscussao } from './Compartilhar.tsx';
import { Icon } from './Icon.tsx';
import { NavegadorAoVivo } from './NavegadorAoVivo.tsx';
import { OrientarCampo } from './AjustesEquipe.tsx';
import { DueChip } from './Board.tsx';
import { TextoLongo } from './TextoLongo.tsx';
import { TextoDaAprovacao } from './CartaoAprovacao.tsx';
import { BotoesPrazo, type Prazo } from './CartaoRegra.tsx';
import { ACAO, ACAO_GRANDE, FILEIRA } from '../lib/cartoes-acoes.ts';
import { ActionBar, IconAction, TaskFiles, TechDetails, type TaskFile, type WorkInfo } from './TaskWork.tsx';
import { QuestionCard, SecretCard } from './ChatCards.tsx';
import { EntregaDetalhes, ModeloTopo, type ModeloDaTarefa, type PodeAgir } from './EntregaDetalhes.tsx';
import { ComandosBar } from './Comandos.tsx';
import type { Proposal } from '../lib/types.ts';
import { semNuvem, type NuvemNoCartao } from '../lib/nuvem-cartao.ts';

/** "Rodar na nuvem" (módulo do Ergon World, se estiver nesta instalação): o item do menu e o selo do card */
const nuvemMod = Object.values(import.meta.glob<{ useNuvemNoCartao: (ref: string | null) => NuvemNoCartao }>('../views/world/CardNuvem.tsx', { eager: true }))[0];
const useNuvemNoCartao = nuvemMod?.useNuvemNoCartao ?? semNuvem;

interface Step { position: number; agentId: string; title: string; short?: string; status: 'pendente' | 'em_andamento' | 'feita' | 'falhou'; doneAt: string | null }
/** o que a pessoa vê de cara (server/src/services/resumo-tarefa.ts): a situação e a frase exata do que decide */
interface Resumo { situacao: { tom: string; texto: string }; faixa: { titulo: string; frase: string; itens: string[]; doAgente: string | null } }
interface Detail {
  task: { id: string; number: number; title: string; title_source?: 'pessoa' | 'equipe' | 'provisorio' | null; description: string; completed: number; completed_by: string | null; completed_at: string | null; column_id: string; agent_id: string | null; origin: string; is_fixture: number; revision: number; board_id: string; external_assignee: string | null; parent_task_id: string | null; due_on: string | null; priority?: number; de_fora?: string | null };
  log: LogRow[];
  /** motivo do último envio ao aplicativo que falhou */
  envio?: string | null;
  link: { external_id: string; external_version: string; external_extra: string; sync_state: string; conflict: string | null; last_seen_at: string } | null;
  proposals: Array<{ id: string; related_number: number; related_title: string; reason: string; score: number; status: string }>;
  source: { platform: string; is_fixture: number; received_at: string; status: string; text_excerpt: string | null } | null;
  runs: Array<{ id: string; agent_id: string; status: string; mode: string; created_at: string }>;
  review: { id: string; status: 'open' | 'approved' | 'limit' | 'stopped'; round: number; max_rounds: number; reviewer_name: string; producer_name: string; finished_at: string | null } | null;
  files: { inputs: TaskFile[]; deliverables: TaskFile[] };
  work: WorkInfo | null;
  resumo?: Resumo | null;
  /** a entrega no modelo (o tipo e os itens curtos; o relatório no diálogo "Ver detalhes") */
  modelo?: ModeloDaTarefa | null;
  /** quadro da equipe: onde o card está na fila de "A fazer" (null = não está esperando ali) */
  queue?: { position: number; total: number } | null;
  column: string | null;
  board: { audience: 'team' | 'user'; origin: 'native' | 'mirror'; source: string | null } | null;
  /** o plano do coordenador, em ordem; a pergunta do agente (se o card espera uma informação sua) */
  steps: Step[];
  question: string | null;
  /** card parado pelo sistema (sem pergunta do agente): o que falta */
  missing: string | null;
  /** a conversa de onde o pedido veio: quem entrega lá, o pedido e se já foi entregue */
  origin: { conversationId: string | null; agentId: string; deliverAgentId: string; purpose: string | null; delivered: boolean } | null;
  /** cards que nasceram deste (ajuda pedida, o card enviado à equipe): cancelar este leva junto */
  children: Array<{ number: number; title: string }>;
  /** nome e cor de todo agente citado no card (responsável, etapas, origem, execuções, histórico), desativados incluídos */
  agents?: Record<string, { name: string; color: string }>;
  /** quem faria a revisão crítica deste card: a mesma escolha do servidor que começa a revisão (nunca o próprio autor) */
  reviewer?: { id: string; name: string } | null;
  /** ações numa conta pedidas neste card, esperando o seu clique */
  conexoes?: Array<{ id: string; kind?: string; summary: string; created_at: string; detalhe?: string | null; risco?: string | null }>;
  /** perguntas do agente e pedidos de chave ou senha feitos neste card, esperando você */
  cartoes?: Proposal[];
}

/** o estado da revisão crítica (o que o servidor guarda) → a chave do texto */
const REVIEW_STATUS: Record<string, ChaveSimples> = {
  open: 'tarefa.revisao.open', approved: 'tarefa.revisao.approved', limit: 'tarefa.revisao.limit', stopped: 'tarefa.revisao.stopped',
};
/** de onde o card veio (a etiqueta do topo): Teams e WhatsApp são nomes de marca e ficam como estão */
const ORIGEM: Record<string, ChaveSimples> = { manual: 'tarefa.origem.manual', chat: 'tarefa.origem.chat', mirror: 'tarefa.origem.mirror', demo: 'tarefa.origem.demo' };
const MARCAS_DE_ORIGEM: Record<string, string> = { teams: 'Teams', whatsapp: 'WhatsApp' };
const STEP_ICON: Record<Step['status'], string> = { feita: 'check', em_andamento: 'play', pendente: 'clock', falhou: 'alert' };
/** a leitura marcou no vínculo que a descrição do aplicativo passa do que o card guarda (ver server/src/services/mirror.ts) */
const marcaDeCorte = (extra: string | undefined): boolean => !!extra && (JSON.parse(extra) as { descricao_cortada?: boolean }).descricao_cortada === true;

/** Item do menu "⋯". */
interface MenuItem { icon: string; label: string; onClick: () => void; danger?: boolean; on?: boolean; sep?: boolean; disabled?: boolean; motivo?: string }
/** Menu "⋯" da tarefa: o que não é a decisão de agora (executar de novo, revisar, abrir a conversa, excluir…). */
function MaisAcoes({ items }: { items: MenuItem[] }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); } };
    window.addEventListener('mousedown', close);
    ref.current?.addEventListener('keydown', esc);
    const el = ref.current;
    return () => { window.removeEventListener('mousedown', close); el?.removeEventListener('keydown', esc); };
  }, [open]);
  if (!items.length) return null;
  return (
    <div className="tdet__menu" ref={ref} data-esc-own={open ? '' : undefined}>
      <button type="button" className="icon-btn tdet__more" onClick={() => setOpen((o) => !o)} aria-label={t('tarefa.maisAcoes')} title={t('tarefa.maisAcoes')} aria-expanded={open} aria-haspopup="menu"><Icon name="dots" /></button>
      {open && (
        <div className="tdet__menulist" role="menu">
          {items.map((it, i) => (
            <button key={i} type="button" role={it.on === undefined ? 'menuitem' : 'menuitemcheckbox'} className={`${it.danger ? 'is-danger' : ''} ${it.sep ? 'has-sep' : ''}`} aria-checked={it.on === undefined ? undefined : it.on}
              disabled={it.disabled} title={it.motivo} onClick={() => { setOpen(false); it.onClick(); }}>
              <Icon name={it.icon} size={14} /> <span>{it.label}{it.motivo ? <span className="muted small"> · {it.motivo}</span> : null}</span>{it.on ? <Icon name="check" size={13} /> : null}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Uma linha do histórico: curta de cara; a resposta inteira do agente só com "ver mais". */
function LinhaLog({ e, nomeDe, revisor }: { e: LogRow; nomeDe: (id: string | null) => string | null; revisor: string | null }) {
  const t = useT();
  const [aberta, setAberta] = useState(false);
  const l = linhaDoHistorico(e, nomeDe, revisor);
  const mais = !!(l.detalhe || l.saida || l.erro);
  return (
    <li className="tlog__item">
      <div className="tlog__row">
        <time>{fmtDataHora(e.created_at)}</time>
        <span className="tlog__t">{l.titulo}{l.quem && <span className="muted"> · {l.quem}</span>}</span>
        {mais && <button type="button" className="linkish tlog__more" aria-expanded={aberta} onClick={() => setAberta((v) => !v)}>{aberta ? t('tarefa.historico.verMenos') : t('tarefa.historico.verMais')}</button>}
      </div>
      {!aberta && l.resumo && <div className="muted small tlog__resumo">{l.resumo}</div>}
      {aberta && (
        <div className="tlog__open">
          {l.detalhe && <div className="muted pre">{l.detalhe}</div>}
          {l.saida && <div className="log__out">{l.saida}</div>}
          {l.erro && <div className="error">{l.erro}</div>}
        </div>
      )}
    </li>
  );
}

/** Uma etapa numa linha ("Aspásia — verificar as redes"); o texto inteiro ao passar o mouse ou abrir. */
function LinhaEtapa({ s, nome }: { s: Step; nome: string }) {
  const t = useT();
  const [aberta, setAberta] = useState(false);
  const curta = s.short ?? s.title;
  const longa = curta !== s.title;
  return (
    <li className={`step step--${s.status}`} title={longa ? s.title : undefined}>
      <span className="step__icon" aria-hidden="true"><Icon name={STEP_ICON[s.status]} size={13} /></span>
      <span className="step__txt">
        <b>{nome}</b> — {aberta ? s.title : curta}{s.status === 'em_andamento' ? <span className="muted"> {t('tarefa.etapas.agora')}</span> : null}
        {longa && <> <button type="button" className="linkish small" aria-expanded={aberta} onClick={() => setAberta((v) => !v)}>{aberta ? t('tarefa.etapas.menos') : t('tarefa.etapas.mais')}</button></>}
      </span>
    </li>
  );
}

/** O pedido (a descrição do card), recolhido em 3 linhas: quem quer ler tudo abre. */
function Pedido({ texto }: { texto: string }) {
  const t = useT();
  const [aberto, setAberto] = useState(false);
  const longo = texto.length > 220 || texto.split('\n').length > 3;
  return (
    <section className="block tdet__pedido">
      <h4>{t('tarefa.pedido.titulo')}</h4>
      <p className={`pre drawer__desc ${!aberto && longo ? 'tdet__clamp' : ''}`}>{texto}</p>
      {longo && <button type="button" className="linkish small" aria-expanded={aberto} onClick={() => setAberto((v) => !v)}>{aberto ? t('tarefa.pedido.recolher') : t('tarefa.pedido.inteiro')}</button>}
    </section>
  );
}

/**
 * Detalhe do card (rc.51, padronização, ponto 7): um CABEÇALHO FIXO — título e número, o menu "⋯", o estado com o
 * selo do dicionário, o responsável, o prazo e o próximo passo — e quatro abas (lib/tarefa-tela.ts, ABAS_DO_CARD):
 * Entrega (a faixa de decisão com a frase exata do que se aprova, os botões grandes, os cartões, as etapas, os
 * arquivos e o pedido), Conversa (o recado ao agente, os comentários, a conversa de onde veio), Histórico e Técnico
 * (trabalho contínuo, "Como foi conferido", de onde veio). As abas andam pelas setas, como no "Mostrar detalhes".
 * 'team': quadro da equipe.
 * 'user': suas tarefas locais — edita e envia à equipe. 'mirror': ligada a um aplicativo — o que muda aqui reflete lá.
 */
/** over: aberto por cima de qualquer tela (de uma conversa, de "aguardando você"): fica acima das janelas */
export function TaskDetail({ taskId, columns: askedColumns, mode: asked, source: askedSource, onClose, onBack, onAskCoordinator, over }: {
  taskId: string; columns?: Column[]; mode: 'team' | 'user' | 'mirror' | 'auto'; source?: string | null;
  /** onBack: o card foi aberto de uma lista (Aguardando você): Voltar, o X e o Esc voltam a ela; o clique fora fecha tudo (onClose) */
  onClose: () => void; onBack?: () => void; onAskCoordinator?: (text: string) => void; over?: boolean;
}) {
  const t = useT();
  const d = useResource<Detail>(`/api/tasks/${taskId}`, ['tasks.changed', 'runs.changed', 'proposals.changed']);
  // 'auto': aberto de fora do quadro ("aguardando você", uma conversa) — o modo vem do quadro do card
  const b = d.data?.board;
  const mode: 'team' | 'user' | 'mirror' = asked !== 'auto' ? asked : b?.origin === 'mirror' ? 'mirror' : b?.audience === 'user' ? 'user' : 'team';
  const source = askedSource ?? b?.source ?? null;
  // suas tarefas abertas de fora do quadro: as colunas vêm do quadro delas
  const own = useResource<{ columns: Column[] }>(asked === 'auto' && mode === 'user' && d.data ? `/api/boards/${d.data.task.board_id}` : null, []);
  const columns = askedColumns ?? own.data?.columns;
  // descrição maior do que o card guarda: o resto está no aplicativo, e editar aqui o apagaria lá. Fica só para ler
  const cortada = mode === 'mirror' && !!d.data && (d.data.task.description.length >= 8000 || marcaDeCorte(d.data.link?.external_extra));
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [err, setErr] = useState<{ titulo: string; erro: unknown } | string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [savedNow, setSavedNow] = useState(false);
  const [naming, setNaming] = useState<string | null>(null); // card da equipe: "Dar outro nome" aberto (o texto)
  // "Devolver com instruções": devolver com instrução (card aberto) ou revisar (card concluído reabre numa nova rodada)
  const [ajuste, setAjuste] = useState<{ modo: 'return' | 'revise'; texto: string } | null>(null);
  const [answer, setAnswer] = useState('');
  // o diálogo guarda a entrega que abriu: depois de agir, o card relê (e pode já estar trabalhando de novo), e o diálogo
  // continua mostrando o resultado até a pessoa fechar
  const [detalhes, setDetalhes] = useState<ModeloDaTarefa | null>(null);
  useEffect(() => setDetalhes(null), [taskId]);
  const [busy, setBusy] = useState<string | null>(null); // o clique em andamento (o botão diz o que está indo; nada fica cinza esperando)
  const indoRef = useRef<string | null>(null); // a mesma trava, já valendo antes de a tela redesenhar (dois cliques seguidos)
  const [confirmCancel, setConfirmCancel] = useState(false); // "Cancelar a tarefa" pede confirmação ali mesmo
  useEffect(() => { if (!savedNow) return; const h = window.setTimeout(() => setSavedNow(false), 2500); return () => window.clearTimeout(h); }, [savedNow]);
  const ref = useRef<HTMLElement>(null);
  // edição: o que já está no servidor e a revisão conhecida; gravações em fila (sair do campo e fechar não brigam)
  const saved = useRef({ title: '', desc: '' });
  const rev = useRef(0);
  const queue = useRef<Promise<boolean>>(Promise.resolve(true));
  const idRef = useRef(taskId);
  const nuvem = useNuvemNoCartao(`card:${taskId}`);
  idRef.current = taskId;
  useEffect(() => {
    if (!d.data) return;
    setTitle(d.data.task.title); setDesc(d.data.task.description);
    saved.current = { title: d.data.task.title, desc: d.data.task.description }; rev.current = Math.max(rev.current, d.data.task.revision);
  }, [d.data?.task.id, d.data?.task.revision]); // eslint-disable-line react-hooks/exhaustive-deps
  // rc.51: as abas do card (Entrega, Conversa, Histórico, Técnico); outro card abre na Entrega
  const [aba, setAba] = useState<AbaDoCard>('entrega');
  const baseAbas = useId();
  const botoesAba = useRef<Array<HTMLButtonElement | null>>([]);
  useEffect(() => { setOk(null); setErr(null); setAjuste(null); setAnswer(''); setConfirmCancel(false); setNaming(null); setAba('entrega'); rev.current = 0; }, [taskId]);

  /** Grava título e descrição se mudaram (em fila). false = não gravou: o erro fica à vista e o card, aberto. */
  const saveText = (): Promise<boolean> => {
    const id = taskId; const want = { title, desc };
    const run = async (): Promise<boolean> => {
      const body: Record<string, unknown> = {};
      if (want.title !== saved.current.title && want.title.trim()) body.title = want.title;
      if (want.desc !== saved.current.desc && !cortada) body.description = want.desc;
      if (!Object.keys(body).length || (mode !== 'user' && mode !== 'mirror')) return true;
      setErr(null);
      try {
        const r = await api.patch<{ revision: number }>(`/api/tasks/${id}`, { ...body, expectedRevision: rev.current });
        rev.current = r.revision; saved.current = { title: want.title, desc: want.desc }; d.reload(); if (idRef.current === id) setSavedNow(true); return true;
      } catch (e) {
        // a leitura achou a descrição maior do que cabe aqui depois que o card abriu: fica a de antes, e o título grava sozinho
        if (e instanceof ApiError && e.code === 'descricao_longa') {
          want.desc = saved.current.desc; if (idRef.current === id) setDesc(saved.current.desc);
          const foi = await run(); d.reload(); return foi;
        }
        setErr({ titulo: t('tarefa.erro.naoGravou'), erro: e }); d.reload(); return false;
      }
    };
    queue.current = queue.current.then(run, run);
    return queue.current;
  };
  /** Fechar (X, Esc, clique fora): grava o que estiver pendente antes; se não gravar, o card fica aberto com o erro. */
  // aberto de uma lista: o X e o Esc voltam a ela (a pilha); o clique fora fecha tudo
  const requestClose = async (why?: CloseWhy) => {
    const id = taskId;
    if (!(await saveText())) return;
    if (idRef.current !== id) return; // enquanto gravava, outro card foi aberto: esse fica
    if (onBack && why !== 'outside') onBack(); else onClose();
  };
  useSurface(ref, { onClose: (why) => void requestClose(why), outside: true, passThrough: true });
  /** "← Voltar" no topo, quando o card veio de uma lista */
  const voltar = onBack ? <button type="button" className="btn btn--sm btn--ghost tdet__voltar" onClick={() => void requestClose('button')} aria-label={t('tarefa.voltarLista')} title={t('tarefa.voltarLista')}><Icon name="chevron-left" size={15} /> {t('tarefa.voltar')}</button> : null;
  const fechar = <button className="icon-btn" onClick={() => void requestClose('button')} aria-label={onBack ? t('tarefa.fecharVoltar') : t('tarefa.fechar')} title={onBack ? t('tarefa.fecharVoltar') : t('tarefa.fechar')}><Icon name="x" /></button>;

  if (!d.data) return <aside ref={ref} className={`drawer ${over ? 'drawer--over' : ''}`} role="dialog" aria-label={t('tarefa.carregando')}>{(onBack || d.error) && <header className="drawer__head">{voltar}{fechar}</header>}
    {d.error ? <ErroCartao titulo={t('tarefa.erro.naoAbriu')} erro={d.error} onTentarDeNovo={d.reload} /> : <Loading />}</aside>;
  const data = d.data;
  const tk = data.task;
  // ligada a um aplicativo: o que você muda aqui vai para lá
  const editable = mode === 'user' || mode === 'mirror';
  // os nomes vêm com o card (só os citados nele), não da equipe inteira
  const names = data.agents ?? {};
  const nameOf = (id: string | null) => (id ? names[id]?.name ?? null : null);
  /** o agente do card pelo nome; sem o nome, "O agente" (começo de frase) */
  const oAgente = () => nameOf(tk.agent_id) ?? t('tarefa.nomes.oAgente');
  const patch = async (body: Record<string, unknown>): Promise<boolean> => {
    setErr(null);
    try { const r = await api.patch<{ revision: number }>(`/api/tasks/${tk.id}`, { ...body, expectedRevision: rev.current || tk.revision }); rev.current = r.revision; d.reload(); return true; }
    catch (e) { setErr({ titulo: t('tarefa.erro.naoGravou'), erro: e }); d.reload(); return false; }
  };
  // o nome que você der ao card da equipe fica: a coordenação não troca mais sozinha. Só fecha o campo e diz "Salvo"
  // quando gravou; falhou, o que você digitou continua ali (lib/titulo-card.ts)
  const rename = async () => {
    const id = tk.id;
    setErr(null);
    const g = await gravarNome((corpo) => api.patch<{ revision: number }>(`/api/tasks/${id}`, corpo), naming, tk.title);
    if (idRef.current !== id) return;
    if (!g.fechar) { setErr({ titulo: t('tarefa.erro.nomeNaoGravou'), erro: g.erro }); return; }
    if (g.revision !== undefined) rev.current = g.revision;
    setNaming(null);
    if (g.salvo) { setSavedNow(true); d.reload(); }
  };
  /** Um clique por vez: o segundo clique enquanto o primeiro vai é ignorado (o botão diz "Aprovando…", não fica cinza). */
  const act = async (what: string, fn: () => Promise<string | null>) => {
    if (busy || indoRef.current) return;
    indoRef.current = what; setErr(null); setOk(null); setBusy(what);
    try { const m = await fn(); if (m) setOk(m); d.reload(); } catch (e) { setErr({ titulo: t('tarefa.erro.naoDeu'), erro: e }); d.reload(); } finally { indoRef.current = null; setBusy(null); }
  };
  const conexoes = data.conexoes ?? [];
  // o "Aprovar" grande decide as ações nas contas que a tela mostra (todas de uma vez); a proteção "depois de ler"
  // (abrir um site, rodar um programa) é uma decisão à parte, uma a uma — só vira o botão grande quando é a única
  // (e um comando de risco que o motor parou pedindo aprovação: também um por um)
  const contas = conexoes.filter((c) => c.kind === 'conexao');
  const lote = contas.length ? contas : conexoes.length === 1 ? conexoes : [];
  // cartão de ação numa conta: um, ou todos de uma vez ("Aprovar" decide o que a faixa diz); já decidido noutro lugar: só relê
  // prazo: o cartão de aprovação depois de ler as contas (1 h, 8 h, 72 h, sempre)
  const decidir = (id: string, decision: 'apply' | 'reject', prazo?: Prazo) => act(`${decision}:${id}`, async () => {
    try {
      const r = await api.post<{ status: string; result: string }>(`/api/proposals/${id}`, { decision, ...(prazo ? { prazo } : {}) });
      if (decision === 'apply' && r.status === 'failed') throw new Error(r.result);
      return decision === 'apply' ? r.result : t('tarefa.msg.recusado');
    } catch (e) {
      if (e instanceof ApiError && e.status === 409 && e.code === 'decided') return null;
      throw e;
    }
  });
  const decidirTodos = (decision: 'apply' | 'reject') => {
    if (lote.length === 1) return decidir(lote[0].id, decision);
    return act(decision, async () => {
      try {
        // só o que a tela mostrou: chegou outro pedido depois, o servidor não decide nada e a tela relê (409 'mudou')
        const r = await api.post<{ results: Array<{ status: string; result: string }> }>(`/api/tasks/${tk.id}/cartoes`, { decision, ids: lote.map((c) => c.id) });
        const falhas = r.results.filter((x) => x.status === 'failed');
        if (decision === 'apply' && falhas.length) throw new Error(falhas.map((x) => x.result).join(' · '));
        return decision === 'apply' ? t('tarefa.msg.aprovadoN', { n: r.results.length }) : t('tarefa.msg.recusado');
      } catch (e) {
        if (e instanceof ApiError && e.status === 409 && e.code === 'decided') return null;
        throw e;
      }
    });
  };
  const respond = (action: 'answer' | 'approve' | 'return' | 'retry', text: string | null = null) => act(action, async () => {
    const r = await api.post<{ result: string; runId: string | null }>(`/api/tasks/${tk.id}/respond`, text !== null ? { action, text } : { action });
    setAjuste(null); setAnswer('');
    return action === 'answer' ? t('tarefa.msg.respostaEnviada', { nome: nameOf(tk.agent_id) ?? t('tarefa.nomes.oAgenteMeio') }) : r.result;
  });
  const revisar = (text: string) => act('revise', async () => {
    const r = await api.post<{ result: string }>(`/api/tasks/${tk.id}/revise`, { text });
    setAjuste(null);
    return r.result || t('tarefa.msg.voltouParaEquipe');
  });
  const sendToTeam = () => act('team', async () => {
    const r = await api.post<{ number: number; routed: string | null }>(`/api/tasks/${tk.id}/send-to-team`);
    // o encaminhamento (routed) é a frase que o servidor manda
    return `${t('tarefa.msg.enviadaEquipe', { numero: r.number })} ${r.routed ?? ''}`;
  });
  // revisão crítica: de quem tem a ferramenta de revisão hoje (qualquer nome), nunca do próprio autor — o nome é o de
  // quem o servidor de fato chama ao começar a revisão
  const reviewer = data.reviewer ?? null;
  const askReview = () => act('review', async () => {
    await api.post(`/api/tasks/${tk.id}/review`);
    return t('tarefa.msg.revisaoPedida', { revisor: reviewer?.name ?? t('tarefa.nomes.aRevisao'), autor: nameOf(tk.agent_id) ?? t('tarefa.nomes.quemFez') });
  });
  const active = data.runs.find((r) => ['queued', 'running', 'waiting_user'].includes(r.status));
  // parar: só o trabalho de agora (o card fica aberto para tentar de novo ou devolver); cancelar: o card sai do quadro
  const stop = (runId: string) => act('stop', async () => {
    await api.post(`/api/runs/${runId}/cancel`);
    return t('tarefa.msg.vaiParar', { nome: oAgente() });
  });
  const cancel = () => act('cancel', async () => { await api.post(`/api/tasks/${tk.id}/cancel`); setConfirmCancel(false); onClose(); return null; });
  const work = data.work;
  const startWork = () => act('work', async () => {
    const x = await api.post<{ runId: string | null; mode: string; stopped: { state: string; justification: string } | null }>(`/api/tasks/${tk.id}/work`);
    if (x.stopped) throw new Error(x.stopped.justification);
    return t('tarefa.msg.comecou', { nome: oAgente() });
  });
  // fila da equipe: Prioridade (topo) e subir/descer — o mesmo que arrastar no quadro, sem precisar arrastar
  const pri = !!tk.priority;
  const arrange = (body: { priority?: boolean; move?: 'up' | 'down' }) => act('queue', async () => {
    const r = await api.post<{ priority: boolean; position: number | null }>(`/api/tasks/${tk.id}/queue`, body);
    if (body.priority) return r.position ? t('tarefa.msg.prioridadeTopoPosicao', { posicao: r.position }) : t('tarefa.msg.prioridadeTopo');
    if (body.priority === false) return t('tarefa.msg.semPrioridade');
    return r.position ? t('tarefa.msg.posicaoNaFila', { posicao: r.position }) : null;
  });
  // esperando o clique numa ação de conta: a decisão é o cartão dela, não aprovar o card
  const need: Need | null = !work || tk.completed || active || conexoes.length ? null
    : work.state === 'aguardando_info' ? 'info' : work.state === 'aguardando_aprovacao' ? 'approval' : work.state === 'revisao' ? 'review' : work.state === 'falha' ? 'retry' : null;
  const external = work?.result?.state === 'sem_confirmacao';
  const origin = data.origin;
  const column = data.column ?? columns?.find((c) => c.id === tk.column_id)?.name;
  const children = data.children ?? [];
  const resumo = data.resumo ?? null;
  const modelo = data.modelo ?? null;
  // no diálogo: aprovar quando o card espera a aprovação; devolver quando espera você; revisar num card concluído
  const pode: PodeAgir = mode !== 'team' ? null : tk.completed ? 'revisar' : need === 'approval' || need === 'review' ? 'aprovar' : need ? 'devolver' : null;
  const tom = tomDe(resumo?.situacao.tom ?? (tk.completed ? 'feito' : 'fila')); // i18n-ok: o tom é nome de classe, não texto de tela
  const indo = (what: string, label: string, doing: string) => (busy === what ? doing : label);
  /** o cartão de prazo: qual decisão dele está indo ("Enviando…" no principal, "Recusando…" no Recusar) */
  const ocupadoDe = (id: string) => (busy === `apply:${id}` ? 'aplicar' as const : busy === `reject:${id}` ? 'recusar' as const : false);
  const origemDoCard = MARCAS_DE_ORIGEM[tk.origin] ?? (ORIGEM[tk.origin] ? t(ORIGEM[tk.origin]) : tk.origin);

  // confirmação de cancelar/apagar, logo abaixo dos botões: diz o que para, o que vai junto e quem fica sabendo
  const confirmBox = confirmCancel && (
    <div className="ask-box ask-box--danger" role="group" aria-label={t('tarefa.confirmar')}>
      <p className="ask-box__q">
        <b>{editable ? t('tarefa.confirmar.apagar') : tk.completed ? t('tarefa.confirmar.tirar', { numero: tk.number }) : t('tarefa.confirmar.cancelar', { numero: tk.number })}</b>{' '}
        {active ? `${t('tarefa.confirmar.paraAgora', { nome: oAgente() })} ` : ''}{t('tarefa.confirmar.saiDoQuadro')}
        {children.length > 0 && ` ${t('tarefa.confirmar.vaiJunto', { lista: children.map((c) => `#${c.number} ${c.title}`).join('; ') })}`}
        {origin && !origin.delivered && !tk.completed && ` ${t('tarefa.confirmar.conversaSabe')}`}
      </p>
      <div className={FILEIRA}>
        <button className={ACAO.perigoso} aria-busy={busy === 'cancel'} onClick={() => void cancel()}>
          <Icon name="trash" size={13} /> {indo('cancel', editable ? t('tarefa.apagar') : tk.completed ? t('tarefa.tirarDoQuadro') : t('tarefa.cancelarTarefa'), t('tarefa.cancelando'))}
        </button>
        <button className={ACAO.secundario} onClick={() => setConfirmCancel(false)}>{t('tarefa.voltar')}</button>
      </div>
    </div>
  );
  // "Devolver com instruções": o que precisa mudar vai para o agente (e, num card concluído, ele reabre numa nova rodada)
  const ajusteBox = ajuste && (
    <form className="ask-box tdet__ajuste" onSubmit={(e) => {
      e.preventDefault();
      const txt = ajuste.texto.trim();
      if (txt.length < 3) { setErr(t('tarefa.ajuste.minimo')); return; }
      void (ajuste.modo === 'revise' ? revisar(txt) : respond('return', txt));
    }}>
      <label className="field">{ajuste.modo === 'revise' ? t('tarefa.ajuste.revisar') : t('tarefa.ajuste.devolver')}
        <textarea data-autofocus rows={3} value={ajuste.texto} onChange={(e) => setAjuste({ ...ajuste, texto: e.target.value })} placeholder={t('tarefa.ajuste.exemplo')} />
      </label>
      <div className={FILEIRA}>
        <button className={ACAO.principal} aria-busy={busy === 'return' || busy === 'revise'}><Icon name="send" size={14} /> {busy === 'return' || busy === 'revise' ? t('tarefa.enviando') : t('tarefa.ajuste.enviar')}</button>
        <button type="button" className={ACAO.secundario} onClick={() => setAjuste(null)}>{t('tarefa.voltar')}</button>
      </div>
    </form>
  );
  // a caixa abre na aba Entrega (o menu "⋯" fica no cabeçalho, à vista de qualquer aba)
  const pedirAjuste = (modo: 'return' | 'revise') => { setAba('entrega'); setAjuste((v) => (v ? null : { modo, texto: '' })); };

  // os botões grandes da faixa: a decisão de agora (Aprovar, Devolver com instruções), quando cabe
  let botoes: ReactNode = null;
  if (mode === 'team' && !tk.completed) {
    if (lote.length === 1 && lote[0].kind === 'depois_de_ler') {
      const c = lote[0];
      botoes = <BotoesPrazo ocupado={ocupadoDe(c.id)} onEscolher={(prazo) => void decidir(c.id, 'apply', prazo)} onRecusar={() => void decidir(c.id, 'reject')} />;
    } else if (lote.length === 1 && lote[0].kind === 'aprovacao') {
      const c = lote[0];
      botoes = <>
        <button className={ACAO_GRANDE.principal} aria-busy={busy === `apply:${c.id}`} onClick={() => void decidir(c.id, 'apply')}>
          <Icon name="check" size={16} /> {indo(`apply:${c.id}`, t('tarefa.aprovar'), t('tarefa.aprovando'))}
        </button>
        <button className={ACAO_GRANDE.secundario} aria-busy={busy === `reject:${c.id}`} onClick={() => void decidir(c.id, 'reject')}>
          <Icon name="x" size={16} /> {indo(`reject:${c.id}`, t('tarefa.recusar'), t('tarefa.recusando'))}
        </button>
      </>;
    } else if (lote.length) {
      const n = lote.length;
      botoes = <>
        <button className={ACAO_GRANDE.principal} aria-busy={busy === 'apply' || busy?.startsWith('apply:')} onClick={() => void decidirTodos('apply')}>
          <Icon name="check" size={16} /> {busy === 'apply' || busy?.startsWith('apply:') ? t('tarefa.aprovando') : n > 1 ? t('tarefa.aprovarN', { n }) : t('tarefa.aprovar')}
        </button>
        <button className={ACAO_GRANDE.secundario} aria-busy={busy === 'reject' || busy?.startsWith('reject:')} onClick={() => void decidirTodos('reject')}>
          <Icon name="x" size={16} /> {busy === 'reject' || busy?.startsWith('reject:') ? t('tarefa.recusando') : t('tarefa.recusar')}
        </button>
      </>;
    } else if (need === 'approval' || need === 'review') {
      botoes = <>
        <button className={ACAO_GRANDE.principal} aria-busy={busy === 'approve'} onClick={() => void respond('approve')}>
          <Icon name="check" size={16} /> {indo('approve', external ? t('tarefa.confirmarFeito') : need === 'review' ? t('tarefa.aprovarAssimMesmo') : t('tarefa.aprovar'), t('tarefa.aprovando'))}
        </button>
        <button className={ACAO_GRANDE.secundario} aria-pressed={ajuste?.modo === 'return'} onClick={() => pedirAjuste('return')}><Icon name="undo" size={16} /> {t('tarefa.pedirAjuste')}</button>
      </>;
    } else if (need === 'retry') {
      botoes = <>
        <button className={ACAO_GRANDE.principal} aria-busy={busy === 'work'} onClick={() => void startWork()}><Icon name="repeat" size={16} /> {indo('work', t('tarefa.tentarDeNovo'), t('tarefa.comecando'))}</button>
        <button className={ACAO_GRANDE.secundario} aria-pressed={ajuste?.modo === 'return'} onClick={() => pedirAjuste('return')}><Icon name="undo" size={16} /> {t('tarefa.pedirAjuste')}</button>
      </>;
    } else if (need === 'info') {
      botoes = <>
        <button className={ACAO_GRANDE.principal} aria-busy={busy === 'answer'} onClick={() => { if (answer.trim()) void respond('answer', answer.trim()); else setErr(t('tarefa.escrevaResposta')); }}>
          <Icon name="send" size={16} /> {indo('answer', t('tarefa.responder'), t('tarefa.enviando'))}
        </button>
        <button className={ACAO_GRANDE.secundario} aria-pressed={ajuste?.modo === 'return'} onClick={() => pedirAjuste('return')}><Icon name="undo" size={16} /> {t('tarefa.pedirAjuste')}</button>
      </>;
    } else if (!active && work && tom === 'fila') {
      botoes = <button className={ACAO_GRANDE.secundario} aria-busy={busy === 'work'} onClick={() => void startWork()}><Icon name="play" size={16} /> {indo('work', t('tarefa.comecarAgora'), t('tarefa.comecando'))}</button>;
    }
  }

  // o menu "⋯": o que não é a decisão de agora
  const menu: MenuItem[] = [];
  if (mode === 'team') {
    if (active) menu.push({ icon: 'stop', label: t('tarefa.menu.parar'), onClick: () => void stop(active.id) });
    if (work && !tk.completed && !active && need !== 'retry' && tom !== 'fila') menu.push({ icon: 'repeat', label: t('tarefa.menu.executarDeNovo'), onClick: () => void startWork() });
    if (work && !tk.completed && !active && !botoes) menu.push({ icon: 'undo', label: t('tarefa.menu.pedirAjuste'), onClick: () => pedirAjuste('return') });
    // o agente entregou e fez uma pergunta: dá para aprovar o que veio sem responder (como antes, agora no menu)
    if (need === 'info') menu.push({ icon: 'check', label: t('tarefa.menu.aprovarSemResponder'), onClick: () => void respond('approve') });
    if (tk.completed) menu.push({ icon: 'pen', label: t('tarefa.menu.revisar'), onClick: () => pedirAjuste('revise') });
    if (tk.agent_id && data.review?.status !== 'open' && !tk.completed) menu.push({ icon: 'eye', label: reviewer ? t('tarefa.menu.revisaoCriticaA', { nome: reviewer.name }) : t('tarefa.menu.revisaoCritica'), onClick: () => void askReview() });
    if (origin?.conversationId) menu.push({ icon: 'chat', label: t('tarefa.menu.abrirConversa', { nome: nameOf(origin.agentId) ?? t('tarefa.nomes.oAgenteMeio') }), onClick: () => openConversation(origin.agentId, origin.conversationId) });
    if (onAskCoordinator) menu.push({ icon: 'users', label: t('tarefa.menu.falarCoordenacao'), onClick: () => onAskCoordinator(t('tarefa.menu.sobreOCard', { numero: tk.number })) });
    if (work && !tk.completed) menu.push({ icon: 'shield-check', label: t('tarefa.menu.exigirAprovacao'), on: work.requiresApproval,
      onClick: () => void act('approval', async () => { await api.put(`/api/tasks/${tk.id}/approval`, { required: !work.requiresApproval }); return null; }) });
    if (data.queue) {
      menu.push({ icon: 'flag', label: pri ? t('tarefa.menu.tirarPrioridade') : t('tarefa.menu.prioridade'), on: pri, onClick: () => void arrange({ priority: !pri }), sep: true });
      if (data.queue.position > 1) menu.push({ icon: 'chevron-up', label: t('tarefa.menu.subir'), onClick: () => void arrange({ move: 'up' }) });
      if (data.queue.position < data.queue.total) menu.push({ icon: 'chevron', label: t('tarefa.menu.descer'), onClick: () => void arrange({ move: 'down' }) });
    }
    if (nuvem.item) menu.push({ ...nuvem.item, sep: true });
    menu.push({ icon: 'trash', label: tk.completed ? t('tarefa.tirarDoQuadro') : t('tarefa.menu.excluir'), danger: true, sep: true, onClick: () => { setAba('entrega'); setConfirmCancel(true); } });
  }

  // o que a pessoa acabou de fazer (deu certo ou não) fica no cabeçalho fixo, à vista em qualquer aba
  const feedback = <>
    {typeof err === 'string' && <p className="error" role="alert">{err}</p>}
    {err && typeof err === 'object' && <ErroCartao titulo={err.titulo} erro={err.erro} />}
    {ok && <p className="ok" role="status">{ok}</p>}
    {nuvem.aviso && <p className="hint" role="status">{nuvem.aviso}</p>}
  </>;
  const reenviar = async () => { try { await api.post(`/api/tasks/${tk.id}/reenviar`); d.reload(); } catch (e) { setErr({ titulo: t('tarefa.envio.titulo'), erro: e }); } };

  // ——— o cabeçalho fixo (rc.51, ponto 7): título, responsável, estado (o selo do dicionário), prazo e o próximo passo ———
  const estado = estadoDoCard({ tom: mode === 'team' ? tom : null, concluido: !!tk.completed });
  const responsavel = mode === 'team' ? nameOf(tk.agent_id) : mode === 'mirror' ? tk.external_assignee : null;
  const etapaAgora = data.steps.find((s) => s.status === 'em_andamento') ?? null;
  const passo = mode !== 'team' ? null : proximoPasso({
    concluido: !!tk.completed, cartoes: conexoes.length, perguntas: (data.cartoes ?? []).length, need, externo: external, ativo: !!active,
    etapa: etapaAgora ? { posicao: etapaAgora.position, total: data.steps.length, titulo: etapaAgora.short ?? etapaAgora.title } : null, fila: data.queue ?? null,
  });
  const linhaDoEstado = (
    <div className="tdet__status tdet__cab">
      {estado ? <span title={resumo?.situacao.texto}><Estado e={estado} /></span> : column ? <span className="badge">{column}</span> : null}
      {responsavel && <span className="tdet__quem" title={t('tarefa.cab.responsavel')}><Icon name="k-agente" size={14} /><span className="sr-only">{t('tarefa.cab.responsavel')}: </span>{responsavel}</span>}
      {tk.due_on && <DueChip due={tk.due_on} done={!!tk.completed} />}
      {passo && (passo.acao
        ? <button type="button" className="tdet__passo tdet__passo--acao" title={t('tarefa.cab.proximo')} onClick={() => setAba('entrega')}><Icon name="next" size={14} /><span className="sr-only">{t('tarefa.cab.proximo')}: </span>{passo.texto}</button>
        : <span className="tdet__passo" title={t('tarefa.cab.proximo')}><Icon name="next" size={14} /><span className="sr-only">{t('tarefa.cab.proximo')}: </span>{passo.texto}</span>)}
    </div>
  );

  // ——— aba Entrega: a decisão de agora e o que foi entregue (no card da pessoa, os campos dela) ———
  const avisoDoEnvio = <>
    {!data.link?.conflict && data.envio && <ErroCartao titulo={t('tarefa.envio.titulo')} erro={new Error(data.envio)}
      acoes={<button type="button" className="btn btn--sm" onClick={() => void reenviar()}>{t('tarefa.tentarDeNovo')}</button>} />}
    {data.link?.conflict && <ErroCartao titulo={t('tarefa.envio.conflito')} erro={new Error(data.link.conflict)}
      acoes={data.link.sync_state === 'escrita_falhou' ? <button type="button" className="btn btn--sm" onClick={() => void reenviar()}>{t('tarefa.tentarDeNovo')}</button> : undefined} />}
  </>;
  const entrega = editable ? (
    <>
      {cortada ? (
        <div className="field">{t('tarefa.editavel.descricao')}
          <p className="pre drawer__desc">{tk.description}</p>
          <p className="hint">{t('tarefa.editavel.descricaoCortada')}</p>
        </div>
      ) : <label className="field">{t('tarefa.editavel.descricao')}<textarea value={desc} rows={4} onChange={(e) => setDesc(e.target.value)} onBlur={() => void saveText()} /></label>}
      <div className="row row--wrap">
        <label className="check"><input type="checkbox" checked={!!tk.completed} onChange={(e) => patch({ completed: e.target.checked })} /> {t('tarefa.editavel.concluida')}</label>
        <label className="field field--inline">{t('tarefa.editavel.coluna')}
          <select value={tk.column_id} onChange={(e) => patch({ columnId: e.target.value })}>{(columns ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        </label>
        <label className="field field--inline">{t('tarefa.editavel.prazo')}
          <input type="date" value={tk.due_on ?? ''} onChange={(e) => patch({ dueOn: e.target.value || null })} />
          {tk.due_on && <button type="button" className="linkish" onClick={() => patch({ dueOn: null })}>{t('tarefa.editavel.tirarPrazo')}</button>}
        </label>
      </div>
      {mode === 'mirror' && <p className="hint">{t('tarefa.editavel.ligadaA', { app: SOURCE_LABEL[source ?? ''] ?? t('tarefa.nomes.umAplicativo') })}</p>}
      {/* etiquetas, pessoas, subtarefas, campos, links e arquivos de Documentos (os comentários vão na aba Conversa) */}
      <CartaoExtras taskId={tk.id} modo={mode === 'mirror' ? 'mirror' : 'user'} parte="campos" />
      {mode === 'mirror' ? null : (
        <>
          <TaskFiles taskId={tk.id} inputs={data.files.inputs} deliverables={data.files.deliverables} canAttach onChanged={d.reload}
            hint={t('tarefa.editavel.dicaPlanilha')} />
          <section className="block">
            <h4>{t('tarefa.editavel.pedirEquipe')}</h4>
            <p className="hint">{t('tarefa.editavel.pedirEquipeDica')}</p>
            <button className="btn" aria-busy={busy === 'team'} onClick={() => void sendToTeam()}><Icon name="users" size={14} /> {indo('team', t('tarefa.editavel.enviarEquipe'), t('tarefa.enviando'))}</button>
          </section>
          <ActionBar>
            <IconAction icon="trash" danger label={t('tarefa.editavel.apagarDica')} pressed={confirmCancel} onClick={() => setConfirmCancel((v) => !v)} />
          </ActionBar>
          {confirmBox}
        </>
      )}
      {avisoDoEnvio}
    </>
  ) : (
    <>
      {/* a faixa de decisão: a frase exata do que se aprova (ou do que foi feito), e os botões grandes */}
      {resumo && (
        <section className={`tdet__faixa tdet__faixa--${tom}`} aria-label={modelo && !conexoes.length ? t(`tarefa.entrega.tipo.${modelo.tipo}`) : resumo.faixa.titulo}>
          {/* a entrega no modelo: o tipo, os itens curtos e "Ver detalhes" (sem o parágrafo do agente); com ações
              numa conta esperando o clique, a frase delas continua sendo o que se aprova */}
          {modelo && !conexoes.length ? <ModeloTopo modelo={modelo} onDetalhes={() => setDetalhes(modelo)} /> : <>
            <p className="tdet__faixa-t">{resumo.faixa.titulo}</p>
            <p className="tdet__frase">{resumo.faixa.frase}</p>
            {resumo.faixa.itens.length > 0 && <ul className="tdet__itens">{resumo.faixa.itens.map((x, i) => <li key={i}>{x}</li>)}</ul>}
            {resumo.faixa.doAgente && <p className="tdet__agente">{resumo.faixa.doAgente}</p>}
            {(conexoes.length > 0 || data.files.deliverables.length > 0) && <p className="tdet__abaixo muted small">{t('tarefa.faixa.detalhesAbaixo')}</p>}
          </>}
          {need === 'info' && (
            <textarea className="tdet__resp" data-autofocus value={answer} rows={2} onChange={(e) => setAnswer(e.target.value)} placeholder={t('tarefa.faixa.resposta')}
              aria-label={t('tarefa.faixa.respostaCampo')} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (answer.trim()) void respond('answer', answer.trim()); } }} />
          )}
          {botoes && <div className="tdet__acts">{botoes}</div>}
          {ajusteBox}
          {confirmBox}
        </section>
      )}
      {!resumo && <>{ajusteBox}{confirmBox}</>}
      {mode === 'team' && <NavegadorAoVivo tarefa={tk.id} agente={oAgente()} />}
      {/* sem o resumo (servidor antigo): o motivo da falha à vista, como antes */}
      {mode === 'team' && need === 'retry' && !resumo && <p className="ask-box ask-box--line" role="status">{motivoDaFalha(work?.result?.justification)}</p>}

      {/* o que cada cartão vai fazer, inteiro (conta, destino, texto): decidir um por um também dá */}
      {conexoes.length > 0 && (
        <section className="block tdet__cartoes" aria-label={t('tarefa.cartoes.titulo')}>
          <h4>{conexoes.length > 1 ? t('tarefa.cartoes.tituloN', { n: conexoes.length }) : t('tarefa.cartoes.titulo')}</h4>
          {conexoes.map((c) => (
            <div key={c.id} className="tdet__cartao" role="group" aria-label={c.kind === 'depois_de_ler' || c.kind === 'aprovacao' ? t('tarefa.cartoes.esperandoAprovacao') : t('tarefa.cartoes.esperandoConfirmacao')}>
              {c.kind === 'aprovacao' ? <div className="tdet__aprov"><TextoDaAprovacao resumo={c.summary} risco={c.risco} detalhe={c.detalhe} /></div>
                : <p className="pre"><TextoLongo texto={c.summary} /></p>}
              {!(lote.length === 1 && lote[0].id === c.id) && (c.kind === 'depois_de_ler' ? (
                <BotoesPrazo ocupado={ocupadoDe(c.id)} onEscolher={(prazo) => void decidir(c.id, 'apply', prazo)} onRecusar={() => void decidir(c.id, 'reject')} />
              ) : (
                <div className={FILEIRA}>
                  <button className={ACAO.principal} aria-busy={busy === `apply:${c.id}`} onClick={() => void decidir(c.id, 'apply')}>{indo(`apply:${c.id}`, t('tarefa.cartoes.aprovarEste'), t('tarefa.aprovando'))}</button>
                  <button className={ACAO.secundario} aria-busy={busy === `reject:${c.id}`} onClick={() => void decidir(c.id, 'reject')}>{indo(`reject:${c.id}`, t('tarefa.cartoes.recusarEste'), t('tarefa.recusando'))}</button>
                </div>
              ))}
            </div>
          ))}
        </section>
      )}

      {/* perguntas do agente e pedidos de chave ou senha feitos neste card: o mesmo cartão da conversa */}
      {(data.cartoes ?? []).length > 0 && (
        <section className="block tdet__cartoes" aria-label={t('tarefa.cartoesAgente.titulo')}>
          <h4>{t('tarefa.cartoesAgente.titulo')}</h4>
          {(data.cartoes ?? []).map((c) => c.kind === 'segredo'
            ? <SecretCard key={c.id} p={c} onDone={d.reload} />
            : <QuestionCard key={c.id} p={c} onDone={d.reload} />)}
        </section>
      )}
      {/* trabalho contínuo (os comandos): na aba Técnico */}

      {/* as etapas, uma linha cada */}
      {data.steps.length > 0 && (
        <section className="block steps" aria-label={t('tarefa.etapas.titulo')}>
          <h4>{t('tarefa.etapas.titulo')}</h4>
          <ol className="steps__list">
            {data.steps.map((s) => <LinhaEtapa key={s.position} s={s} nome={nameOf(s.agentId) ?? t('tarefa.nomes.agente')} />)}
            {origin && (
              <li className={`step ${origin.delivered ? 'step--feita' : 'step--pendente'}`}>
                <span className="step__icon" aria-hidden="true"><Icon name={origin.delivered ? 'check' : 'chat'} size={13} /></span>
                <span className="step__txt">{tn('tarefa.etapas.entregarNaConversa', { nome: <b>{nameOf(origin.deliverAgentId) ?? t('tarefa.nomes.aCoordenacao')}</b> })}</span>
              </li>
            )}
          </ol>
        </section>
      )}

      {/* os arquivos com "Ver" (abre por cima, sem sair da tarefa) */}
      {mode === 'team' && (
        <TaskFiles taskId={tk.id} inputs={data.files.inputs} deliverables={data.files.deliverables} canAttach={!tk.completed} onChanged={d.reload} />
      )}
      {/* i18n-ok: 'Plano:' é a marca que o servidor põe na descrição, não texto de tela */}
      {tk.description && <Pedido texto={data.steps.length ? tk.description.split('\n\nPlano:\n')[0] : tk.description} />}
      {avisoDoEnvio}
    </>
  );

  // ——— aba Conversa: o recado ao agente que trabalha, os comentários e a conversa de onde o card veio ———
  const conversa = (
    <>
      {/* rc.27: com o trabalho andando, um recado que não interrompe (o agente lê no próximo passo) */}
      {mode === 'team' && active?.status === 'running' && <OrientarCampo rota={`/api/tasks/${tk.id}/steer`} nome={oAgente()} />}
      <CartaoExtras taskId={tk.id} modo={mode} parte="comentarios" />
      {mode === 'team' && (origin?.conversationId || onAskCoordinator) && (
        <div className="row row--wrap tdet__conversas">
          {origin?.conversationId && <button type="button" className="btn btn--sm" onClick={() => openConversation(origin.agentId, origin.conversationId)}><Icon name="chat" size={14} /> {t('tarefa.menu.abrirConversa', { nome: nameOf(origin.agentId) ?? t('tarefa.nomes.oAgenteMeio') })}</button>}
          {onAskCoordinator && <button type="button" className="btn btn--sm" onClick={() => onAskCoordinator(t('tarefa.menu.sobreOCard', { numero: tk.number }))}><Icon name="users" size={14} /> {t('tarefa.menu.falarCoordenacao')}</button>}
        </div>
      )}
    </>
  );

  // ——— aba Histórico: cada linha curta; a entrega inteira com "ver mais" ———
  const historico = data.log.length
    ? <ol className="tlog">{data.log.map((e) => <LinhaLog key={e.id} e={e} nomeDe={nameOf} revisor={data.review?.reviewer_name ?? null} />)}</ol>
    : <p className="muted small">{t('tarefa.historico.vazio')}</p>;

  // ——— aba Técnico: trabalho contínuo, como foi conferido, de onde veio, a nuvem ———
  const nuvemTecnico = <>
    {nuvem.nota && <p className="hint">{nuvem.nota}</p>}
    {!!nuvem.historico?.length && <details className="hint"><summary>{nuvem.historicoTitulo}</summary><ul className="small">{nuvem.historico.map((x, i) => <li key={i}>{x}</li>)}</ul></details>}
  </>;
  const temTecnico = mode === 'team' || !!data.source || !!nuvem.nota || !!nuvem.historico?.length;
  const tecnico = mode === 'team' ? (
    <>
      {/* trabalho contínuo: meta com juiz, repetir até cumprir, checagem periódica, comentar sem interromper, revisão independente */}
      {!tk.completed && (
        <section className="block" aria-label={t('tarefa.continuo.titulo')}>
          <h4>{t('tarefa.continuo.titulo')}</h4>
          <ComandosBar listaUrl={`/api/comandos?taskId=${tk.id}`} postUrl={`/api/tasks/${tk.id}/comandos`} />
        </section>
      )}
      {/* como foi conferido, em linguagem simples */}
      <TechDetails aberto work={work} queue={data.queue} extra={<>
        {data.source && <p className="muted small">{t('tarefa.conferido.deOndeVeio', { plataforma: data.source.platform, quando: fmtDataHora(data.source.received_at) })}{data.source.text_excerpt ? ` — “${data.source.text_excerpt}”` : ''}</p>}
        {data.review && <p className="muted small">{t('tarefa.conferido.revisao', { revisor: data.review.reviewer_name, autor: data.review.producer_name, rodada: data.review.round, total: data.review.max_rounds, estado: REVIEW_STATUS[data.review.status] ? t(REVIEW_STATUS[data.review.status]) : data.review.status })}</p>}
        {origin && <p className="muted small">{origin.delivered
          ? t('tarefa.conferido.pedidoEntregue', { nome: nameOf(origin.agentId) ?? t('tarefa.nomes.umAgente') })
          : t('tarefa.conferido.pedidoAEntregar', { nome: nameOf(origin.agentId) ?? t('tarefa.nomes.umAgente'), quem: nameOf(origin.deliverAgentId) ?? t('tarefa.nomes.quemRecebeu') })}{origin.purpose ? `: “${origin.purpose}”` : ''}</p>}
      </>} />
      {nuvemTecnico}
    </>
  ) : (
    <>
      {data.source && (
        <section className="block">
          <h4>{t('tarefa.deOndeVeio')}</h4>
          <p className="muted">{data.source.platform} · {fmtDataHora(data.source.received_at)}</p>
          {data.source.text_excerpt && <blockquote>{data.source.text_excerpt}</blockquote>}
        </section>
      )}
      {nuvemTecnico}
    </>
  );

  const abas: Array<{ id: AbaDoCard; rotulo: string; n?: number; conteudo: ReactNode }> = [
    { id: 'entrega', rotulo: t('tarefa.abas.entrega'), conteudo: entrega },
    { id: 'conversa', rotulo: t('tarefa.abas.conversa'), conteudo: conversa },
    { id: 'historico', rotulo: t('tarefa.abas.historico'), n: data.log.length, conteudo: historico },
    ...(temTecnico ? [{ id: 'tecnico' as const, rotulo: t('tarefa.abas.tecnico'), conteudo: tecnico }] : []),
  ];
  const ativa = Math.max(0, abas.findIndex((a) => a.id === aba));
  /** as abas pelo teclado, como no "Mostrar detalhes" (lib/abas.ts): setas, Home e End */
  const escolherAba = (i: number) => { setAba(abas[i].id); botoesAba.current[i]?.focus(); };

  return (
    <aside ref={ref} className={`drawer task-panel tdet ${over ? 'drawer--over' : ''}`} role="dialog" aria-labelledby={`task-title-${tk.id}`}>
      {/* o cabeçalho fixo: fica em cima enquanto as abas rolam */}
      <div className="tdet__fixo">
        {editable ? (
          <>
            <header className="drawer__head">
              {voltar}
              <span className="muted" id={`task-title-${tk.id}`}>{t('tarefa.editavel.titulo', { numero: tk.number })}</span>
              <span className="badge">{mode === 'mirror' ? (SOURCE_LABEL[source ?? ''] ?? t('tarefa.origem.mirror')) : origemDoCard}</span>
              {tk.de_fora && <span className="badge badge--warn" title={t('quadro.selo.deForaDica', { origem: tk.de_fora })}>{t('quadro.selo.deFora')}</span>}
              <span className="drawer__saved" role="status">{savedNow ? <><Icon name="check" size={12} /> {t('tarefa.salvo')}</> : ''}</span>
              {mode !== 'mirror' && <BotaoCompartilhar alvo={{ tipo: 'tarefa', ref: tk.id }} discutir />}
              {fechar}
            </header>
            <label className="field tdet__titulo-campo">{t('tarefa.editavel.campoTitulo')}<input value={title} onChange={(e) => setTitle(e.target.value)} onBlur={() => void saveText()} maxLength={200} /></label>
          </>
        ) : (
          <>
            {voltar && <div className="tdet__nav">{voltar}</div>}
            <header className="tdet__head">
              <div className="tdet__titlebox">
                <span className="tdet__num">#{tk.number}</span>
                {nuvem.selo && <span className={`badge ${nuvem.selo.tom === 'info' ? '' : `badge--${nuvem.selo.tom}`}`}>{nuvem.selo.texto}</span>}
                {mode === 'team' && naming !== null ? (
                  <form className="row task-rename" data-esc-own onSubmit={(e) => { e.preventDefault(); void rename(); }}>
                    <input aria-label={t('tarefa.renomear.campo')} value={naming} autoFocus maxLength={200} onChange={(e) => setNaming(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); setNaming(null); } }} />
                    <button className="btn btn--sm" type="submit"><Icon name="check" size={13} /> {t('tarefa.salvar')}</button>
                    <button className="btn btn--sm" type="button" onClick={() => setNaming(null)}>{t('tarefa.voltar')}</button>
                  </form>
                ) : (
                  <h2 className="tdet__title" id={`task-title-${tk.id}`}>{tk.title}{mode === 'team' && (
                    <button type="button" className="icon-btn" aria-label={t('tarefa.renomear')} title={t('tarefa.renomear')} onClick={() => setNaming(tk.title)}><Icon name="edit" size={15} /></button>
                  )}</h2>
                )}
                {/* a dica fica embaixo do título, na mesma coluna: ao lado, ela tomava a largura e o título virava uma letra por linha */}
                {mode === 'team' && naming === null && tk.title_source === 'provisorio' && <p className="hint tdet__hint">{DICA_NOME_PROVISORIO}</p>}
              </div>
              <BotaoCompartilhar alvo={{ tipo: 'tarefa', ref: tk.id }} discutir />
              {mode === 'team' && <MaisAcoes items={menu} />}
              {fechar}
            </header>
          </>
        )}
        {linhaDoEstado}
        {mode !== 'mirror' && d.data && <EmDiscussao tipo="tarefa" id={d.data.task.id} />}
        {feedback}
        <div className="painel-detalhes__abas tdet__abas" role="tablist" aria-label={t('tarefa.abas.rotulo')}>
          {abas.map((a, i) => (
            <button key={a.id} type="button" ref={(el) => { botoesAba.current[i] = el; }} role="tab" id={`${baseAbas}-t-${a.id}`} aria-controls={`${baseAbas}-p-${a.id}`}
              aria-selected={i === ativa} tabIndex={i === ativa ? 0 : -1} onClick={() => escolherAba(i)}
              onKeyDown={(ev) => { const n = proximaAba(i, ev.key, abas.length); if (n !== null) { ev.preventDefault(); escolherAba(n); } }}>
              {a.rotulo}{a.n ? <span className="tdet__aba-n">{a.n}</span> : null}
            </button>
          ))}
        </div>
      </div>
      {abas.map((a, i) => (
        <div key={a.id} className="tdet__aba" role="tabpanel" id={`${baseAbas}-p-${a.id}`} aria-labelledby={`${baseAbas}-t-${a.id}`} hidden={i !== ativa}>
          {i === ativa && a.conteudo}
        </div>
      ))}
      {detalhes && <EntregaDetalhes taskId={tk.id} modelo={detalhes} pode={pode} onClose={() => setDetalhes(null)} onChanged={d.reload} />}
    </aside>
  );
}
