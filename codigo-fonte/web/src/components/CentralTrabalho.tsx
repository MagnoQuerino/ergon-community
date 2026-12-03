import { Suspense, lazy, useRef, useState, type ComponentType } from 'react';
import { api } from '../lib/api.ts';
import { cloudOn, elapsed, OPS_URL, type AmbientOps, type Distribution, type OpsCategory, type OpsItem } from '../lib/ambient.ts';
import { useResource } from '../lib/live.ts';
import { openCard, openConversation } from '../lib/open.ts';
import { useSurface } from '../lib/surface.ts';
import { AgentAvatar } from './AgentAvatar.tsx';
import { Icon } from './Icon.tsx';
import { DecisionsPanel } from './DecisionsPanel.tsx';
import { ErroCartao } from './ErroCartao.tsx';
import { Estado } from './Estado.tsx';
import type { Estado as CodigoDoEstado } from '../lib/estados.ts';
import type { Decisions } from '../lib/types.ts';
import { fmtHora, fmtNumero, useT, type Chave } from '../i18n/index.ts';

/** Ala da nuvem (cliente do Ergon World): só aparece no workspace ligado ao World. */
const nuvemMod = Object.values(import.meta.glob<{ default: ComponentType }>('../views/world/AlaNuvem.tsx'))[0];
const AlaNuvem = nuvemMod ? lazy(nuvemMod) : null;

export type CentralSection = 'trabalho' | 'espera' | 'voce' | 'entregas';
const SECTION_LABEL = { trabalho: 'cidade.central.secao.trabalho', espera: 'cidade.central.secao.espera', voce: 'cidade.central.secao.voce', entregas: 'cidade.central.secao.entregas' } as const satisfies Record<CentralSection, Chave>;
const SECTION_TITLE = { trabalho: 'cidade.central.secaoDica.trabalho', espera: 'cidade.central.secaoDica.espera', voce: 'cidade.central.secaoDica.voce', entregas: 'cidade.central.secaoDica.entregas' } as const satisfies Record<CentralSection, Chave>;

/**
 * Central de Trabalho: o que a equipe está fazendo, o que espera e por quê, o que precisa de você e o que ficou
 * pronto — a mesma leitura das placas da cidade, em lista (teclado e leitor de tela). Cada linha abre o card de
 * sempre, onde estão priorizar, responder, parar e cancelar. Nada aqui executa trabalho por conta própria.
 */
export function CentralTrabalho({ ops, error, section, onSection, onClose, onBoard, onFiles, embedded }: {
  ops: AmbientOps | null; error: string | null; section: CentralSection; onSection: (s: CentralSection) => void;
  onClose?: () => void; onBoard: () => void; onFiles: () => void; embedded?: boolean;
}) {
  const t = useT();
  const ref = useRef<HTMLElement>(null);
  useSurface(ref, { onClose: () => onClose?.(), active: !embedded && !!onClose, autoFocus: !embedded });

  return (
    <aside ref={ref} className={`central ${embedded ? 'central--embedded' : ''}`} aria-labelledby="central-titulo">
      <header className="central__head">
        <h2 id="central-titulo" className="central__title"><Icon name="layers" size={17} /> {t('cidade.central.titulo')}</h2>
        {onClose && <button className="icon-btn" onClick={onClose} aria-label={t('cidade.central.fechar')} title={t('geral.comum.fechar')}><Icon name="x" /></button>}
      </header>
      <nav className="central__tabs" role="tablist" aria-label={t('cidade.central.partes')}>
        {(Object.keys(SECTION_LABEL) as CentralSection[]).map((k) => (
          <button key={k} role="tab" aria-selected={section === k} className={`central__tab ${section === k ? 'is-on' : ''}`} onClick={() => onSection(k)} title={t(SECTION_TITLE[k])}>
            {t(SECTION_LABEL[k])}{ops ? <span className="central__n">{countOf(ops, k)}</span> : null}
          </button>
        ))}
      </nav>
      <div className="central__body" role="tabpanel" aria-label={t(SECTION_TITLE[section])}>
        {!ops ? (error ? <ErroCartao titulo={t('cidade.central.erroTitulo')} erro={error} />
          : <p className="muted">{t('cidade.central.lendo')}</p>) : <>
          {error && <p className="hint warn" role="status">{t('cidade.central.semAtualizacao', { erro: error, hora: fmtHora(ops.at) })}</p>}
          {section === 'trabalho' && <Trabalho ops={ops} onBoard={onBoard} />}
          {section === 'espera' && <Espera ops={ops} />}
          {section === 'voce' && <Voce ops={ops} />}
          {section === 'entregas' && <Entregas ops={ops} onFiles={onFiles} />}
        </>}
      </div>
    </aside>
  );
}

function countOf(o: AmbientOps, k: CentralSection): number {
  if (k === 'trabalho') return o.totals.ativo;
  if (k === 'espera') return o.totals.pronto + o.totals.bloqueado + o.totals.impedido + o.totals.falhou;
  if (k === 'voce') return o.decisions.total;
  return o.deliveries.total;
}

/** Postos de trabalho: um por vaga, até 12; acima disso, o número. */
function Postos({ busy, limit }: { busy: number; limit: number | null }) {
  const t = useT();
  const shown = limit !== null && limit <= 12;
  return (
    <div className="postos">
      <div className="postos__txt">
        <b>{limit === null ? t('cidade.central.postos.emAndamento', { n: busy }) : t('cidade.central.postos.ocupadas', { ocupadas: fmtNumero(busy), limite: fmtNumero(limit) })}</b>
        <span className="muted small">{limit === null ? t('cidade.central.postos.aquiSemTeto') : t('cidade.central.postos.aqui')}</span>
      </div>
      {shown && (
        <div className="postos__pips" aria-hidden="true">
          {Array.from({ length: limit! }, (_, i) => <span key={i} className={`posto ${i < busy ? 'posto--on' : ''}`} />)}
        </div>
      )}
    </div>
  );
}

/** rc.51 (padronização): cada lista com a palavra do dicionário de estados (lib/estados.ts). */
const ESTADO_DA_LISTA: Record<OpsCategory, CodigoDoEstado> = {
  ativo: 'andamento', pronto: 'fila', bloqueado: 'bloqueado', precisa_de_voce: 'voce', impedido: 'pausado', falhou: 'falhou', // i18n-ok: códigos
};
function Sub({ cat, rotulo, n }: { cat: OpsCategory; rotulo: string; n?: number }) {
  return <h3 className="central__sub central__sub--estado"><Estado e={ESTADO_DA_LISTA[cat]} /><span>{rotulo}</span>{n !== undefined && <span className="muted">{n}</span>}</h3>;
}

/** Uma linha: o retrato vem no próprio item (o agente leve do servidor), sem a lista da equipe. */
function Linha({ it }: { it: OpsItem }) {
  const t = useT();
  const ag = it.agent;
  const go = () => { if (it.taskId) openCard(it.taskId); else if (it.actions.includes('conversa') && it.agentId) openConversation(it.agentId, null); };
  const clickable = !!it.taskId || it.actions.includes('conversa');
  const body = (
    <>
      {ag ? <AgentAvatar agent={ag} size={30} /> : <span className="avatar avatar--sm" aria-hidden="true">?</span>}
      <span className="op-row__txt">
        <span className="op-row__title" title={it.title}>{it.number ? <span className="muted">#{it.number} </span> : null}{it.title}</span>
        <span className="op-row__why">{it.reason}{it.since ? <span className="muted"> · {elapsed(it.since)}</span> : null}</span>
        {(it.priority || it.simulated) && (
          <span className="op-row__tags">
            {it.priority && <span className="badge">{t('cidade.central.prioridade')}</span>}
            {it.simulated && <span className="badge badge--warn">{t('cidade.central.semIa')}</span>}
          </span>
        )}
      </span>
    </>
  );
  return clickable
    ? <li><button className="op-row" onClick={go} title={it.taskId ? t('cidade.central.abrirCard') : t('cidade.central.abrirConversa')}>{body}</button></li>
    : <li><div className="op-row op-row--static">{body}</div></li>;
}

/** Lista de uma categoria, com "ver mais" (pede a página seguinte ao servidor; os totais não mudam). */
function Lista({ ops, cat, empty, fora }: { ops: AmbientOps; cat: OpsCategory; empty?: string; fora?: ReadonlySet<string> }) {
  const t = useT();
  const [extra, setExtra] = useState<OpsItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  const todos = [...ops.items[cat], ...extra.filter((x) => !ops.items[cat].some((y) => y.key === x.key))];
  const left = ops.totals[cat] - todos.length;
  // fora: os que já aparecem noutro lugar da mesma tela (os cards de "Aguardando você", acima)
  const items = fora ? todos.filter((x) => !x.taskId || !fora.has(x.taskId)) : todos;
  const more = async () => {
    setBusy(true); setErr(null);
    try { const r = await api.get<AmbientOps>(`${OPS_URL}?category=${cat}&offset=${todos.length}&limit=50`); setExtra((e) => [...e, ...r.items[cat]]); }
    catch (e) { setErr(e); } finally { setBusy(false); }
  };
  if (!ops.totals[cat] || (!items.length && left <= 0)) return empty ? <p className="muted small">{empty}</p> : null;
  return (
    <>
      <ul className="op-list">{items.map((it) => <Linha key={it.key} it={it} />)}</ul>
      {left > 0 && <button className="link" disabled={busy} onClick={() => void more()}>{busy ? t('geral.comum.carregando') : t('cidade.central.verMais', { n: left })}</button>}
      {!!err && <ErroCartao titulo={t('cidade.central.maisErro')} erro={err} onTentarDeNovo={() => void more()} />}
    </>
  );
}

function Trabalho({ ops, onBoard }: { ops: AmbientOps; onBoard: () => void }) {
  const t = useT();
  return (
    <>
      <Postos busy={ops.local.busy} limit={ops.local.limit} />
      {ops.local.mode === 'simulated' && <p className="hint">{t('cidade.central.semIaAviso')}</p>}
      {ops.local.conversations > 0 && <p className="muted small">{t('cidade.central.conversas', { n: ops.local.conversations })}</p>}
      <Sub cat="ativo" rotulo={t('cidade.central.emAndamento')} />
      <Lista ops={ops} cat="ativo" empty={t('cidade.central.nadaEmExecucao')} />
      <Nuvem />
      <p className="central__foot"><button className="link" onClick={onBoard}>{t('cidade.central.abrirQuadro')}</button><br />{t('cidade.central.quantosAoMesmoTempo')}</p>
    </>
  );
}

/**
 * Ala da nuvem: com o Ergon World configurado, a leitura dos Jobs do workspace ligado; sem ele, o posto aparece
 * coberto com lona — está lá, reservado, mas sem uso nesta versão (nada para clicar, nada prometido).
 */
function Nuvem() {
  const t = useT();
  const d = useResource<Distribution>('/api/distribution', []);
  if (!d.data) return null;
  if (cloudOn(d.data) && AlaNuvem) return <Suspense fallback={null}><AlaNuvem /></Suspense>;
  return (
    <div className="nuvem-coberta" aria-label={t('cidade.central.nuvemAria')}>
      <span className="nuvem-coberta__lona" aria-hidden="true" />
      <span className="nuvem-coberta__txt"><b>{t('cidade.central.nuvem')}</b><span className="muted small">{t('cidade.central.nuvemTexto')}</span></span>
    </div>
  );
}

function Espera({ ops }: { ops: AmbientOps }) {
  const t = useT();
  const nada = !ops.totals.pronto && !ops.totals.bloqueado && !ops.totals.impedido && !ops.totals.falhou;
  return (
    <>
      {nada && <p className="muted small">{t('cidade.central.nadaEsperando')}</p>}
      {ops.totals.pronto > 0 && <>
        <Sub cat="pronto" /* i18n-ok: a categoria da API, não é texto */ rotulo={t('cidade.central.prontos')} n={ops.totals.pronto} />
        <p className="muted small">{t('cidade.central.prontosExplica')}</p>
        <Lista ops={ops} cat="pronto" /* i18n-ok: a categoria da API, não é texto */ />
      </>}
      {ops.totals.bloqueado > 0 && <><Sub cat="bloqueado" rotulo={t('cidade.central.esperandoOutro')} n={ops.totals.bloqueado} /><Lista ops={ops} cat="bloqueado" /></>}
      {ops.totals.impedido > 0 && <><Sub cat="impedido" rotulo={t('cidade.central.parados')} n={ops.totals.impedido} /><Lista ops={ops} cat="impedido" /></>}
      {/* i18n-ok: a categoria da API (cat="falhou"), não é texto */}
      {ops.totals.falhou > 0 && <><Sub cat="falhou" rotulo={t('cidade.central.falharam')} n={ops.totals.falhou} /><Lista ops={ops} cat="falhou" /></>}
    </>
  );
}

/**
 * "Você" (rc.51, padronização, ponto 10): a mesma central de "Aguardando você" (filtro por tipo, agrupada por trabalho), e
 * embaixo os trabalhos parados esperando você que ela não mostra (uma conversa que espera resposta, um card sem pedido).
 */
function Voce({ ops }: { ops: AmbientOps }) {
  const t = useT();
  const dec = useResource<Decisions>('/api/decisions', ['proposals.changed', 'runs.changed', 'rules.changed', 'tasks.changed']);
  const naCentral = new Set(dec.data?.cards.map((c) => c.id) ?? []);
  const lidos = ops.items.precisa_de_voce;
  const sobra = lidos.filter((x) => !x.taskId || !naCentral.has(x.taskId)).length + Math.max(0, ops.totals.precisa_de_voce - lidos.length);
  return (
    <>
      <DecisionsPanel inline />
      {sobra > 0 && <>
        <Sub cat="precisa_de_voce" rotulo={t('cidade.central.paradosEsperandoVoce')} />
        <Lista ops={ops} cat="precisa_de_voce" fora={naCentral} />
      </>}
    </>
  );
}

function Entregas({ ops, onFiles }: { ops: AmbientOps; onFiles: () => void }) {
  const t = useT();
  const d = ops.deliveries;
  return (
    <>
      <p className="muted small">{t('cidade.central.concluidos', { n: d.days, total: fmtNumero(d.total) })}</p>
      {!d.items.length ? <p className="muted small">{t('cidade.central.nenhumaEntrega', { n: d.days })}</p> : (
        <ul className="op-list">
          {d.items.map((e) => (
            <li key={e.taskId}>
              <button className="op-row" onClick={() => openCard(e.taskId)} title={t('cidade.central.abrirEntrega')}>
                <span className="op-row__ico" aria-hidden="true"><Icon name={e.deliverables ? 'folder' : 'check'} size={16} /></span>
                <span className="op-row__txt">
                  <span className="op-row__title" title={e.title}><span className="muted">#{e.number} </span>{e.title}</span>
                  <span className="op-row__why">{e.by === 'human' ? t('cidade.central.porVoce') : e.by === 'external' ? t('cidade.central.noOutroApp') : e.agentName ? t('cidade.central.entreguePor', { nome: e.agentName }) : t('cidade.central.entregue')}
                    {` · ${e.deliverables ? t('cidade.central.arquivos', { n: e.deliverables }) : t('cidade.central.respostaNoCard')}`}<span className="muted"> · {elapsed(e.completedAt)}</span></span>
                  {e.simulated && <span className="op-row__tags"><span className="badge badge--warn">{t('cidade.central.semIa')}</span></span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {d.total > d.items.length && <p className="muted small">{t('cidade.central.maisRecentes', { n: d.items.length })}</p>}
      <p className="central__foot"><button className="link" onClick={onFiles}>{t('cidade.central.todosArquivos')}</button></p>
    </>
  );
}
