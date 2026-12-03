import { useState } from 'react';
import { useT } from '../i18n/index.ts';
import { api } from '../lib/api.ts';
import { useResource } from '../lib/live.ts';
import type { MarcaComando } from '../lib/types.ts';
import { Icon } from './Icon.tsx';
import { ErroDaConversa } from './ErroDaConversa.tsx';
import { Estado } from './Estado.tsx';
import type { Estado as CodigoEstado } from '../lib/estados.ts';

/*
 * Trabalho contínuo numa conversa ou num card: meta com juiz, repetir até cumprir, checagem periódica, comentar sem
 * interromper e revisão independente. As cinco ações ficam sempre à vista, com uma linha explicando e o aviso de custo;
 * o que está ligado aparece com o botão de parar. Os atalhos digitados (/meta, /goal…) fazem o mesmo.
 */

export type TipoComando = 'meta' | 'repetir' | 'checagem' | 'comentar' | 'revisao';
interface Comando {
  id: string; kind: 'meta' | 'repetir' | 'checagem' | 'revisao'; texto: string; criterio: string | null; intervalo_s: number | null;
  max_rodadas: number; rodadas: number; status: 'ativo' | 'cumprido' | 'esgotado' | 'bloqueado' | 'parado'; nota: string | null; updated_at: string;
  veredito?: 'aprovado' | 'ajustar' | 'refazer' | null; executor_id?: string | null; contexto?: number | null;
}
/** O estado do comando no dicionário de estados (rc.51, ponto 4): ligado é em andamento; sem rodadas, pausado; falta algo, bloqueado. */
const ESTADO_DO_COMANDO: Record<Comando['status'], CodigoEstado> = { ativo: 'andamento', cumprido: 'feito', esgotado: 'pausado', bloqueado: 'bloqueado', parado: 'cancelado' }; // i18n-ok: códigos do dicionário de estados
interface AgenteLista { id: string; name: string; role?: string | null; sector_name?: string | null }
const CONTEXTOS = [0, 10, 25, 50, 100, -1] as const;
const TOM_VEREDITO = { aprovado: 'cmd-ver--ok', ajustar: 'cmd-ver--aviso', refazer: 'cmd-ver--perigo' } as const;

/**
 * A marca de uma mensagem que veio de um comando (rc.50, itens 4 e 7): o comando, a rodada, quem executou e, na revisão,
 * o veredito e "Aplicar correções" (o parecer volta ao autor). Falhou: "Pedir de novo".
 */
export function MarcaDoComando({ marca, conversationId }: { marca: MarcaComando; conversationId: string }) {
  const t = useT();
  const [estado, setEstado] = useState<'livre' | 'indo' | 'ok'>('livre');
  const [err, setErr] = useState<unknown>(null);
  const agir = async (f: () => Promise<unknown>) => { setEstado('indo'); setErr(null); try { await f(); setEstado('ok'); } catch (e) { setErr(e); setEstado('livre'); } };
  return (
    <div className="cmd-marca">
      <Icon name={ICONE[marca.tipo]} size={12} />
      <span>{t(`conversas.comando.nome.${marca.tipo}`)}{marca.rodada && marca.total && marca.tipo !== 'revisao' ? ` ${marca.rodada}/${marca.total}` : ''}{marca.quem ? ` · ${marca.quem}` : ''}</span>
      {marca.veredito && <span className={`badge cmd-ver ${TOM_VEREDITO[marca.veredito]}`}>{t(`conversas.comando.veredito.${marca.veredito}`)}</span>}
      {marca.tipo === 'revisao' && !marca.falhou && marca.veredito !== 'aprovado' && (
        <button type="button" className="btn btn--sm btn--ghost" disabled={estado !== 'livre'} onClick={() => void agir(() => api.post(`/api/comandos/${marca.cmd}/aplicar`))}>
          <Icon name="check" size={12} /> {estado === 'ok' ? t('conversas.comando.correcoesPedidas') : t('conversas.comando.aplicar')}
        </button>
      )}
      {marca.falhou && (
        <button type="button" className="btn btn--sm btn--ghost" disabled={estado !== 'livre'} onClick={() => void agir(() => api.post(`/api/conversations/${conversationId}/comandos`, { tipo: 'revisao' }))}>
          <Icon name="repeat" size={12} /> {t('conversas.comando.deNovo')}
        </button>
      )}
      <ErroDaConversa erro={err} />
    </div>
  );
}

/** Quem executa: "Automático (o meu papel ou a função)" ou um agente, por busca (escala para equipes de mil agentes). */
export function EscolherExecutor({ valor, nomeAtual, onMudar }: { valor: string | null; nomeAtual?: string | null; onMudar: (id: string | null) => void }) {
  const t = useT();
  const [busca, setBusca] = useState('');
  const [escolhido, setAtual] = useState<AgenteLista | null>(null);
  const atual = escolhido ?? (valor && nomeAtual ? { id: valor, name: nomeAtual } : null);
  const q = busca.trim();
  // a busca é no servidor (nome, função ou setor; até 20): nunca um menu com a equipe inteira
  const achados = useResource<AgenteLista[]>(q ? `/api/agentes/busca?q=${encodeURIComponent(q)}` : null, []).data ?? [];
  if (!valor && escolhido) setAtual(null);
  return (
    <div className="cmd-exec">
      <span className="small">{t('conversas.comando.quem')}</span>
      {atual ? (
        <span className="cmd-exec__atual"><b>{atual.name}</b> <button type="button" className="linkish" onClick={() => { setAtual(null); onMudar(null); }}>{t('conversas.comando.automatico')}</button></span>
      ) : (
        <>
          <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder={t('conversas.comando.buscarAgente')} aria-label={t('conversas.comando.buscarAgente')} />
          {!q && <span className="muted small">{t('conversas.comando.automaticoTexto')}</span>}
          {achados.length > 0 && (
            <ul className="cmd-exec__lista" role="listbox" aria-label={t('conversas.comando.quem')}>
              {achados.map((a) => <li key={a.id}><button type="button" className="linkish" role="option" aria-selected={false} onClick={() => { setAtual(a); onMudar(a.id); setBusca(''); }}>{a.name}{a.role ? <span className="muted small"> · {a.role}</span> : null}</button></li>)}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
export interface ResultadoComando { tipo: TipoComando; codigo: 'ligado' | 'parado' | 'nada_a_parar' | 'entregue' | 'sem_trabalho' | 'pedida' }

const TIPOS: TipoComando[] = ['meta', 'repetir', 'checagem', 'comentar', 'revisao'];
const ICONE: Record<TipoComando, string> = { meta: 'flag', repetir: 'repeat', checagem: 'pulse', comentar: 'chat', revisao: 'shield' };
const INTERVALOS = [900, 1800, 3600, 6 * 3600, 86400];
/** os atalhos digitados, na ordem em que a dica mostra (o do Ergon e o original) */
const ATALHOS: Array<{ tipo: TipoComando; nomes: string }> = [
  { tipo: 'meta', nomes: '/meta · /goal' }, { tipo: 'repetir', nomes: '/repetir · /loop' }, { tipo: 'checagem', nomes: '/checagem · /heartbeat' },
  { tipo: 'comentar', nomes: '/comentar · /btw' }, { tipo: 'revisao', nomes: '/revisao · /review' },
];

/** O texto que a tela mostra depois de um comando (na conversa, como dica; no card, como aviso). */
export function useFraseDoComando(): (r: ResultadoComando) => string {
  const t = useT();
  return (r) => (r.codigo === 'ligado' ? t(`conversas.comando.ligado.${r.tipo === 'comentar' || r.tipo === 'revisao' ? 'meta' : r.tipo}`)
    : r.codigo === 'parado' ? t('conversas.comando.parado') : r.codigo === 'nada_a_parar' ? t('conversas.comando.nadaAParar')
    : r.codigo === 'entregue' ? t('conversas.comando.entregue') : r.codigo === 'sem_trabalho' ? t('conversas.comando.semTrabalho') : t('conversas.comando.pedida'));
}

/** Dica ao digitar "/" na conversa: os atalhos, cada um com a sua linha; um clique escreve o começo no campo. */
export function DicaDeAtalhos({ onEscolher }: { onEscolher: (inicio: string) => void }) {
  const t = useT();
  return (
    <div className="cmd-dica" role="list" aria-label={t('conversas.comando.atalhos')}>
      {ATALHOS.map((a) => (
        <button key={a.tipo} type="button" role="listitem" className="cmd-dica__item" onClick={() => onEscolher(`${a.nomes.split(' · ')[0]} `)}>
          <Icon name={ICONE[a.tipo]} size={13} /> <b>{a.nomes}</b> <span className="muted">{t(`conversas.comando.linha.${a.tipo}`)}</span>
        </button>
      ))}
    </div>
  );
}

function rotuloIntervalo(t: ReturnType<typeof useT>, s: number): string {
  return s % 86400 === 0 ? t('conversas.comando.cadaDias', { n: s / 86400 }) : s % 3600 === 0 ? t('conversas.comando.cadaHoras', { n: s / 3600 }) : t('conversas.comando.cadaMinutos', { n: Math.round(s / 60) });
}

/**
 * As ações e o que está ligado. `postUrl`: a rota de comandos da conversa ou do card (null = a conversa ainda não existe:
 * `garantir` cria e devolve a rota). `listaUrl`: de onde vem a lista.
 */
export function ComandosBar({ postUrl, garantir, listaUrl, compacto, onFeito }: {
  postUrl: string | null; garantir?: () => Promise<string>; listaUrl: string | null; compacto?: boolean; onFeito?: (frase: string) => void;
}) {
  const t = useT();
  const frase = useFraseDoComando();
  const lista = useResource<{ comandos: Comando[] }>(listaUrl, ['comandos.changed', 'runs.changed']);
  const [aberto, setAberto] = useState<TipoComando | null>(null);
  const [texto, setTexto] = useState('');
  const [criterio, setCriterio] = useState('');
  const [intervalo, setIntervalo] = useState(1800);
  const [max, setMax] = useState('');
  const [executorId, setExecutorId] = useState<string | null>(null);
  const [contexto, setContexto] = useState<number | null>(null);
  const [avisar, setAvisar] = useState<'novidade' | 'sempre'>('novidade');
  const [conselho, setConselho] = useState(false);
  const [alvoRev, setAlvoRev] = useState<'ultima' | 'conversa'>('ultima');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const ativos = (lista.data?.comandos ?? []).filter((c) => c.status === 'ativo');
  const emCard = !!(postUrl ?? listaUrl ?? '').includes('task');
  const recentes = (lista.data?.comandos ?? []).filter((c) => c.status !== 'ativo').slice(0, 3);

  const enviar = async () => {
    setBusy(true); setErr(null);
    try {
      const url = postUrl ?? (garantir ? await garantir() : null);
      if (!url) return;
      const corpo: Record<string, unknown> = { tipo: aberto, texto: texto.trim() };
      if (aberto === 'repetir' || aberto === 'checagem') corpo.intervaloS = intervalo;
      if (aberto === 'repetir' && criterio.trim()) corpo.criterio = criterio.trim();
      if (max.trim() && Number(max) > 0 && aberto !== 'comentar' && aberto !== 'revisao') corpo.max = Math.min(50, Math.round(Number(max)));
      if (aberto === 'repetir' || aberto === 'checagem' || aberto === 'revisao') {
        if (conselho && aberto === 'revisao') corpo.conselho = true; else if (executorId) corpo.executorId = executorId;
        if (contexto !== null) corpo.contexto = contexto;
      }
      if (aberto === 'checagem') corpo.avisar = avisar;
      if (aberto === 'revisao' && !emCard) corpo.alvo = { tipo: alvoRev };
      const r = await api.post<ResultadoComando>(url, corpo);
      const f = frase(r);
      setAviso(f); onFeito?.(f);
      setAberto(null); setTexto(''); setCriterio(''); setMax(''); setExecutorId(null); setContexto(null); setConselho(false);
      lista.reload();
    } catch (e) { setErr(e); } finally { setBusy(false); }
  };
  const parar = async (id: string) => {
    setErr(null);
    try { await api.del(`/api/comandos/${id}`); lista.reload(); } catch (e) { setErr(e); }
  };
  const precisaTexto = aberto === 'meta' || aberto === 'repetir' || aberto === 'checagem' || aberto === 'comentar';

  return (
    <section className={`cmd-bar${compacto ? ' cmd-bar--compacto' : ''}`} aria-label={t('conversas.comando.titulo')}>
      {ativos.length > 0 && (
        <ul className="cmd-bar__ativos">
          {ativos.map((c) => (
            <li key={c.id} className="cmd-bar__ativo">
              <Icon name={ICONE[c.kind]} size={13} />
              <span><b>{t(`conversas.comando.nome.${c.kind}`)}</b> {c.texto !== '—' && c.texto}
                <span className="muted small"> · {c.intervalo_s ? `${rotuloIntervalo(t, c.intervalo_s)} · ` : ''}{t('conversas.comando.rodadas', { feitas: c.rodadas, max: c.max_rodadas })}
                  {c.nota === 'nada_a_relatar' ? ` · ${t('conversas.comando.nadaARelatar')}` : c.nota && c.kind !== 'revisao' && c.nota !== 'sem_juiz' ? ` · ${c.nota}` : ''}</span></span>
              <button type="button" className="btn btn--sm btn--ghost" onClick={() => void parar(c.id)}><Icon name="stop" size={12} /> {t('conversas.comando.parar')}</button>
            </li>
          ))}
        </ul>
      )}
      {recentes.length > 0 && !compacto && (
        <ul className="cmd-bar__recentes">
          {recentes.map((c) => (
            <li key={c.id} className="muted small">
              <Icon name={ICONE[c.kind]} size={12} /> {t(`conversas.comando.nome.${c.kind}`)} <Estado e={ESTADO_DO_COMANDO[c.status] ?? ESTADO_DO_COMANDO.cumprido} />
              {c.nota === 'sem_juiz' ? ` — ${t('conversas.comando.semJuiz')}` : c.nota === 'nada_a_relatar' ? ` — ${t('conversas.comando.nadaARelatar')}` : c.nota && c.kind !== 'revisao' ? ` — ${c.nota}` : ''}
              {c.kind === 'revisao' && c.veredito && <span className={`badge cmd-ver ${TOM_VEREDITO[c.veredito]}`}>{t(`conversas.comando.veredito.${c.veredito}`)}</span>}
              {c.kind === 'revisao' && c.status === 'cumprido' && c.nota && (
                <details className="cmd-bar__parecer"><summary>{t('conversas.comando.verParecer')}</summary><p className="cmd-bar__parecer-txt">{c.nota.split('\n').slice(1).join('\n')}</p>
                  {c.veredito !== 'aprovado' && <button type="button" className="btn btn--sm btn--ghost" onClick={() => void api.post(`/api/comandos/${c.id}/aplicar`).then(() => setAviso(t('conversas.comando.correcoesPedidas'))).catch((e: unknown) => setErr(e))}>{t('conversas.comando.aplicar')}</button>}
                </details>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="cmd-bar__acoes" role="group" aria-label={t('conversas.comando.acoes')}>
        {TIPOS.map((k) => (
          <button key={k} type="button" className={`btn btn--sm${aberto === k ? ' btn--primary' : ' btn--ghost'}`} aria-expanded={aberto === k}
            title={t(`conversas.comando.linha.${k}`)} onClick={() => { setAberto(aberto === k ? null : k); setErr(null); }}>
            <Icon name={ICONE[k]} size={13} /> {t(`conversas.comando.nome.${k}`)}
          </button>
        ))}
      </div>
      {aberto && (
        <form className="cmd-bar__form" onSubmit={(e) => { e.preventDefault(); void enviar(); }}>
          <p className="small">{t(`conversas.comando.linha.${aberto}`)}</p>
          <p className="hint warn small">{t(`conversas.comando.custo.${aberto}`)}</p>
          <input value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={4000} autoFocus required={precisaTexto}
            placeholder={t(`conversas.comando.campo.${aberto}`)} aria-label={t(`conversas.comando.campo.${aberto}`)} />
          {(aberto === 'repetir' || aberto === 'checagem') && (
            <label className="row small">{t('conversas.comando.intervalo')}
              <select value={intervalo} onChange={(e) => setIntervalo(Number(e.target.value))}>
                {INTERVALOS.map((s) => <option key={s} value={s}>{rotuloIntervalo(t, s)}</option>)}
              </select>
            </label>
          )}
          {aberto === 'repetir' && (
            <input value={criterio} onChange={(e) => setCriterio(e.target.value)} maxLength={2000}
              placeholder={t('conversas.comando.campo.criterio')} aria-label={t('conversas.comando.campo.criterio')} />
          )}
          {(aberto === 'meta' || aberto === 'repetir' || aberto === 'checagem') && (
            <label className="row small">{t('conversas.comando.maxRodadas')}
              <input type="number" min={1} max={50} value={max} onChange={(e) => setMax(e.target.value)} placeholder={t(`conversas.comando.maxPadrao.${aberto}`)} className="cmd-bar__num" />
            </label>
          )}
          {(aberto === 'repetir' || aberto === 'checagem' || aberto === 'revisao') && (
            <fieldset className="cmd-bar__mais">
              {aberto === 'revisao' && (
                <>
                  {!emCard && (
                    <label className="row small">{t('conversas.comando.alvo')}
                      <select value={alvoRev} onChange={(e) => setAlvoRev(e.target.value as 'ultima' | 'conversa')}>
                        <option value="ultima">{t('conversas.comando.alvoUltima')}</option>
                        <option value="conversa">{t('conversas.comando.alvoConversa')}</option>
                      </select>
                    </label>
                  )}
                  <label className="row small"><input type="checkbox" checked={conselho} onChange={(e) => setConselho(e.target.checked)} /> {t('conversas.comando.conselho')}</label>
                </>
              )}
              {!(aberto === 'revisao' && conselho) && <EscolherExecutor valor={executorId} onMudar={setExecutorId} />}
              <label className="row small">{t('conversas.comando.contexto')}
                <select value={contexto === null ? '' : String(contexto)} onChange={(e) => setContexto(e.target.value === '' ? null : Number(e.target.value))}>
                  <option value="">{t('conversas.comando.contextoPadrao')}</option>
                  {CONTEXTOS.map((n) => <option key={n} value={n}>{n === 0 ? t('conversas.comando.soAlvo') : n < 0 ? t('conversas.comando.tudo') : t('conversas.comando.ultimas', { n })}</option>)}
                </select>
              </label>
              {aberto === 'checagem' && (
                <label className="row small">{t('conversas.comando.avisar')}
                  <select value={avisar} onChange={(e) => setAvisar(e.target.value as 'novidade' | 'sempre')}>
                    <option value="novidade">{t('conversas.comando.avisarNovidade')}</option>
                    {/* i18n-ok: o valor é o código que o servidor recebe */}
                    <option value="sempre">{t('conversas.comando.avisarSempre')}</option>
                  </select>
                </label>
              )}
            </fieldset>
          )}
          <div className="row">
            <button className="btn btn--sm btn--primary" aria-busy={busy}>{busy ? t('conversas.comando.enviando') : t(`conversas.comando.confirmar.${aberto}`)}</button>
            <button type="button" className="btn btn--sm btn--ghost" onClick={() => setAberto(null)}>{t('conversas.comando.fechar')}</button>
          </div>
        </form>
      )}
      {aviso && !onFeito && <p className="ok small" role="status">{aviso}</p>}
      <ErroDaConversa erro={err} />
    </section>
  );
}
