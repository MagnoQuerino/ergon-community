import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { daSemente } from '../i18n/sementes.ts';
import { cachedResource, useLiveEvent, useResource } from '../lib/live.ts';
import { useMinWidth } from '../lib/media.ts';
import { useSurface } from '../lib/surface.ts';
import { teamUrl, useAgentList, useGroupPages, useRunStatus, type TeamAgent, type TeamSector } from '../lib/teamData.ts';
import type { Agent, AgentLite, AppState, BoardSummary, BoardView, RecentConversation, View } from '../lib/types.ts';
import { contactsOf } from '../lib/conversations.ts';
import { Marks } from '../components/ConversationDock.tsx';
import { ChatPanel } from '../components/ChatPanel.tsx';
import { ParticularesSecao, SalaPanel, SalasSecao } from '../components/Salas.tsx';
import { DecisionsPanel } from '../components/DecisionsPanel.tsx';
import { Icon } from '../components/Icon.tsx';
import { ErroCartao } from '../components/ErroCartao.tsx';
import { Estado } from '../components/Estado.tsx';
import { estadoDe } from '../lib/estados.ts';
import { TaskDetail } from '../components/TaskDetail.tsx';
import { AgentAvatar } from '../components/AgentAvatar.tsx';
import { VirtualGrid } from '../components/VirtualGrid.tsx';
import { fmtNumero, useT } from '../i18n/index.ts';

type OpenAgent = (id: string, tab?: 'conversa' | 'perfil' | 'atividade', draft?: string | null, conversationId?: string | null, lite?: AgentLite | null) => void;
const RUN: Partial<Record<string, { label: 'cidade.foco.trabalhando' | 'cidade.foco.naFila' | 'cidade.foco.esperandoVoce'; cls: string }>> = {
  running: { label: 'cidade.foco.trabalhando', cls: 'dot--green dot--pulse' }, queued: { label: 'cidade.foco.naFila', cls: 'dot--amber' }, waiting_user: { label: 'cidade.foco.esperandoVoce', cls: 'dot--amber dot--pulse' },
};
/** Um colega na coluna da equipe: a linha leve (das conversas, das amostras, da busca), com o andamento quando se sabe. */
type Who = AgentLite & { run_status?: TeamAgent['run_status']; coordinator?: boolean };
/** altura de um colega na lista por partes (retrato de 28, duas linhas de texto e o respiro) */
const CHIP_H = 43;

/** Do perfil já buscado (a cidade busca o do selecionado): o cabeçalho aparece na hora, sem esperar a linha leve. */
function fromProfile(id: string): Who | null {
  const a = cachedResource<Agent>(`/api/agents/${id}`);
  return a && a.status === 'active' ? { ...a, look_seed: a.look_seed ?? null, coordinator: !!a.coordinator } : null;
}

/**
 * Modo foco: o trabalho sem a cidade. À esquerda a equipe — o Coordenador sempre no topo, depois quem tem conversa com
 * você (ninguém com mensagem nova fica escondido) e os setores com uma amostra e a contagem ("Ver todos" carrega o
 * setor por partes); a busca procura no servidor. No centro a conversa com quem você escolheu, à direita o que espera
 * você e o quadro da equipe. A cidade não para: fica oculta e viva em segundo plano. Esc (fora de um campo) volta.
 */
export function FocoView({ state, selectedId, onSelect, onOpenAgent, onAskCoordinator, onExit, onGo, conversa }: {
  state: AppState; selectedId: string | null; onSelect: (id: string) => void; onOpenAgent: OpenAgent;
  onAskCoordinator: (text: string) => void; onExit: () => void; onGo: (v: View) => void;
  /** rc.33: aberto pela tela cheia das Conversas: já neste assunto (enquanto o colega escolhido for o dele) */
  conversa?: { agentId: string; conversationId: string | null } | null;
}) {
  const t = useT();
  const runLabel = (k: string | null | undefined) => { const r = k ? RUN[k] : undefined; return r ? t(r.label) : undefined; };
  const scope = state.workspace.id;
  const coord = state.team.coordinator;
  const [q, setQ] = useState('');
  const [dq, setDq] = useState('');
  useEffect(() => { const t = window.setTimeout(() => setDq(q.trim()), 220); return () => window.clearTimeout(t); }, [q]);
  const [sector, setSector] = useState<{ key: string; name: string } | null>(null);
  useEffect(() => { setSector(null); setQ(''); }, [scope]);
  const [tab, setTab] = useState<'decisoes' | 'quadro'>(() => (state.decisionsPending ? 'decisoes' : 'quadro'));
  const [openTask, setOpenTask] = useState<string | null>(null);
  // a sala aberta (rc.49): as conversas em grupo também no modo foco, no lugar da conversa com um agente
  const [sala, setSala] = useState<{ id: string; topico: string | null; foco: string | null } | null>(null);
  useEffect(() => { setSala(null); }, [scope]);
  // ponto de não lida e marca de prioridade de cada colega (as mesmas da lista de Conversas), com o colega embutido
  const recent = useResource<RecentConversation[]>('/api/conversations/recent', ['messages.changed', 'conversations.changed', 'proposals.changed', 'agents.changed']);
  const contacts = useMemo(() => contactsOf(recent.data ?? []), [recent.data]);
  const marks = useMemo(() => new Map(contacts.map((c) => [c.agentId, c])), [contacts]);
  const talked = useMemo<Who[]>(() => contacts.flatMap((c) => (c.latest.agent && c.agentId !== coord?.id ? [c.latest.agent] : [])), [contacts, coord?.id]);
  // a equipe por partes: setores com amostra e contagem; a busca e o "Ver todos" vêm do servidor conforme a rolagem
  const sectors = useGroupPages<TeamSector>((c) => teamUrl.sectors('', c, 24), scope);
  const found = useAgentList(dq ? { q: dq } : null, scope);
  const members = useAgentList(sector ? { sector: sector.key } : null, scope);
  const samples = useMemo(() => (sectors.data?.items ?? []).flatMap((s) => s.sample), [sectors.data]);
  // andamento ao vivo de quem aparece fora das listas por partes (as listas se acertam sozinhas)
  const live = useRunStatus(useMemo(() => [...new Set([...talked, ...samples].map((a) => a.id))], [talked, samples]));
  const runOf = (a: Who) => (live.has(a.id) ? live.get(a.id) ?? null : a.run_status ?? null);

  // o escolhido (o mesmo da cidade): a linha leve dele confere se continua ativo; senão, o Coordenador
  const wantId = selectedId ?? coord?.id ?? state.team.others[0]?.id ?? null;
  const isCoord = !!coord && wantId === coord.id;
  const row = useResource<TeamAgent>(wantId && !isCoord ? `/api/team/agents/${wantId}` : null, ['agents.changed']);
  useLiveEvent('runs.changed', (d) => { if (wantId && !isCoord && d.agentId === wantId) row.reload(); });
  const known = (id: string): Who | null => talked.find((a) => a.id === id) ?? samples.find((a) => a.id === id) ?? found.items.find((a) => a.id === id)
    ?? members.items.find((a) => a.id === id) ?? fromProfile(id);
  const fresh = row.data?.id === wantId ? row.data : null;
  const picked: Who | null = !wantId ? null : isCoord ? coord : fresh ? (fresh.status === 'active' ? fresh : null) : row.error ? null : known(wantId);
  // chegando (milissegundos): nem a conversa de outro colega, nem "nenhum agente"
  const waiting = !!wantId && !isCoord && !fresh && !row.error && !picked;
  const agent: Who | null = picked ?? (waiting ? null : coord);

  const boards = useResource<BoardSummary[]>('/api/boards', ['tasks.changed']);
  const teamBoard = boards.data?.find((b) => b.audience === 'team');
  const board = useResource<BoardView>(teamBoard ? `/api/boards/${teamBoard.id}` : null, ['tasks.changed', 'runs.changed']);
  const columns = useMemo(() => (board.data?.columns ?? []).map((c) => ({ c, tasks: (board.data?.tasks ?? []).filter((t) => t.column_id === c.id && !t.completed) })), [board.data]);
  const done = (board.data?.tasks ?? []).filter((t) => t.completed).length;
  const pending = state.decisionsPending;
  // Esc sai do modo, pela pilha de superfícies: o que estiver por cima (card, janela do agente) fecha antes;
  // num campo de texto (a conversa), o Esc é do campo
  const root = useRef<HTMLDivElement>(null);
  useSurface(root, { onClose: onExit, ignoreFromInputs: true, autoFocus: false });
  // janela estreita: nada some — as áreas viram abas (antes: abaixo de 1.100 px sumiam Decisões e Quadro; abaixo de
  // 760 px, a equipe, e não dava para trocar de agente)
  const wide = useMinWidth(1100); const mid = useMinWidth(760);
  const size = wide ? 'wide' : mid ? 'mid' : 'narrow';
  const [pane, setPane] = useState<'equipe' | 'conversa' | 'lado'>('conversa');
  const show = {
    team: size !== 'narrow' || pane === 'equipe',
    chat: size === 'wide' || pane === 'conversa' || (size === 'mid' && pane === 'equipe'),
    side: size === 'wide' || pane === 'lado',
  };
  const pickSide = (t: 'decisoes' | 'quadro') => { setTab(t); setPane('lado'); };
  const tabBtn = (on: boolean, label: ReactNode, onClick: () => void, key: string) => (
    <button key={key} role="tab" aria-selected={on} className={on ? 'is-on' : ''} onClick={onClick}>{label}</button>
  );

  const chip = (a: Who, fixed = false) => {
    const m = marks.get(a.id); const run = runOf(a);
    return (
      <button key={a.id} className={`foco-agent ${!sala && agent?.id === a.id ? 'is-on' : ''}`} onClick={() => { setSala(null); onSelect(a.id); if (size === 'narrow') setPane('conversa'); }} aria-current={!sala && agent?.id === a.id ? 'true' : undefined}>
        <AgentAvatar agent={a} size={28} />
        <span className="foco-agent__txt"><b>{a.name}{fixed && <Icon name="lock" size={11} />}</b><small>{daSemente(a.role)}</small></span>
        {m && <Marks unread={a.id === agent?.id ? 0 : m.unread} priority={m.priority ?? (m.waiting ? 'alta' : null)} reason={m.priorityReason ?? (m.waiting ? t('cidade.foco.pedidosEsperando', { n: m.waiting }) : null)} />}
        {run && <span className={`dot ${RUN[run]?.cls ?? ''}`} title={runLabel(run)} />}
      </button>
    );
  };
  const run = agent ? runOf(agent) : null;

  return (
    <div ref={root} className={`foco foco--${size}`}>
      {size !== 'wide' && (
        <div className="foco__switch">
          <div className="foco__tabs" role="tablist" aria-label={t('cidade.foco.areas')}>
            {size === 'narrow' && tabBtn(pane === 'equipe', <><Icon name="users" size={14} /> {t('cidade.foco.equipe')}</>, () => setPane('equipe'), 'eq')}
            {tabBtn(pane !== 'lado' && (size === 'mid' || pane === 'conversa'), <><Icon name={sala ? 'users' : 'chat'} size={14} /> {sala ? t('cidade.foco.conversa') : agent?.name ?? t('cidade.foco.conversa')}</>, () => setPane('conversa'), 'cv')}
            {tabBtn(pane === 'lado' && tab === 'decisoes', <><Icon name="bell" size={14} /> {t('cidade.foco.aguardando')}{pending ? <span className="foco__count">{pending}</span> : null}</>, () => pickSide('decisoes'), 'dc')}
            {tabBtn(pane === 'lado' && tab === 'quadro', <><Icon name="layers" size={14} /> {t('cidade.foco.quadro')}</>, () => pickSide('quadro'), 'qd')}
          </div>
          <button className="btn btn--sm btn--ghost" onClick={onExit} title={t('cidade.foco.sairDica')}><Icon name="x" size={14} /> {t('cidade.foco.sair')}</button>
        </div>
      )}
      {show.team && <aside className="foco__team" aria-label={t('cidade.foco.equipe')}>
        <div className="foco__head">
          <b>{t('cidade.foco.titulo')}</b>
          {size === 'wide' && <button className="btn btn--sm btn--ghost" onClick={onExit} title={t('cidade.foco.voltarDica')}><Icon name="x" size={14} /> {t('cidade.foco.sair')}</button>}
        </div>
        <label className="foco__search"><Icon name="search" size={14} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('cidade.foco.buscar')} aria-label={t('cidade.foco.buscar')} /></label>
        {dq ? (
          <div className="foco__group">
            <span className="foco__group-name">{found.ready ? t('cidade.foco.resultadosTotal', { n: found.total }) : t('cidade.foco.resultados')}</span>
            <Part list={found} chip={chip} wait={t('cidade.foco.procurando')} empty={t('cidade.foco.ninguemComNome')} />
          </div>
        ) : sector ? (
          <div className="foco__group">
            <button className="linkish" onClick={() => setSector(null)}><span className="flip"><Icon name="chevron" size={12} /></span> {t('cidade.foco.todosSetores')}</button>
            <span className="foco__group-name">{sector.name}{members.ready ? ` · ${fmtNumero(members.total)}` : ''}</span>
            <Part list={members} chip={chip} wait={t('geral.comum.carregando')} empty={t('cidade.foco.ninguemNoSetor')} />
          </div>
        ) : (
          <>
            {coord && <div className="foco__group"><span className="foco__group-name">{t('cidade.foco.coordenador')}</span>{chip(coord, true)}</div>}
            <div className="foco__group foco__salas"><SalasSecao atual={sala?.id ?? null} onAbrir={(id) => { setSala({ id, topico: null, foco: null }); if (size === 'narrow') setPane('conversa'); }} />
            <ParticularesSecao atual={sala?.id ?? null} onAbrir={(id) => { setSala({ id, topico: null, foco: null }); if (size === 'narrow') setPane('conversa'); }} /></div>
            {talked.length > 0 && <div className="foco__group"><span className="foco__group-name">{t('cidade.foco.conversas')}</span>{talked.map((a) => chip(a))}</div>}
            {sectors.data?.items.map((s) => {
              const shown = s.sample.filter((a) => a.id !== coord?.id);
              if (!shown.length && s.count <= s.sample.length) return null;
              return (
                <div key={s.key} className="foco__group">
                  <span className="foco__group-name">{daSemente(s.name)}</span>
                  {shown.map((a) => chip(a))}
                  {s.count > s.sample.length && <button className="linkish" onClick={() => setSector({ key: s.key, name: s.name })}>{t('cidade.foco.verTodos', { n: fmtNumero(s.count) })}</button>}
                </div>
              );
            })}
            {(sectors.prev || sectors.next) && (
              <div className="row row--wrap">
                <button className="btn btn--sm btn--ghost" onClick={() => sectors.prev?.()} hidden={!sectors.prev}><span className="flip"><Icon name="chevron" size={12} /></span> {t('cidade.foco.anteriores')}</button>
                <span className="muted small">{t('cidade.foco.setores', { n: sectors.data?.total ?? 0 })}</span>
                <button className="btn btn--sm btn--ghost" onClick={() => sectors.next?.()} hidden={!sectors.next}>{t('cidade.foco.proximos')} <Icon name="chevron" size={12} /></button>
              </div>
            )}
            {sectors.error && <ErroCartao titulo={t('cidade.foco.erroSetores')} erro={sectors.error} onTentarDeNovo={sectors.reload} acoes={<button className="btn btn--sm" onClick={sectors.reload}>{t('cidade.foco.tentarDeNovo')}</button>} />}
          </>
        )}
        <p className="hint foco__note">{t('cidade.foco.cidadeViva')}</p>
      </aside>}

      {show.chat && <section className="foco__chat" aria-label={t('cidade.foco.conversa')}>
        {sala ? (
          <SalaPanel key={sala.id} salaId={sala.id} foco={sala.foco} topicoInicial={sala.topico} onSaiu={() => setSala(null)}
            onIrPara={(pai, topico, foco) => setSala({ id: pai, topico, foco: foco ?? null })} />
        ) : agent ? (
          <>
            <header className="foco__chat-head">
              <AgentAvatar agent={agent} size={36} />
              <div className="foco__chat-who"><b>{agent.name}</b><small>{daSemente(agent.role)} · {daSemente(agent.sector_name)}</small></div>
              {estadoDe('agente', run) && <Estado e={estadoDe('agente', run)!} />}
              <button className="btn btn--sm btn--ghost" onClick={() => onOpenAgent(agent.id, 'perfil', null, null, agent)}><Icon name="edit" size={13} /> {t('cidade.foco.perfil')}</button>
            </header>
            {conversa && conversa.agentId === agent.id
              ? <ChatPanel key={`${agent.id}-${conversa.conversationId ?? 'ultima'}`} agent={agent} embedded conversationId={conversa.conversationId} />
              : <ChatPanel key={agent.id} agent={agent} embedded />}
          </>
        ) : waiting ? null : <p className="muted center">{t('cidade.foco.nenhumAgente')}</p>}
      </section>}

      {show.side && <aside className="foco__side" aria-label={t('cidade.foco.lado')}>
        {size === 'wide' && <div className="foco__tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'decisoes'} className={tab === 'decisoes' ? 'is-on' : ''} onClick={() => setTab('decisoes')}>{t('cidade.foco.aguardandoVoce')}{pending ? <span className="foco__count">{pending}</span> : null}</button>
          <button role="tab" aria-selected={tab === 'quadro'} className={tab === 'quadro' ? 'is-on' : ''} onClick={() => setTab('quadro')}>{t('cidade.foco.quadroEquipe')}</button>
        </div>}
        {tab === 'decisoes' ? (
          <DecisionsPanel inline onOpenAgent={onOpenAgent} onGo={onGo} />
        ) : (
          <div className="foco__board">
            {columns.map(({ c, tasks }) => (
              <div key={c.id} className="foco__col">
                <span className="foco__group-name">{c.name} <span className="muted">{tasks.length}</span></span>
                {tasks.map((task) => (
                  <button key={task.id} className="foco__task" onClick={() => setOpenTask(task.id)}>
                    <span className="muted small">#{task.number}</span> <span className="foco__task-title">{task.title}</span>
                    <small className="muted">{(task.agent_id && task.agent_name) || t('cidade.foco.triagem')}{task.run_status ? ` · ${runLabel(task.run_status) ?? task.run_status}` : ''}</small>
                  </button>
                ))}
                {!tasks.length && <span className="muted small">—</span>}
              </div>
            ))}
            {!board.data && <p className="muted small">{t('cidade.foco.carregandoQuadro')}</p>}
            {done > 0 && <p className="hint">{t('cidade.foco.concluidas', { n: done })} <button className="linkish" onClick={() => onGo('equipe')}>{t('cidade.foco.verQuadro')}</button></p>}
          </div>
        )}
        {tab === 'quadro' && pending > 0 && <p className="hint">{t('cidade.foco.decisoes', { n: pending })} <button className="linkish" onClick={() => setTab('decisoes')}>{t('cidade.foco.ver')}</button></p>}
      </aside>}
      {openTask && board.data && <TaskDetail taskId={openTask} columns={board.data.columns} mode="team" onClose={() => setOpenTask(null)} onAskCoordinator={onAskCoordinator} />}
    </div>
  );
}

/** Uma lista por partes na coluna da equipe: só as linhas à vista viram botões, e a próxima página chega ao rolar. */
function Part({ list, chip, wait, empty }: { list: ReturnType<typeof useAgentList>; chip: (a: Who, fixed?: boolean) => ReactNode; wait: string; empty: string }) {
  const t = useT();
  if (list.error) return <ErroCartao titulo={t('cidade.foco.erroLista')} erro={list.error} acoes={<button className="btn btn--sm" onClick={list.reload}>{t('cidade.foco.tentarDeNovo')}</button>} />;
  if (!list.ready) return <p className="muted small">{wait}</p>;
  // flex: none — dentro da coluna (flex) a grade guarda a altura de todas as linhas, e a coluna rola
  return (
    <div style={{ flex: 'none' }}>
      <VirtualGrid items={list.items} hasMore={!!list.next} onNeedMore={list.more} rowHeight={CHIP_H} gap={3} minColWidth={10_000} keyOf={(a) => a.id} label={t('cidade.foco.agentes')}
        render={(a) => chip(a, a.coordinator)} empty={<p className="muted small">{empty}</p>} />
    </div>
  );
}
