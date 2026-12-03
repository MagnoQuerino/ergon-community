import { useEffect, useState } from 'react';
import { daSemente } from '../i18n/sementes.ts';
import { api } from '../lib/api.ts';
import { useResource } from '../lib/live.ts';
import { useHashParam } from '../lib/route.ts';
import { pushRecent } from '../lib/recents.ts';
import { SOURCE_LABEL, type BoardSummary, type BoardView, type Integration, type TaskCard } from '../lib/types.ts';
import { TaskDetail } from '../components/TaskDetail.tsx';
import { Board, ViewToggle } from '../components/Board.tsx';
import { GerirQuadro, NovoQuadro } from '../components/GerirQuadro.tsx';
import { fmtHora, tn, useT } from '../i18n/index.ts';
import { comConta, nomeNaTela, temVariasContas } from '../lib/contas.ts';
import { CenaCabecalho } from '../arte/Cena.tsx';
import { Icon } from '../components/Icon.tsx';
import { ErroCartao } from '../components/ErroCartao.tsx';
import { Estado } from '../components/Estado.tsx';

const pref = (k: string, d: string) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const save = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* sem armazenamento */ } };

/**
 * Suas tarefas: a lista local do Ergon ou uma lista/quadro de um aplicativo conectado (Planner, To Do, Asana, Todoist e
 * outros), ligada nos dois sentidos: título, descrição, situação, prazo e responsável chegam de lá, e dar check, mover
 * ou editar aqui muda lá (conexoes/espelho.ts).
 */
export function TarefasView({ onGo }: { onGo: (v: 'conexoes') => void }) {
  const t = useT();
  const boards = useResource<BoardSummary[]>('/api/boards', ['tasks.changed']);
  const ints = useResource<Integration[]>('/api/integrations', ['integrations.changed']);
  const mine = (boards.data ?? []).filter((b) => b.audience === 'user');
  const [boardId, setBoardId] = useState<string | null>(() => pref('ergon.tarefas.board', '') || null);
  useEffect(() => { if (boards.data && (!boardId || !mine.some((b) => b.id === boardId)) && mine.length) setBoardId(mine[0].id); }, [boards.data]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (boardId) save('ergon.tarefas.board', boardId); }, [boardId]);
  const view = useResource<BoardView>(boardId ? `/api/boards/${boardId}` : null, ['tasks.changed']);
  const [mode, setMode] = useState<'kanban' | 'lista'>(() => (pref('ergon.tarefas.view', 'kanban') as 'kanban' | 'lista'));
  // card aberto no endereço (#tarefas?card=…): atualizar a página mantém, o Voltar fecha
  const [openTask, setOpenTask] = useHashParam('card');
  // a busca (Ctrl+K) pode levar a um card de outra lista sua: o endereço diz qual (#tarefas?board=…&card=…)
  const [hashBoard] = useHashParam('board');
  useEffect(() => { if (hashBoard && hashBoard !== boardId && mine.some((b) => b.id === hashBoard)) setBoardId(hashBoard); }, [hashBoard, boards.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const opened = view.data?.tasks.find((t) => t.id === openTask);
  useEffect(() => {
    if (opened && boardId) pushRecent({ kind: 'card', id: opened.id, label: `#${opened.number} ${opened.title}`, where: t('quadro.tarefas.titulo'), href: `#tarefas?board=${boardId}&card=${opened.id}` });
  }, [opened?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const [newTitle, setNewTitle] = useState('');
  const [newDue, setNewDue] = useState('');
  const [err, setErr] = useState<unknown>(null);
  // conta: de qual das contas do aplicativo vem a lista ('' = a principal), quando há mais de uma
  const [picking, setPicking] = useState<{ kind: string; conta: string; lists: Array<{ externalId: string; name: string }> | null; error?: unknown } | null>(null);
  const [syncing, setSyncing] = useState(false);
  // rc.41: criar quadro e organizar o atual (nome e colunas)
  const [novo, setNovo] = useState(false);
  const [gerir, setGerir] = useState(false);
  // "minhas": só os cartões atribuídos a quem está vendo (a escolha fica guardada)
  const [soMinhas, setSoMinhas] = useState(() => pref('ergon.tarefas.minhas', '') === '1');
  const current = mine.find((b) => b.id === boardId);
  const mirror = current?.origin === 'mirror';
  const deTarefas = (ints.data ?? []).filter((i) => i.tasks);
  const connected = deTarefas.filter((i) => i.state === 'connected');
  // a conexão caiu (autorização vencida, desconectada): os quadros ligados a ela continuam na lista, com o aviso
  const grupos = deTarefas.filter((i) => i.state === 'connected' || mine.some((b) => b.origin === 'mirror' && b.source === i.kind));
  const caiu = mirror ? deTarefas.find((i) => i.kind === current?.source && i.state !== 'connected') : undefined;

  const create = async () => {
    if (!boardId) return;
    if (!newTitle.trim()) { setErr(t('quadro.tarefas.escrevaTitulo')); return; }
    setErr(null);
    try { await api.post('/api/tasks', { title: newTitle.trim(), boardId, ...(newDue ? { dueOn: newDue } : {}) }); setNewTitle(''); setNewDue(''); view.reload(); } catch (e) { setErr(e); }
  };
  const move = async (taskId: string, columnId: string) => {
    const card = view.data?.tasks.find((x) => x.id === taskId);
    if (!card || card.column_id === columnId) return;
    try { await api.patch(`/api/tasks/${taskId}`, { columnId, expectedRevision: card.revision }); view.reload(); } catch (e) { setErr(e); }
  };
  const toggle = async (card: TaskCard, completed: boolean) => {
    try { await api.patch(`/api/tasks/${card.id}`, { completed, expectedRevision: card.revision }); view.reload(); } catch (e) { setErr(e); }
  };
  const pick = async (kind: string, conta = '') => {
    setPicking({ kind, conta, lists: null });
    try { const r = await api.get<{ lists: Array<{ externalId: string; name: string }> }>(comConta(`/api/integrations/${kind}/lists`, conta)); setPicking({ kind, conta, lists: r.lists }); }
    catch (e) { setPicking({ kind, conta, lists: [], error: e }); }
  };
  const mirrorList = async (kind: string, listId: string, conta = '') => {
    setErr(null); setSyncing(true);
    try { const r = await api.post<{ boardId: string }>('/api/boards/mirror', { kind, listId, ...(conta ? { conta } : {}) }); setPicking(null); boards.reload(); setBoardId(r.boardId); }
    catch (e) { setErr(e); } finally { setSyncing(false); }
  };
  const sync = async () => {
    if (!boardId) return;
    setSyncing(true); setErr(null);
    try { await api.post(`/api/boards/${boardId}/sync`); boards.reload(); view.reload(); } catch (e) { setErr(e); } finally { setSyncing(false); }
  };

  return (
    <div className="page page--board">
      <header className="page__head cena-cab">
        <h2>{t('quadro.tarefas.titulo')}</h2>
        <p className="muted">{t('quadro.tarefas.sub')}</p>
        <CenaCabecalho tema="tarefas" />
      </header>
      <div className="toolbar">
        <select value={boardId ?? ''} onChange={(e) => { const v = e.target.value; if (v === '#novo') { setNovo(true); return; } if (v.startsWith('+')) { const [k, c] = v.slice(1).split('|'); void pick(k, c ?? ''); } else { setBoardId(v); setOpenTask(null); } }} aria-label={t('quadro.tarefas.lista')}>
          <optgroup label="Ergon">{mine.filter((b) => b.origin === 'native').map((b) => <option key={b.id} value={b.id}>{daSemente(b.name)}</option>)}
            <option value="#novo">{t('quadro.gerir.novoQuadro')}</option></optgroup>
          {grupos.map((i) => (
            <optgroup key={i.kind} label={i.state === 'connected' ? i.name : t('quadro.tarefas.precisaReconectar', { nome: i.name })}>
              {mine.filter((b) => b.source === i.kind).map((b) => <option key={b.id} value={b.id}>{b.name.replace(/^(Planner|To Do) › /, '$1 › ')}</option>)}
              {/* mais de uma conta: a lista nova vem da conta escolhida */}
              {i.state === 'connected' && !temVariasContas(i) && <option value={`+${i.kind}`}>{t('quadro.tarefas.ligarOutra', { app: SOURCE_LABEL[i.kind] ?? i.name })}</option>}
              {temVariasContas(i) && (i.contas ?? []).filter((c) => c.state === 'connected').map((c) => <option key={c.id} value={`+${i.kind}|${c.conta}`}>{t('quadro.tarefas.ligarOutraDaConta', { app: SOURCE_LABEL[i.kind] ?? i.name, conta: nomeNaTela(c, i.name) })}</option>)}
            </optgroup>
          ))}
        </select>
        {current && (
          <span className="topbar__statuswrap">
            {/* quadro do Ergon: nome, colunas e campos; quadro ligado a um aplicativo: só os campos (que ficam no Ergon) */}
            <button className={`btn btn--sm ${gerir ? 'is-on' : ''}`} data-keep-surface onClick={() => setGerir((v) => !v)} aria-expanded={gerir} title={mirror ? t('quadro.gerir.botaoDicaLigado') : t('quadro.gerir.botaoDica')}>
              <Icon name="gear" size={14} /> {mirror ? t('quadro.gerir.botaoLigado') : t('quadro.gerir.botao')}
            </button>
            {gerir && view.data && (
              <GerirQuadro key={current.id} quadro={current} entrada={current.id === mine.find((b) => b.origin === 'native')?.id} columns={view.data.columns} campos={view.data.fields ?? []}
                outros={mine.filter((b) => b.origin === 'native' && b.id !== current.id)}
                onMudou={() => { boards.reload(); view.reload(); }}
                onApagado={(destino) => { setGerir(false); boards.reload(); setBoardId(destino); }}
                onFechar={() => setGerir(false)} />
            )}
          </span>
        )}
        <ViewToggle view={mode} onChange={(v) => { setMode(v); save('ergon.tarefas.view', v); }} />
        <button className={`chip ${soMinhas ? 'chip--on' : ''}`} aria-pressed={soMinhas} title={t('quadro.tarefas.minhasDica')} onClick={() => { setSoMinhas((v) => { save('ergon.tarefas.minhas', v ? '' : '1'); return !v; }); }}>
          <Icon name="users" size={13} /> {t('quadro.tarefas.minhas')}
        </button>
        {/* rc.51: o estado da ligação com o selo do dicionário; a falha vem embaixo, no modelo de erro */}
        {mirror && current && (current.sync_state === 'error'
          ? <span className="quadro__sync" title={t('quadro.tarefas.falhaAoLer', { erro: current.last_error ?? '' })}><Estado e="falhou" /></span> // i18n-ok: código do dicionário de estados
          : <span className="quadro__sync"><Estado e="conectado" /><span className="muted small">{t('quadro.tarefas.ligadaA', { app: SOURCE_LABEL[current.source ?? ''] ?? t('quadro.tarefas.aplicativo'), hora: current.last_synced_at ? fmtHora(current.last_synced_at) : '—' })}</span></span>)}
        {mirror && <button className="btn btn--sm" onClick={sync} disabled={syncing}>{syncing ? t('quadro.tarefas.atualizando') : t('quadro.tarefas.atualizarAgora')}</button>}
        {(
          <form className="row grow" onSubmit={(e) => { e.preventDefault(); void create(); }}>
            <input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder={t('quadro.tarefas.nova')} maxLength={200} aria-label={t('quadro.tarefas.novaAria')} />
            <input type="date" value={newDue} onChange={(e) => setNewDue(e.target.value)} aria-label={t('quadro.tarefas.prazoOpcional')} title={t('quadro.tarefas.prazoOpcional')} className="new-due" />
            <button className="btn btn--primary" type="submit">{t('quadro.tarefas.adicionar')}</button>
          </form>
        )}
      </div>
      {mirror && current?.sync_state === 'error' && (
        <ErroCartao titulo={t('quadro.tarefas.naoLeu', { app: SOURCE_LABEL[current.source ?? ''] ?? t('quadro.tarefas.aplicativo') })} erro={new Error(current.last_error ?? '')}
          acoes={<button className="btn btn--sm" onClick={sync} disabled={syncing}>{syncing ? t('quadro.tarefas.atualizando') : t('quadro.tarefas.atualizarAgora')}</button>} />
      )}
      {caiu && (
        <p className="warn">{t('quadro.tarefas.conexaoCaiu', { nome: caiu.name })} <button className="linkish" onClick={() => onGo('conexoes')}>{t('quadro.tarefas.reconectar')}</button></p>
      )}
      {!connected.length && (
        <p className="hint">{tn('quadro.tarefas.dicaConectar', { link: <button className="linkish" onClick={() => onGo('conexoes')}>{t('quadro.tarefas.conecte')}</button> })}</p>
      )}
      {picking && (
        <section className="card picklist">
          <div className="row"><strong>{t('quadro.tarefas.qualLista', { app: SOURCE_LABEL[picking.kind] ?? picking.kind })}</strong><span className="grow" /><button className="btn btn--sm btn--ghost" onClick={() => setPicking(null)}>{t('quadro.tarefas.fechar')}</button></div>
          {!!picking.error && <ErroCartao titulo={t('quadro.tarefas.listasNaoVieram')} erro={picking.error} />}
          {!picking.lists && <p className="muted">{t('quadro.tarefas.lendoListas')}</p>}
          <div className="row row--wrap">
            {picking.lists?.map((l) => <button key={l.externalId} className="chip" disabled={syncing} onClick={() => mirrorList(picking.kind, l.externalId, picking.conta)}>{l.name}</button>)}
            {picking.lists && !picking.lists.length && !picking.error && <span className="muted">{t('quadro.tarefas.semListas')}</span>}
          </div>
        </section>
      )}
      {!!err && <ErroCartao titulo={t('quadro.erro.naoDeu')} erro={err} />}
      {novo && <NovoQuadro onFechar={() => setNovo(false)} onCriado={(id) => { setNovo(false); boards.reload(); setBoardId(id); setOpenTask(null); }} />}
      {view.data && soMinhas && !view.data.tasks.some((x) => x.card?.mine) && <p className="hint" role="status">{t('quadro.tarefas.nenhumaMinha')}</p>}
      {view.data && (
        <Board columns={view.data.columns} tasks={soMinhas ? view.data.tasks.filter((x) => x.card?.mine) : view.data.tasks} view={mode} editable openId={openTask}
          fields={view.data.fields} members={view.data.members} onOpen={setOpenTask} onMove={move} onToggle={toggle} />
      )}
      {openTask && view.data && (
        <TaskDetail taskId={openTask} columns={view.data.columns} mode={mirror ? 'mirror' : 'user'} source={current?.source} onClose={() => setOpenTask(null)} />
      )}
    </div>
  );
}
