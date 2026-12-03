import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api.ts';
import { mudancaEntreTextos, type EstadoRevisao } from '../lib/documento.ts';
import { trechosDe } from '../../../shared/revisao.ts';
import type { Estado as CodigoDoEstado } from '../lib/estados.ts';
import { Estado } from './Estado.tsx';
import { ErroCartao } from './ErroCartao.tsx';
import { OQueMuda } from './OQueMuda.tsx';
import { AgentAvatar } from './AgentAvatar.tsx';
import { useEscuro, varsDaCor } from '../lib/cores-agentes.ts';
import { Icon } from './Icon.tsx';
import { useT } from '../i18n/index.ts';

/** o estado de cada pedido de revisão no dicionário de estados (rc.51) */
const ESTADO_DO_PEDIDO: Record<'fila' | 'editando' | 'feito' | 'falhou', CodigoDoEstado> = { fila: 'fila', editando: 'andamento', feito: 'feito', falhou: 'falhou' }; // i18n-ok: códigos

/**
 * O que mudou de uma versão do documento para outra (rc.51, ponto 13): o "O que muda" (peça 6), trecho a trecho, só o
 * que mudou. Serve às Versões (o que cada versão trouxe; o que volta ao restaurar) e aos pedidos de revisão feitos.
 */
export function MudancaDaVersao({ artId, de, para, titulo }: { artId: string; de: number; para: number; titulo?: string }) {
  const t = useT();
  const [textos, setTextos] = useState<{ antes: string; depois: string } | null>(null);
  const [erro, setErro] = useState<unknown>(null);
  const [vez, setVez] = useState(0);
  useEffect(() => {
    let vivo = true;
    setTextos(null); setErro(null);
    Promise.all([api.get<{ texto: string }>(`/api/artifacts/${artId}/versoes/${de}`), api.get<{ texto: string }>(`/api/artifacts/${artId}/versoes/${para}`)])
      .then(([a, b]) => { if (vivo) setTextos({ antes: a.texto, depois: b.texto }); }, (e) => { if (vivo) setErro(e); });
    return () => { vivo = false; };
  }, [artId, de, para, vez]);
  if (erro) return <ErroCartao titulo={t('documentos.doc.mudancaNaoVeio')} erro={erro} onTentarDeNovo={() => setVez((v) => v + 1)} />;
  if (!textos) return <p className="muted small" role="status">{t('documentos.doc.abrindo')}</p>;
  const linhas = mudancaEntreTextos(trechosDe(textos.antes), trechosDe(textos.depois), (n) => t('documentos.doc.trechoN', { n }));
  if (!linhas.some((l) => l.tipo !== 'igual')) return <p className="muted small">{t('documentos.doc.semMudanca')}</p>;
  return <OQueMuda titulo={titulo} linhas={linhas} semIguais />;
}

/**
 * "Revisar com o coordenador" (rc.42): o balão de conversa sobre o documento. A pessoa pede no documento inteiro ou no
 * trecho marcado; os pedidos entram na fila e andam em ordem. Enquanto a equipe edita, o balão mostra quem está em quê
 * (o avatar com a cor dele e a ação). O coordenador delega; ninguém edita daqui.
 */
export function RevisarDocumento({ artId, estado, trecho, onTrecho, onClose }: {
  artId: string; estado: EstadoRevisao | null; trecho: string | null; onTrecho: (t: string | null) => void; onClose: () => void;
}) {
  const t = useT();
  const escuro = useEscuro();
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<unknown>(null);
  const [vendo, setVendo] = useState<string | null>(null); // o pedido feito aberto no "O que mudou"
  const campo = useRef<HTMLTextAreaElement>(null);
  const lista = useRef<HTMLOListElement>(null);
  useEffect(() => { campo.current?.focus(); }, [trecho]);
  useEffect(() => { lista.current?.scrollTo({ top: lista.current.scrollHeight }); }, [estado?.pedidos.length]);

  const pedir = async () => {
    const p = texto.trim();
    if (!p || enviando) return;
    setEnviando(true); setErro(null);
    try { await api.post(`/api/artifacts/${artId}/revisao`, { pedido: p, trecho }); setTexto(''); onTrecho(null); }
    catch (e) { setErro(e); }
    finally { setEnviando(false); }
  };
  // um agente aparece uma vez, com o que ele faz agora (trabalhando > aguardando > feito)
  const ordem = { trabalhando: 0, espera: 1, falhou: 2, feito: 3 } as const;
  const frentes = [...new Map((estado?.ativa?.frentes ?? []).slice().sort((a, b) => ordem[b.estado] - ordem[a.estado]).map((f) => [f.agente.id, f])).values()]
    .sort((a, b) => ordem[a.estado] - ordem[b.estado]);

  return (
    <aside className="rdoc" role="dialog" aria-label={t('documentos.doc.revisar')}>
      <header className="rdoc__topo">
        <b>{t('documentos.doc.revisar')}</b>
        <button type="button" className="icon-btn" onClick={onClose} aria-label={t('documentos.doc.fechar')}><Icon name="x" size={16} /></button>
      </header>
      <ol className="rdoc__lista" ref={lista}>
        {(estado?.pedidos ?? []).map((p) => (
          <li key={p.id} className={`rdoc__pedido rdoc__pedido--${p.estado}`}>
            <p className="rdoc__fala">{p.trecho && <q className="rdoc__q">{p.trecho}</q>}{p.pedido}</p>
            <span className="rdoc__estado" title={t(`documentos.doc.estado.${p.estado}`)}>
              <Estado e={ESTADO_DO_PEDIDO[p.estado]} />
              {p.estado === 'fila' && <button type="button" className="rdoc__tirar" onClick={() => void api.del(`/api/artifacts/${artId}/revisao/${p.id}`).catch((e) => setErro(e))} aria-label={t('documentos.doc.cancelar')} title={t('documentos.doc.cancelar')}><Icon name="x" size={11} /></button>}
            </span>
            {p.estado === 'editando' && frentes.length > 0 && (
              <ul className="rdoc__equipe">
                {frentes.map((f) => (
                  <li key={f.id} className={`rdoc__frente rdoc__frente--${f.estado}`} style={varsDaCor(escuro ? f.corEscuro ?? f.cor : f.cor)} title={f.agente.name}>
                    <span className="rdoc__av"><AgentAvatar agent={f.agente} size={22} anel={false} /></span>
                    <span className="rdoc__nome">{f.agente.name}</span>
                    <small>{f.estado === 'trabalhando' ? t(`documentos.doc.acao.${f.acao}`) : f.estado === 'espera' ? t('documentos.doc.acao.espera') : t(`documentos.doc.estado.${f.estado === 'feito' ? 'feito' : 'falhou'}`)}</small>
                  </li>
                ))}
              </ul>
            )}
            {p.erro && <small className="error">{p.erro}</small>}
            {/* o que este pedido mudou no documento: a versão que ele gerou contra a anterior */}
            {p.estado === 'feito' && p.versao_n !== null && p.versao_n > 1 && (
              <>
                <button type="button" className="linkish small" aria-expanded={vendo === p.id} onClick={() => setVendo((v) => (v === p.id ? null : p.id))}>{t('documentos.doc.oQueMudou')}</button>
                {vendo === p.id && <div className="rdoc__muda"><MudancaDaVersao artId={artId} de={p.versao_n - 1} para={p.versao_n} /></div>}
              </>
            )}
          </li>
        ))}
      </ol>
      <form className="rdoc__form" onSubmit={(e) => { e.preventDefault(); void pedir(); }}>
        {trecho && (
          <span className="rdoc__chip" title={trecho}>
            <Icon name="pen" size={12} /> <span>{trecho}</span>
            <button type="button" onClick={() => onTrecho(null)} aria-label={t('documentos.doc.tirarTrecho')}><Icon name="x" size={11} /></button>
          </span>
        )}
        <div className="rdoc__campo">
          <textarea ref={campo} value={texto} rows={2} maxLength={2000} placeholder={t('documentos.doc.pedido')} aria-label={t('documentos.doc.pedido')}
            onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void pedir(); } }} />
          <button type="submit" className="btn btn--primary btn--sm" disabled={!texto.trim() || enviando} aria-label={t('documentos.doc.enviar')} title={t('documentos.doc.enviar')}><Icon name="send" size={14} /></button>
        </div>
        {!!erro && <ErroCartao titulo={t('documentos.doc.pedidoNaoFoi')} erro={erro} />}
      </form>
    </aside>
  );
}
