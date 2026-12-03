import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { nomeDaConstrucao } from '../world/buildings.ts';
import { daSemente } from '../i18n/sementes.ts';
import { fmtNumero, useT } from '../i18n/index.ts';
import { api, errMsg, type ApiError } from '../lib/api.ts';
import { useResource } from '../lib/live.ts';
import { useSurface } from '../lib/surface.ts';
import { beginDrag, useDragging, type DropTarget } from '../lib/dragMove.ts';
import { teamUrl, useAgentList, useGroupPages, type Placement, type TeamAgent, type TeamSector, type TeamStructure, type TeamSummary } from '../lib/teamData.ts';
import type { AppState } from '../lib/types.ts';
import { AgentFigure } from '../components/AgentFigure.tsx';
import { useCorDoAgente, varsDaCor } from '../lib/cores-agentes.ts';
import { Icon } from '../components/Icon.tsx';
import { ErroCartao } from '../components/ErroCartao.tsx';
import { Estado } from '../components/Estado.tsx';
import { estadoDe } from '../lib/estados.ts';
import { MoveTray, type Pick } from '../components/MoveTray.tsx';
import { NewAgentDialog } from '../components/NewAgentDialog.tsx';
import { DistributionDialog } from '../components/DistributionDialog.tsx';
import { NewGroupDialog } from '../components/NewGroupDialog.tsx';
import { VirtualGrid } from '../components/VirtualGrid.tsx';
import { cardClick } from '../lib/cardClick.ts';
import { tipoComum } from '../lib/team.ts';
import { CenaCabecalho } from '../arte/Cena.tsx';

const CARD_H = 132; const CARD_MIN = 280;
type Mode = 'setor' | 'estrutura';
type Open = { kind: 'sector'; key: string; name: string } | { kind: 'structure'; id: string; name: string } | null;
interface Toast { text: string; tone?: 'error'; actions?: Array<{ label: string; run: () => void }> }
type MoveDest = { kind: 'sector'; key: string; name: string } | { kind: 'structure'; id: string; name: string };

const MODE_KEY = 'ergon.equipe.modo';
const readMode = (): Mode => { try { return localStorage.getItem(MODE_KEY) === 'estrutura' ? 'estrutura' : 'setor'; } catch { return 'setor'; } };

/**
 * Equipe: os personagens da cidade, por setor (o que fazem) ou por estrutura (onde moram). Clicar abre o perfil;
 * arrastar pelo boneco muda de setor ou de construção, e "Mover para…" faz o mesmo sem arrastar. Tudo vem por partes
 * do servidor (docs/EQUIPE_VISUAL.md): grupos recolhidos mostram uma amostra e a contagem; abrir um grupo, ou buscar,
 * carrega os membros conforme a rolagem, e só os visíveis viram elementos na página.
 */
/** onOpen leva a linha leve de quem foi clicado: a janela abre já com o cabeçalho, e o perfil completo chega por baixo */
type OpenAgent = (id: string, tab?: 'conversa' | 'perfil', lite?: TeamAgent) => void;
// as mudanças (reativar, voltar ao tema, criar) chegam pelo aviso agents.changed: listas, contagens e o /api/state se acertam sozinhos
export function AgentesView({ state, onOpen }: { state: AppState; onOpen: OpenAgent }) {
  const t = useT();
  const scope = state.workspace.id;
  const summary = useResource<TeamSummary>('/api/team/summary', ['agents.changed', 'city.changed']).data;
  const [mode, setMode] = useState<Mode>(readMode);
  const [q, setQ] = useState(''); const [dq, setDq] = useState('');
  useEffect(() => { const t = setTimeout(() => setDq(q.trim()), 220); return () => clearTimeout(t); }, [q]);
  const [open, setOpen] = useState<Open>(null);
  const [creating, setCreating] = useState(false);
  // setor ou construção nova direto aqui (sem passar pela Cidade nem pedir à coordenação)
  const [newGroup, setNewGroup] = useState<'sector' | 'structure' | null>(null);
  const [tray, setTray] = useState<{ agent: TeamAgent; tab: 'sector' | 'structure' } | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [pending, setPending] = useState<Set<string>>(() => new Set());
  const [menu, setMenu] = useState(false);
  const [distrib, setDistrib] = useState(false);
  useEffect(() => { try { localStorage.setItem(MODE_KEY, mode); } catch { /* sem armazenamento: só não lembra */ } }, [mode]);
  useEffect(() => { setOpen(null); setQ(''); }, [scope]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), toast.actions?.length ? 10000 : 6000); return () => clearTimeout(t); }, [toast]);

  // a mesma operação para arrastar, "Mover para…", "Adicionar andar e mover" e Desfazer
  const busy = useRef(new Set<string>());
  const move = useCallback(async (a: TeamAgent, dest: MoveDest, opts: { addFloor?: boolean; expect?: { sectorKey?: string; structureId?: string }; undo?: boolean } = {}) => {
    if (busy.current.has(a.id)) return; // um movimento por vez para o mesmo agente
    busy.current.add(a.id); setPending(new Set(busy.current));
    const body = dest.kind === 'sector' ? { sectorKey: dest.key } : { structureId: dest.id };
    try {
      const r = await api.post<{ from: Placement; to: Placement; changed: boolean; grew: boolean }>(`/api/agents/${a.id}/move`, {
        ...body, ...(opts.addFloor ? { addFloor: true } : {}),
        expect: opts.expect ?? (dest.kind === 'sector' ? { sectorKey: a.sector_key } : { structureId: a.building_id ?? undefined }),
      });
      if (!r.changed) return;
      const back: MoveDest = dest.kind === 'sector' ? { kind: 'sector', key: r.from.sectorKey, name: r.from.sectorName } : { kind: 'structure', id: r.from.structureId ?? '', name: r.from.structureName ?? '' };
      const now = { ...a, sector_key: r.to.sectorKey, sector_name: r.to.sectorName, building_id: r.to.structureId, building_name: r.to.structureName };
      const text = opts.undo
        ? (dest.kind === 'sector' ? t('equipe.mover.desfeitoSetor', { nome: a.name, setor: r.to.sectorName }) : t('equipe.mover.desfeitoLugar', { nome: a.name, lugar: r.to.structureName ?? '' }))
        : dest.kind === 'sector' ? t('equipe.mover.setor', { nome: a.name, setor: dest.name })
          : t(r.grew ? 'equipe.mover.lugarComAndar' : 'equipe.mover.lugar', { nome: a.name, lugar: dest.name });
      setToast({ text, actions: opts.undo || !back.name ? [] : [{ label: t('equipe.desfazer'), run: () => { setToast(null); void move(now, back, { undo: true, expect: dest.kind === 'sector' ? { sectorKey: r.to.sectorKey } : { structureId: r.to.structureId ?? undefined } }); } }] });
    } catch (e) {
      const code = (e as ApiError).code;
      if (code === 'structure_full' && dest.kind === 'structure') {
        setToast({ text: t('equipe.mover.cheia', { lugar: dest.name }), tone: 'error', actions: [
          { label: t('equipe.mover.adicionarAndar'), run: () => { setToast(null); void move(a, dest, { ...opts, addFloor: true }); } },
          { label: t('equipe.mover.escolherOutra'), run: () => { setToast(null); setTray({ agent: a, tab: 'structure' }); } },
        ] });
      } else setToast({ text: errMsg(e), tone: 'error' });
    } finally { busy.current.delete(a.id); setPending(new Set(busy.current)); }
  }, []);

  const onDrop = useCallback((a: TeamAgent, t: DropTarget) => {
    if (t.kind === 'sector') void move(a, { kind: 'sector', key: t.id, name: t.name });
    else if (t.kind === 'structure') void move(a, { kind: 'structure', id: t.id, name: t.name });
  }, [move]);
  const drag = useCallback((e: React.PointerEvent<HTMLElement>, a: TeamAgent) => beginDrag(e, a, {
    onDrop, onTray: (x) => setTray({ agent: x, tab: 'structure' }), disabled: busy.current.has(a.id),
    onRefuse: (x, why) => setToast({ text: t('equipe.mover.recusado', { nome: x.name, motivo: why }), tone: 'error' }),
  }), [onDrop]);
  const pickFromTray = (p: Pick) => {
    const a = tray?.agent; setTray(null); if (!a) return;
    void move(a, p.kind === 'sector' ? { kind: 'sector', key: p.key, name: p.name } : { kind: 'structure', id: p.id, name: p.name }, p.kind === 'structure' && p.addFloor ? { addFloor: true } : {});
  };
  const card = (a: TeamAgent, extra?: ReactNode) => <AgentCard key={a.id} a={a} pending={pending.has(a.id)} onOpen={onOpen} onDrag={drag} onMove={(x, tab) => setTray({ agent: x, tab })} extra={extra} />;
  const reactivate = async (a: TeamAgent) => {
    try { await api.post(`/api/agents/${a.id}/reactivate`); setToast({ text: t('equipe.reativado', { nome: a.name }) }); } catch (err) { setToast({ text: errMsg(err), tone: 'error' }); }
  };

  // a contagem do /api/state já está na tela desde o início; a da Equipe chega por baixo
  const total = summary?.agents.active ?? state.team.active;
  return (
    <div className="page equipe">
      <header className="equipe__head">
        <div>
          <h2>{t('equipe.titulo')}</h2>
          <p className="muted">{t('equipe.contagem', { n: total })} · {mode === 'setor' ? t('equipe.subtituloSetor') : t('equipe.subtituloLugar')}</p>
        </div>
        <CenaCabecalho tema="equipe" />
        <div className="equipe__actions">
          <div className="equipe__more">
              <button className="icon-btn" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu((v) => !v)} aria-label={t('equipe.maisAcoes')} title={t('equipe.maisAcoes')}><Icon name="dots" /></button>
              {menu && <MoreMenu themed={(summary?.themed ?? 0) > 0} onClose={() => setMenu(false)} onDistribute={() => { setMenu(false); setDistrib(true); }} onRestore={async () => {
                setMenu(false);
                try {
                  const r = await api.post<{ restored: string[]; skipped: string[] }>('/api/team/restore-theme');
                  setToast({ text: r.skipped.length ? t('equipe.tema.voltaram', { nomes: r.restored.join(', ') || t('equipe.tema.nenhum'), ficaram: r.skipped.join('; ') }) : t('equipe.tema.restaurado') });
                } catch (e) { setToast({ text: errMsg(e), tone: 'error' }); }
              }} />}
          </div>
          <button className="btn" onClick={() => setNewGroup(mode === 'setor' ? 'sector' : 'structure')}>
            <Icon name={mode === 'setor' ? 'layers' : 'temple'} size={15} /> {mode === 'setor' ? t('equipe.novoSetor') : t('equipe.novaConstrucao')}
          </button>
          <button className="btn btn--primary" onClick={() => setCreating(true)}><Icon name="plus" size={15} /> {t('equipe.novoAgente')}</button>
        </div>
      </header>

      <div className="equipe__bar">
        <div className="seg" role="tablist" aria-label={t('equipe.apresentacao')}>
          <button role="tab" aria-selected={mode === 'setor'} className={`seg__btn ${mode === 'setor' ? 'seg__btn--on is-on' : ''}`} onClick={() => { setMode('setor'); setOpen(null); }}><Icon name="layers" size={14} /> {t('equipe.porSetor')}</button>
          <button role="tab" aria-selected={mode === 'estrutura'} className={`seg__btn ${mode === 'estrutura' ? 'seg__btn--on is-on' : ''}`} onClick={() => { setMode('estrutura'); setOpen(null); }}><Icon name="temple" size={14} /> {t('equipe.porEstrutura')}</button>
        </div>
        <label className="equipe__search"><Icon name="search" size={14} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('equipe.buscarDica')} aria-label={t('equipe.buscarNaEquipe')} />
          {q && <button className="icon-btn" onClick={() => setQ('')} aria-label={t('equipe.limparBusca')}><Icon name="x" size={13} /></button>}
        </label>
        <span className="muted small equipe__tip">{t('equipe.dicaArraste')}</span>
      </div>

      {dq ? (
        <MemberList title={t('equipe.resultados', { busca: dq })} filter={{ q: dq, status: 'all' }} scope={scope} card={(a) => card(a)} empty={t('equipe.ninguemEncontrado')} />
      ) : open ? (
        <section className="equipe__open" data-drop-kind={open.kind} data-drop-id={open.kind === 'sector' ? open.key : open.id} data-drop-name={open.name}>
          <button className="linkish equipe__back" onClick={() => setOpen(null)}><span className="flip"><Icon name="chevron" size={13} /></span> {open.kind === 'sector' ? t('equipe.todosSetores') : t('equipe.todasConstrucoes')}</button>
          <MemberList title={open.name} filter={open.kind === 'sector' ? { sector: open.key } : { structure: open.id }} scope={scope} card={(a) => card(a)}
            empty={open.kind === 'sector' ? t('equipe.vazioSetor') : t('equipe.vazioLugar')} />
        </section>
      ) : mode === 'setor' ? (
        <SectorGroups scope={scope} card={(a) => card(a)} onOpenGroup={setOpen} />
      ) : (
        <StructureGroups scope={scope} card={(a) => card(a)} onOpenGroup={setOpen} onToast={setToast} />
      )}

      {!dq && !open && (summary?.agents.archived ?? 0) > 0 && (
        <details className="equipe__off">
          <summary className="muted">{t('equipe.desativados', { n: summary!.agents.archived })}</summary>
          <MemberList title="" filter={{ status: 'archived' }} scope={scope} empty={t('equipe.ninguemDesativado')}
            card={(a) => card(a, <button className="btn btn--sm" onClick={(e) => { e.stopPropagation(); void reactivate(a); }}><Icon name="undo" size={13} /> {t('equipe.reativar')}</button>)} />
        </details>
      )}

      <p className="equipe__foot muted small">
        <span>{mode === 'setor' ? t('equipe.rodapeSetor') : t('equipe.rodapeLugar')}</span>
        <span>{t('equipe.rodapeClique')}</span>
      </p>

      <DragLayer sectors={mode === 'setor' ? state.sectors : []} />
      {toast && (
        <div className={`equipe__toast ${toast.tone === 'error' ? 'equipe__toast--error' : ''}`} role="status">
          <span>{toast.text}</span>
          {toast.actions?.map((x) => <button key={x.label} className="linkish" onClick={x.run}>{x.label}</button>)}
          <button className="icon-btn" onClick={() => setToast(null)} aria-label={t('equipe.fecharAviso')}><Icon name="x" size={13} /></button>
        </div>
      )}
      {creating && <NewAgentDialog onClose={() => setCreating(false)} onCreated={(r) => {
        setCreating(false);
        setToast({ text: r.sectorReason ? t('equipe.criado.agenteComMotivo', { nome: r.name, setor: r.sector, motivo: r.sectorReason }) : t('equipe.criado.agente', { nome: r.name, setor: r.sector }), actions: [{ label: t('equipe.abrirPerfil'), run: () => { setToast(null); onOpen(r.id, 'perfil'); } }] });
      }} />}
      {newGroup && <NewGroupDialog kind={newGroup} onClose={() => setNewGroup(null)} onCreated={(g) => {
        setNewGroup(null); setQ('');
        setToast({ text: g.kind === 'sector' ? t('equipe.criado.setor', { nome: g.name }) : t('equipe.criado.construcao', { nome: g.name }),
          actions: [{ label: t('equipe.abrir'), run: () => { setToast(null); setOpen(g); } }] });
      }} />}
      {tray && <MoveTray agent={tray.agent} initial={tray.tab} title={t('equipe.moverAgentePara', { nome: tray.agent.name })} onPick={pickFromTray} onClose={() => setTray(null)} />}
      {distrib && <DistributionDialog onClose={() => setDistrib(false)} onApplied={(r) => {
        setDistrib(false);
        setToast({ text: t('equipe.distribuidos', { n: r.moved }), actions: [{ label: t('equipe.desfazer'), run: async () => {
          setToast(null);
          try { const u = await api.post<{ moved: number }>(`/api/team/distribution/undo/${r.batchId}`); setToast({ text: t('equipe.distribuicaoDesfeita', { n: u.moved }) }); }
          catch (e) { setToast({ text: errMsg(e), tone: 'error' }); }
        } }] });
      }} />}
    </div>
  );
}

function MoreMenu({ themed, onClose, onRestore, onDistribute }: { themed: boolean; onClose: () => void; onRestore: () => void; onDistribute: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useSurface(ref, { onClose, outside: true });
  const t = useT();
  return (
    <div ref={ref} className="equipe__menu" role="menu">
      <button role="menuitem" onClick={onDistribute}><Icon name="layers" size={14} /> {t('equipe.menu.distribuir')}</button>
      {themed && <button role="menuitem" onClick={onRestore}><Icon name="palette" size={14} /> {t('equipe.menu.voltarGregos')}</button>}
    </div>
  );
}

/** Membros de um grupo, de uma busca ou os desativados: por partes, com a grade virtualizada. */
function MemberList({ title, filter, scope, card, empty }: { title: string; filter: { q?: string; sector?: string; structure?: string; status?: 'active' | 'archived' | 'all' }; scope: string; card: (a: TeamAgent) => ReactNode; empty: string }) {
  const t = useT();
  const list = useAgentList(filter, scope);
  return (
    <div className="members">
      {title && <h3 className="members__title">{title} <span className="muted">· {list.ready ? fmtNumero(list.total) : '…'}</span></h3>}
      {list.error && <ErroCartao titulo={t('equipe.erro.lista')} erro={list.error} acoes={<button className="btn btn--sm" onClick={list.reload}>{t('equipe.tentarDeNovo')}</button>} />}
      {list.ready && <VirtualGrid items={list.items} hasMore={!!list.next} onNeedMore={list.more} rowHeight={CARD_H} minColWidth={CARD_MIN} render={card} keyOf={(a) => a.id} label={title || t('equipe.agentes')} empty={<p className="hint">{empty}</p>} />}
    </div>
  );
}

function Pager({ page, label }: { page: { prev: null | (() => void); next: null | (() => void) }; label: string }) {
  const t = useT();
  if (!page.prev && !page.next) return null;
  return (
    <div className="equipe__pager">
      <button className="btn btn--sm btn--ghost" onClick={() => page.prev?.()} hidden={!page.prev}><span className="flip"><Icon name="chevron" size={13} /></span> {t('equipe.anteriores')}</button>
      <span className="muted small">{label}</span>
      <button className="btn btn--sm btn--ghost" onClick={() => page.next?.()} hidden={!page.next}>{t('equipe.proximos')} <Icon name="chevron" size={13} /></button>
    </div>
  );
}

/** Por setor: um recipiente por setor (com amostra e contagem), que também recebe agentes arrastados. */
function SectorGroups({ scope, card, onOpenGroup }: { scope: string; card: (a: TeamAgent) => ReactNode; onOpenGroup: (o: Open) => void }) {
  const t = useT();
  const g = useGroupPages<TeamSector>((c) => teamUrl.sectors('', c, 24), scope);
  if (g.error) return <ErroCartao titulo={t('equipe.erro.grupos')} erro={g.error} acoes={<button className="btn btn--sm" onClick={g.reload}>{t('equipe.tentarDeNovo')}</button>} />;
  if (!g.data) return <div className="groups groups--loading" aria-busy="true" />;
  return (
    <>
      <div className="groups">
        {g.data.items.map((s) => (
          <section key={s.key} className="group" data-drop-kind="sector" data-drop-id={s.key} data-drop-name={s.name} aria-label={t('equipe.setorAria', { nome: daSemente(s.name) })}>
            {/* o cabeçalho do setor abre o setor inteiro (antes, só o "Ver todos" pequeno, e só quando não cabia todo mundo) */}
            <header className="group__head card-click" onClick={cardClick(() => onOpenGroup({ kind: 'sector', key: s.key, name: s.name }))}>
              <h3><button type="button" className="card-open" onClick={() => onOpenGroup({ kind: 'sector', key: s.key, name: s.name })} aria-label={t('equipe.abrirSetor', { nome: daSemente(s.name) })}>{daSemente(s.name)}</button></h3><span className="muted">{fmtNumero(s.count)}</span>
            </header>
            <div className="group__cards">
              {s.sample.map(card)}
              {!s.count && <p className="group__empty hint">{t('equipe.vazioGrupo')}</p>}
            </div>
            {s.count > s.sample.length && <button className="linkish group__all" onClick={() => onOpenGroup({ kind: 'sector', key: s.key, name: s.name })}>{t('equipe.verTodos', { n: s.count })}</button>}
            {s.description && <p className="group__desc muted small">{daSemente(s.description)}</p>}
          </section>
        ))}
      </div>
      <Pager page={g} label={t('equipe.totalSetores', { n: g.data.total })} />
    </>
  );
}

/** Por estrutura: cada construção com ocupação, os moradores (amostra) e os lugares livres; com espaço para subir, "Andar". */
function StructureGroups({ scope, card, onOpenGroup, onToast }: { scope: string; card: (a: TeamAgent) => ReactNode; onOpenGroup: (o: Open) => void; onToast: (t: Toast) => void }) {
  const t = useT();
  const g = useGroupPages<TeamStructure>((c) => teamUrl.structures({}, c, 24), scope);
  const [adding, setAdding] = useState<string | null>(null);
  const addFloor = async (b: TeamStructure) => {
    if (adding) return; setAdding(b.id);
    try { await api.post(`/api/structures/${b.id}/floors`); onToast({ text: t('equipe.andarNovo', { nome: b.name }) }); g.reload(); }
    catch (e) { onToast({ text: errMsg(e), tone: 'error' }); } finally { setAdding(null); }
  };
  if (g.error) return <ErroCartao titulo={t('equipe.erro.grupos')} erro={g.error} acoes={<button className="btn btn--sm" onClick={g.reload}>{t('equipe.tentarDeNovo')}</button>} />;
  if (!g.data) return <div className="groups groups--loading" aria-busy="true" />;
  return (
    <>
      <div className="groups">
        {g.data.items.map((b) => (
          <section key={b.id} className={`building ${b.free === 0 ? 'building--full' : ''}`} data-drop-kind="structure" data-drop-id={b.id} data-drop-name={b.name} aria-label={t('equipe.construcaoAria', { n: b.slots, nome: b.name, ocupados: b.active })}>
            <header className="building__head card-click" onClick={cardClick(() => onOpenGroup({ kind: 'structure', id: b.id, name: b.name }))}>
              <span className="building__icon"><Icon name="temple" size={18} /></span>
              <div><h3><button type="button" className="card-open" onClick={() => onOpenGroup({ kind: 'structure', id: b.id, name: b.name })} aria-label={t('equipe.abrirLugar', { nome: b.name })}>{b.name}</button></h3><span className="muted small">{t('equipe.ocupacao', { n: b.slots, ocupados: b.active, tipo: tipoComum(b.kind, b.kind_name) })}</span></div>
            </header>
            <div className="building__people">
              {b.sample.map(card)}
              {b.free > 0 && <div className="building__free" aria-hidden="true"><Icon name="plus" size={14} /><span>{t('equipe.livres', { n: b.free })}</span></div>}
            </div>
            <footer className="building__foot">
              <span className={`small ${b.free === 0 ? 'building__full' : 'muted'}`}>{b.free === 0 ? t('equipe.cheia') : t('equipe.recebeAgentes')}</span>
              {b.active > b.sample.length && <button className="linkish" onClick={() => onOpenGroup({ kind: 'structure', id: b.id, name: b.name })}>{t('equipe.verTodos', { n: b.active })}</button>}
              {b.can_grow && <button className="btn btn--sm btn--ghost" onClick={() => void addFloor(b)} aria-busy={adding === b.id}><Icon name="plus" size={13} /> {adding === b.id ? t('equipe.subindo') : t('equipe.andar')}</button>}
            </footer>
          </section>
        ))}
      </div>
      <Pager page={g} label={t('equipe.totalConstrucoes', { n: g.data.total })} />
    </>
  );
}

/** Card de um agente: o boneco (alça de arraste), nome (abre o perfil), papel e endereço; menu com "Mover para…". */
function AgentCard({ a, pending, onOpen, onDrag, onMove, extra }: {
  a: TeamAgent; pending: boolean; onOpen: OpenAgent;
  onDrag: (e: React.PointerEvent<HTMLElement>, a: TeamAgent) => void; onMove: (a: TeamAgent, tab: 'sector' | 'structure') => void; extra?: ReactNode;
}) {
  const t = useT();
  const [menu, setMenu] = useState(false);
  const open = () => onOpen(a.id, 'perfil', a);
  return (
    // o card inteiro é a alça de arraste (menos o menu e os botões de ação); um clique continua abrindo o perfil
    <article className={`tcard ${a.status !== 'active' ? 'tcard--off' : ''} ${pending ? 'is-pending' : ''}`} aria-busy={pending}
      title={pending ? t('equipe.card.movendoDica') : t('equipe.card.dica')}
      onPointerDown={(e) => { if (!(e.target as HTMLElement).closest('.tcard__menu, [role="menu"], button:not(.tcard__name)')) onDrag(e, a); }}
      onClick={cardClick(open)}>
      <FiguraDoCard agent={a} />
      <div className="tcard__body">
        <button className="tcard__name" onClick={open} aria-label={t('equipe.card.abrirPerfilDe', { nome: a.name })}>{a.name}</button>
        <span className="tcard__role">{daSemente(a.role)}</span>
        <span className="tcard__sector">{daSemente(a.sector_name)}</span>
        {a.coordinator && <span className="tcard__meta"><Icon name="lock" size={12} /> {t('equipe.card.cargoFixo')}</span>}
        <span className="tcard__meta"><Icon name="pin" size={12} /> {a.building_name ? nomeDaConstrucao(a.building_name) : '—'}</span>
        {/* rc.51 (padronização): o estado em uma palavra do dicionário (lib/estados.ts) */}
        {pending ? <span className="badge">{t('equipe.card.movendo')}</span> : a.status !== 'active' ? <Estado e="desligado" /> : estadoDe('agente', a.run_status) ? <Estado e={estadoDe('agente', a.run_status)!} /> : null}
        {a.status !== 'active' && a.deactivation_note && <span className="muted small">{a.deactivation_note}</span>}
        {extra}
      </div>
      <div className="tcard__menu">
        <button className="icon-btn" aria-haspopup="menu" aria-expanded={menu} aria-label={t('equipe.card.acoesDe', { nome: a.name })} onClick={() => setMenu((v) => !v)}><Icon name="dots" size={16} /></button>
        {menu && <CardMenu onClose={() => setMenu(false)} items={[
          { label: t('equipe.abrirPerfil'), icon: 'users', run: open },
          ...(a.status === 'active' ? [{ label: t('equipe.card.moverConstrucao'), icon: 'temple', run: () => onMove(a, 'structure') }] : []),
          ...(!a.coordinator ? [{ label: t('equipe.card.mudarSetor'), icon: 'layers', run: () => onMove(a, 'sector') }] : []),
        ]} />}
      </div>
    </article>
  );
}

function CardMenu({ items, onClose }: { items: Array<{ label: string; icon: string; run: () => void }>; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useSurface(ref, { onClose, outside: true });
  useEffect(() => { ref.current?.querySelector<HTMLButtonElement>('button')?.focus(); }, []);
  const key = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const bs = [...(ref.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])]; const i = bs.indexOf(document.activeElement as HTMLButtonElement);
    bs[(i + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length]?.focus();
  };
  return (
    <div ref={ref} className="tcard__menulist" role="menu" onKeyDown={key}>
      {items.map((x) => <button key={x.label} role="menuitem" onClick={() => { onClose(); x.run(); }}><Icon name={x.icon} size={14} /> {x.label}</button>)}
    </div>
  );
}

/** Fantasma do arraste e a bandeja "Mover para…" (soltar nela abre a escolha do destino, inclusive os não carregados). */
/** Durante o arraste: o boneco seguindo o ponteiro e, embaixo, uma faixa larga para soltar — com os setores à mão (por
 * setor) e "outro destino" para o que não está na tela. */
function DragLayer({ sectors }: { sectors: Array<{ key: string; name: string }> }) {
  const t = useT();
  const a = useDragging();
  if (!a) return null;
  return (
    <>
      <div id="drag-ghost" className="drag-ghost" aria-hidden="true">
        <AgentFigure agent={a} />
        <span><b>{a.name}</b><small id="drag-ghost-hint">{t('equipe.arraste.solte')}</small></span>
      </div>
      <div className="drag-tray" data-drop-kind="tray" data-drop-id="" data-drop-name={t('equipe.moverPara')} role="note">
        <span className="drag-tray__hint"><Icon name="search" size={15} /> {t('equipe.arraste.bandeja')}</span>
        {sectors.length > 0 && (
          <span className="drag-tray__chips">
            {sectors.map((s) => <span key={s.key} className="drag-tray__chip" data-drop-kind="sector" data-drop-id={s.key} data-drop-name={s.name}>{daSemente(s.name)}</span>)}
          </span>
        )}
      </div>
    </>
  );
}

/** O boneco no card da equipe, na moldura com a cor do agente (a mesma borda do avatar nas outras telas). */
function FiguraDoCard({ agent }: { agent: TeamAgent }) {
  const cor = useCorDoAgente(agent.id, agent.name);
  return <span className={`tcard__fig${cor ? ' tcard__fig--cor' : ''}`} style={varsDaCor(cor)} title={agent.name}><AgentFigure agent={agent} /></span>;
}
