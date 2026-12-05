// Capilaridade (rc.55): levar qualquer conteúdo do órgão para onde a conversa está. O botão Compartilhar (com alguém,
// para um lugar ou para discussão num tópico novo), o cartão que aparece na mensagem (abre ali mesmo; vivo enquanto o
// original existe) e o "Em discussão em". O servidor monta o cartão e recusa o que não se compartilha.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { fmtBytes, fmtDataHora, t as traduz, useT } from '../i18n/index.ts';
import { api, requestId } from '../lib/api.ts';
import { useResource } from '../lib/live.ts';
import { openCard, openConversation, openSala } from '../lib/open.ts';
import { useSurface } from '../lib/surface.ts';
import { haQuantoTempo, WORK_LABEL } from '../lib/work.ts';
import { Icon } from './Icon.tsx';
import { Markdown } from './Markdown.tsx';
import { ErroDaConversa } from './ErroDaConversa.tsx';
import { CAMPOS_DE_DATA, ESTADOS_DO_CARTAO, ICONE_DO_CARTAO, TIPOS_DO_CARTAO, quemVaiVer, rotuloDoCampo, type AlvoCartao, type CartaoTela, type DestinoCartao } from '../lib/compartilhar-tela.ts';

export type { AlvoCartao, CartaoTela } from '../lib/compartilhar-tela.ts';

const tx = (t: unknown) => t as (k: string, v?: Record<string, unknown>) => string;

// ------------------------------------------------------------------------------------------------ o cartão na mensagem
/** O cartão compartilhado numa mensagem: o resumo; no clique, o conteúdo inteiro ali mesmo. */
export function CartaoCompartilhado({ c, messageId, onMudou }: { c: CartaoTela; messageId: string; onMudou?: () => void }) {
  const t = useT();
  const [aberto, setAberto] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  const tipo = tx(t)(`conversas.compartilhado.tipo.${c.tipo}`);
  const estado = rotuloDoEstado(c);
  if (c.retirado) return <div className="ccard ccard--retirado"><Icon name={ICONE_DO_CARTAO[c.tipo]} size={14} /><span>{t('conversas.compartilhado.retirado', { tipo })}</span></div>;
  const retirar = async () => { setErr(null); try { await api.del(`/api/compartilhar/${messageId}`); onMudou?.(); } catch (e) { setErr(e); } };
  const abrir = destinoDoOriginal(c);
  return (
    <div className={`ccard ccard--${c.tipo} ${aberto ? 'is-open' : ''} ${c.sumiu ? 'ccard--sumiu' : ''}`}>
      <button type="button" className="ccard__cab" aria-expanded={aberto} onClick={() => setAberto((x) => !x)}>
        <span className="ccard__icone" aria-hidden="true"><Icon name={ICONE_DO_CARTAO[c.tipo]} size={16} /></span>
        <span className="ccard__txt"><small>{tipo}</small><b>{c.titulo}</b></span>
        {estado && <span className={`ccard__estado ccard__estado--${c.estado}`}>{estado}</span>}
        <Icon name={aberto ? 'chevron-up' : 'chevron'} size={14} />
      </button>
      {(c.sumiu || c.vivo) && <small className="ccard__vida muted">{c.sumiu ? t('conversas.compartilhado.sumiu') : t('conversas.compartilhado.atualizado', { quando: haQuantoTempo(c.at) })}</small>}
      {aberto && (
        <div className="ccard__corpo">
          {!!c.campos.length && <dl className="ccard__campos">{c.campos.filter((f) => !(f.k === 'prioridade' && f.v === '0')).map((f) => <div key={f.k}><dt>{rotuloDoCampo(f.k, tx(t))}</dt><dd>{valorDoCampo(f.k, f.v, tx(t))}</dd></div>)}</dl>}
          {c.corpo && <Markdown text={c.corpo} className="ccard__texto" />}
          {!!c.itens?.length && <ul className="ccard__itens">{c.itens.map((i, k) => <li key={k} className={i.f ? 'is-feito' : ''}><Icon name={i.f ? 'check' : 'dots'} size={12} />{i.t}</li>)}</ul>}
          {!!c.mensagens?.length && (
            <ol className="ccard__msgs">
              {c.mensagens.map((m, k) => (
                <li key={k}><b>{m.autor}</b><time className="muted small">{fmtDataHora(m.em)}</time>
                  {m.agente ? <Markdown text={m.texto} className="msg__body" /> : <p className="msg__body">{m.texto}</p>}
                  {!!m.anexos?.length && <span className="muted small">{m.anexos.join(' · ')}</span>}</li>
              ))}
            </ol>
          )}
          <span className="ccard__acoes">
            {abrir && <button type="button" className="btn btn--sm btn--ghost" onClick={abrir}><Icon name="chevron-right" size={13} /> {t('conversas.compartilhado.abrir')}</button>}
            {c.tipo === 'documento' && c.aqui && <a className="btn btn--sm btn--ghost" href={`/api/artifacts/${c.ref}/download`} target="_blank" rel="noreferrer"><Icon name="download" size={13} /> {t('conversas.compartilhado.baixar')}</a>}
            {c.meu && <button type="button" className="btn btn--sm btn--ghost" onClick={() => void retirar()}><Icon name="x" size={13} /> {t('conversas.compartilhado.retirar')}</button>}
          </span>
          <ErroDaConversa erro={err} />
        </div>
      )}
    </div>
  );
}

/** "2 pessoas · 1 agente" (sem a parte que for zero). */
function contagem(pessoas: number, agentes: number): string {
  return [pessoas ? traduz('conversas.compartilhar.pessoasN', { n: pessoas }) : '', agentes ? traduz('conversas.compartilhar.agentesN', { n: agentes }) : ''].filter(Boolean).join(' · ');
}

function rotuloDoEstado(c: CartaoTela): string | null {
  if (!c.estado) return null;
  if (c.tipo === 'tarefa' && c.estado in WORK_LABEL) return WORK_LABEL[c.estado as keyof typeof WORK_LABEL];
  return (ESTADOS_DO_CARTAO as readonly string[]).includes(c.estado) ? tx(traduz)(`conversas.compartilhado.estado.${c.estado}`) : null;
}

function valorDoCampo(k: string, v: string, t: (k: string) => string): string {
  if (CAMPOS_DE_DATA.includes(k) && Number.isFinite(Date.parse(v))) return fmtDataHora(v);
  if (k === 'tamanho' && Number.isFinite(Number(v))) return fmtBytes(Number(v));
  if (k === 'coordena') return t('conversas.compartilhado.sim');
  return v;
}

/** Abrir o original, quando ele está aqui (o card, a conversa das mensagens, a sala da decisão). */
function destinoDoOriginal(c: CartaoTela): (() => void) | null {
  if (!c.aqui || c.sumiu) return null;
  if (c.tipo === 'tarefa' || c.tipo === 'entrega') return () => openCard(c.ref);
  if ((c.tipo === 'decisao' || c.tipo === 'mensagens') && c.origem?.conversa) return () => openSala(c.origem!.conversa, c.tipo === 'decisao' ? c.ref : null);
  return null;
}

/** A proposta de ajuste de rotina de um agente (rc.55): quem é dono da rotina aplica, uma vez. */
export function AjusteNaSala({ salaId, messageId, a, onMudou }: { salaId: string; messageId: string; a: { rotina: string; nome: string; texto: string; aplicadoEm: string | null; aqui: boolean }; onMudou: () => void }) {
  const t = useT();
  const [err, setErr] = useState<unknown>(null);
  return (
    <div className="ccard ccard--ajuste">
      <div className="ccard__cab"><span className="ccard__icone" aria-hidden="true"><Icon name="k-ajuste" size={16} /></span>
        <span className="ccard__txt"><small>{t('conversas.compartilhado.ajuste.titulo', { nome: a.nome })}</small><b>{a.texto}</b></span></div>
      {a.aplicadoEm ? <small className="ccard__vida muted"><Icon name="check" size={12} /> {t('conversas.compartilhado.ajuste.aplicado')}</small> : a.aqui && (
        <span className="ccard__acoes"><button type="button" className="btn btn--sm btn--primary" onClick={async () => { setErr(null); try { await api.post(`/api/salas/${salaId}/mensagens/${messageId}/ajuste`, { aplicar: true }); onMudou(); } catch (e) { setErr(e); } }}>
          <Icon name="check" size={13} /> {t('conversas.compartilhado.ajuste.aplicar')}</button></span>
      )}
      <ErroDaConversa erro={err} />
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ o botão e o diálogo
type Modo = 'alguem' | 'lugar' | 'discussao';

/** O botão Compartilhar: com alguém (direto numa conversa particular), para um lugar, ou para discussão (tópico novo). */
export function BotaoCompartilhar({ alvo, discutir, className = 'btn btn--sm btn--ghost', pequeno }: { alvo: AlvoCartao; discutir?: boolean; className?: string; pequeno?: boolean }) {
  const t = useT();
  const [menu, setMenu] = useState(false);
  const [modo, setModo] = useState<Modo | null>(null);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!menu) return;
    const fora = (e: PointerEvent) => { if (!(e.target instanceof Node && ref.current?.contains(e.target))) setMenu(false); };
    window.addEventListener('pointerdown', fora);
    return () => window.removeEventListener('pointerdown', fora);
  }, [menu]);
  const escolher = (m: Modo) => { setMenu(false); setModo(m); };
  return (
    // o clique aqui (e no diálogo) não abre o cartão em volta
    <span className="ccomp" ref={ref} onClick={(e) => e.stopPropagation()}>
      <button type="button" className={className} aria-expanded={menu} onClick={() => setMenu((x) => !x)} title={t('conversas.compartilhar.botao')}>
        <Icon name="share" size={pequeno ? 12 : 14} /> {t('conversas.compartilhar.botao')}
      </button>
      {menu && (
        <span className="convs__menu-list ccomp__menu" role="menu">
          <button type="button" role="menuitem" onClick={() => escolher('alguem')}><Icon name="users" size={13} /> {t('conversas.compartilhar.comAlguem')}</button>
          <button type="button" role="menuitem" onClick={() => escolher('lugar')}><Icon name="share" size={13} /> {t('conversas.compartilhar.paraLugar')}</button>
          {discutir && <button type="button" role="menuitem" onClick={() => escolher('discussao')}><Icon name="chat" size={13} /> {t('conversas.compartilhar.discutir')}</button>}
        </span>
      )}
      {modo && <CompartilharDialogo alvo={alvo} modo={modo} onClose={() => setModo(null)} />}
    </span>
  );
}

interface Destinos {
  salas: Array<{ id: string; nome: string; pessoas: number; agentes: number; topicos: Array<{ id: string; nome: string; privado: boolean; pessoas: number; agentes: number }> }>;
  particulares: Array<{ id: string; com: { chave: string; nome: string } }>;
  pessoas: Array<{ chave: string; nome: string }>;
  conversas: Array<{ id: string; nome: string; agentId: string; agente: string }>;
  agentes: Array<{ id: string; nome: string; papel: string }>;
  particular: boolean;
}

/** Para onde vai: a escolha, um comentário, quem vai ver e o conteúdo como vai aparecer. */
export function CompartilharDialogo({ alvo: pedido0, modo, onClose, onFeito }: { alvo: AlvoCartao; modo: Modo; onClose: () => void; onFeito?: () => void }) {
  const t = useT();
  // as mensagens saem da conversa delas (o servidor confere que você a lê)
  const alvo: AlvoCartao = pedido0.tipo === 'mensagens' && !pedido0.conversa ? { ...pedido0, conversa: pedido0.ref } : pedido0;
  const ref = useRef<HTMLFormElement>(null);
  useSurface(ref, { onClose, modal: true, outside: true });
  const d = useResource<Destinos>('/api/compartilhar/destinos', []);
  const [previa, setPrevia] = useState<CartaoTela | null>(null);
  const [err, setErr] = useState<unknown>(null);
  const [destino, setDestino] = useState<DestinoCartao | null>(null);
  const [nomeTopico, setNomeTopico] = useState('');
  const [comentario, setComentario] = useState('');
  const [indo, setIndo] = useState(false);
  const [q, setQ] = useState('');
  const pedido = useRef(requestId());
  useEffect(() => {
    let vivo = true;
    api.post<CartaoTela>('/api/compartilhar/previa', { alvo }).then((c) => { if (vivo) { setPrevia({ ...c, at: c.em, meu: false, vivo: false, aqui: false }); setNomeTopico((n) => n || c.titulo.slice(0, 80)); } }).catch((e: unknown) => { if (vivo) setErr(e); });
    return () => { vivo = false; };
  }, [alvo.tipo, alvo.ref, (alvo.ids ?? []).join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const dados = d.data;
  const filtro = (s: string) => !q.trim() || s.toLowerCase().includes(q.trim().toLowerCase());
  const final: DestinoCartao | null = destino?.tipo === 'topico' ? { ...destino, nome: nomeTopico.trim() || undefined } : destino;
  const quem = useMemo(() => (final && dados ? quemVaiVer(final, dados) : null), [final, dados]);
  const pronto = !!final && !!previa && !indo && !(final.tipo === 'topico' && !final.nome);
  const mandar = async () => {
    if (!pronto || !final) return;
    setIndo(true); setErr(null);
    try {
      const r = await api.post<{ messageId: string; conversa: string; sala: boolean }>('/api/compartilhar', { alvo, destino: final, ...(comentario.trim() ? { comentario: comentario.trim() } : {}), clientRequestId: pedido.current });
      onFeito?.(); onClose();
      if (r.sala) openSala(r.conversa, r.messageId);
      else openConversation(final.tipo === 'agente' ? final.agentId : dados?.conversas.find((c) => c.id === r.conversa)?.agentId ?? null, r.conversa);
    } catch (e) { setErr(e); setIndo(false); }
  };
  const on = (x: DestinoCartao) => JSON.stringify(x) === JSON.stringify(destino);
  const opcao = (x: DestinoCartao, conteudo: ReactNode, key: string) => (
    <button key={key} type="button" role="radio" aria-checked={on(x)} className={`ccomp__opcao ${on(x) ? 'is-on' : ''}`} onClick={() => setDestino(x)}>{conteudo}</button>
  );
  const titulo = modo === 'alguem' ? t('conversas.compartilhar.comAlguem') : modo === 'discussao' ? t('conversas.compartilhar.discutir') : t('conversas.compartilhar.paraLugar');
  const pessoas = (dados?.pessoas ?? []).filter((p) => filtro(p.nome));
  return (
    <div className="awin-back">
      <form ref={ref} className="awin sala-dialogo ccomp__dialogo" role="dialog" aria-modal="true" aria-label={titulo} onSubmit={(e) => { e.preventDefault(); void mandar(); }}>
        <header className="sala-dialogo__head"><b>{titulo}</b><button type="button" className="icon-btn" onClick={onClose} aria-label={t('conversas.sala.criar.cancelar')}><Icon name="x" /></button></header>
        {previa && <div className="ccomp__previa"><CartaoCompartilhado c={previa} messageId="" /></div>}
        {!dados && !d.error && <p className="muted small">{t('conversas.sala.carregando')}</p>}
        {dados && modo !== 'discussao' && <input className="ccomp__busca" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('conversas.compartilhar.buscar')} aria-label={t('conversas.compartilhar.buscar')} />}
        {dados && (
          <div className="ccomp__lista" role="radiogroup" aria-label={titulo}>
            {modo === 'alguem' && (dados.particular
              ? (pessoas.length ? pessoas.map((p) => opcao({ tipo: 'particular', chave: p.chave }, <><Icon name="users" size={14} /><b>{p.nome}</b></>, p.chave)) : <p className="muted small">{t('conversas.compartilhar.ninguem')}</p>)
              : <p className="muted small">{t('conversas.compartilhar.particularDesligada')}</p>)}
            {modo === 'discussao' && (dados.salas.length ? dados.salas.map((s) => opcao({ tipo: 'topico', sala: s.id, visibilidade: 'compartilhado' }, <><Icon name="users" size={14} /><b>{s.nome}</b><small className="muted">{contagem(s.pessoas, s.agentes)}</small></>, s.id))
              : <p className="muted small">{t('conversas.compartilhar.semSalas')}</p>)}
            {modo === 'lugar' && <>
              {dados.salas.filter((s) => filtro(s.nome) || s.topicos.some((x) => filtro(x.nome))).map((s) => (
                <div key={s.id} className="ccomp__grupo">
                  {opcao({ tipo: 'sala', id: s.id }, <><Icon name="users" size={14} /><b>{s.nome}</b><small className="muted">{contagem(s.pessoas, s.agentes)}</small></>, s.id)}
                  {s.topicos.filter((x) => filtro(x.nome) || filtro(s.nome)).map((x) => opcao({ tipo: 'sala', id: x.id }, <><Icon name={x.privado ? 'lock' : 'chat'} size={13} /><span>{x.nome}</span></>, x.id))}
                  {opcao({ tipo: 'topico', sala: s.id, visibilidade: 'compartilhado' }, <><Icon name="plus" size={13} /><span>{t('conversas.compartilhar.novoTopico')}</span></>, `${s.id}-novo`)}
                </div>
              ))}
              {dados.particular && !!pessoas.length && <span className="ccomp__secao">{t('conversas.compartilhar.particulares')}</span>}
              {dados.particular && pessoas.map((p) => opcao({ tipo: 'particular', chave: p.chave }, <><Icon name="users" size={14} /><b>{p.nome}</b></>, p.chave))}
              {!!dados.agentes.length && <span className="ccomp__secao">{t('conversas.compartilhar.agentes')}</span>}
              {dados.conversas.filter((c) => filtro(c.nome) || filtro(c.agente)).slice(0, 8).map((c) => opcao({ tipo: 'conversa', id: c.id }, <><Icon name="chat" size={14} /><b>{c.agente}</b><small className="muted">{c.nome}</small></>, c.id))}
              {dados.agentes.filter((a) => filtro(a.nome)).map((a) => opcao({ tipo: 'agente', agentId: a.id }, <><Icon name="plus" size={13} /><b>{a.nome}</b><small className="muted">{t('conversas.compartilhar.conversaNova')}</small></>, a.id))}
            </>}
          </div>
        )}
        {final?.tipo === 'topico' && <label className="field"><span>{t('conversas.sala.topico.nome')}</span><input value={nomeTopico} maxLength={80} onChange={(e) => setNomeTopico(e.target.value)} /></label>}
        <label className="field"><span>{t('conversas.compartilhar.comentario')}</span><textarea rows={2} maxLength={4000} value={comentario} onChange={(e) => setComentario(e.target.value)} /></label>
        {quem && <p className="ccomp__quem" role="status"><Icon name="eye" size={13} /> {quem.nome ? t('conversas.compartilhar.vaiVerNome', { nome: quem.nome }) : t('conversas.compartilhar.vaoVer', { quem: contagem(quem.pessoas, quem.agentes) || t('conversas.compartilhar.soVoce') })}</p>}
        <ErroDaConversa erro={err ?? (d.error ? new Error(d.error) : null)} />
        <footer className="sala-dialogo__acoes">
          <button type="button" className="btn btn--ghost" onClick={onClose}>{t('conversas.sala.criar.cancelar')}</button>
          <button type="submit" className="btn btn--primary" disabled={!pronto}><Icon name="send" size={14} /> {t('conversas.compartilhar.enviar')}</button>
        </footer>
      </form>
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ em discussão
interface Onde { conversa: string; messageId: string; em: string; nome: string; sala: string | null; salaNome: string | null; lugar: 'particular' | 'topico' | 'sala' | 'conversa' }

/** "Em discussão em": os lugares onde este conteúdo foi compartilhado (só os que a pessoa lê). */
export function EmDiscussao({ tipo, id }: { tipo: (typeof TIPOS_DO_CARTAO)[number]; id: string }) {
  const t = useT();
  const o = useResource<Onde[]>(`/api/compartilhar/onde?tipo=${tipo}&ref=${encodeURIComponent(id)}`, ['messages.changed', 'salas.changed']);
  if (!o.data?.length) return null;
  return (
    <div className="ccomp__onde">
      <small className="muted">{t('conversas.compartilhar.emDiscussao')}</small>
      {o.data.slice(0, 6).map((x) => (
        <button key={x.messageId} type="button" className="chip" onClick={() => (x.lugar === 'conversa' ? openConversation(null, x.conversa) : openSala(x.conversa, x.messageId))}>
          <Icon name={x.lugar === 'particular' ? 'users' : x.lugar === 'conversa' ? 'chat' : x.lugar === 'topico' ? 'chat' : 'users'} size={12} />
          {x.lugar === 'topico' && x.salaNome ? `${x.salaNome} › ${x.nome}` : x.nome}
        </button>
      ))}
    </div>
  );
}

