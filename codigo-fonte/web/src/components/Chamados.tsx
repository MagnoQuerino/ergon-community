import { useState } from 'react';
import { useT } from '../i18n/index.ts';
import { api, errMsg } from '../lib/api.ts';
import { useResource } from '../lib/live.ts';

/**
 * Ajuda › Suporte (rc.51, simbiose §4): falar com o suporte e os chamados da pessoa. Para quem tem plano do Ergon World
 * (o World confere). A equipe lê o que a pessoa escreve; nunca os dados locais dela.
 */
type Estado = 'aberto' | 'aguardando_equipe' | 'aguardando_cliente' | 'resolvido' | 'fechado';
interface Chamado { id: string; assunto: string; estado: Estado; atualizadoEm: string }
interface Conversa { chamado: Chamado; mensagens: Array<{ id: string; autor: 'cliente' | 'equipe'; texto: string; em: string }> }

export function Chamados() {
  const t = useT();
  const r = useResource<{ disponivel: boolean; chamados: Chamado[] }>('/api/suporte/chamados', []);
  const [aberto, setAberto] = useState<string | null>(null);
  const [novo, setNovo] = useState(false);
  if (!r.data) return <p className="muted">{t('geral.comum.carregando')}</p>;
  if (!r.data.disponivel) return <p className="muted">{t('ajuda.suporte.semWorld')}</p>;
  if (aberto) return <ConversaDoChamado id={aberto} voltar={() => { setAberto(null); r.reload(); }} />;
  return (
    <div className="chamados">
      {novo ? <NovoChamado fechar={(id) => { setNovo(false); r.reload(); if (id) setAberto(id); }} />
        : <button type="button" className="btn btn--sm" onClick={() => setNovo(true)}>{t('ajuda.suporte.novo')}</button>}
      <ul className="ponte-lista">
        {r.data.chamados.map((c) => (
          <li key={c.id} className="ponte-item">
            <button type="button" className="btn btn--sm btn--ghost" onClick={() => setAberto(c.id)}><b>{c.assunto}</b></button>{' '}
            <span className="badge">{t(`ajuda.suporte.estado.${c.estado}`)}</span> <span className="muted small">{c.id} · {new Date(c.atualizadoEm).toLocaleString()}</span>
          </li>
        ))}
      </ul>
      {r.data.chamados.length === 0 && !novo && <p className="muted small">{t('ajuda.suporte.nenhum')}</p>}
    </div>
  );
}

function NovoChamado({ fechar }: { fechar: (id: string | null) => void }) {
  const t = useT();
  const [assunto, setAssunto] = useState('');
  const [texto, setTexto] = useState('');
  const [dados, setDados] = useState(false);
  const [previa, setPrevia] = useState<Record<string, unknown> | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const enviar = async () => {
    setErr(null); setOcupado(true);
    try { fechar((await api.post<Conversa>('/api/suporte/chamados', { assunto, texto, dadosTecnicos: dados })).chamado.id); }
    catch (e) { setErr(errMsg(e)); } finally { setOcupado(false); }
  };
  return (
    <form className="relato" onSubmit={(e) => { e.preventDefault(); void enviar(); }}>
      <p className="muted small">{t('ajuda.suporte.aviso')}</p>
      <label className="field">{t('ajuda.suporte.assunto')}<input value={assunto} maxLength={120} onChange={(e) => setAssunto(e.target.value)} /></label>
      <label className="field">{t('ajuda.suporte.texto')}<textarea rows={5} value={texto} maxLength={4000} onChange={(e) => setTexto(e.target.value)} /></label>
      <label className="check"><input type="checkbox" checked={dados} onChange={(e) => { setDados(e.target.checked); if (e.target.checked && !previa) void api.get<Record<string, unknown>>('/api/suporte/dados-tecnicos').then(setPrevia).catch(() => undefined); }} /> {t('ajuda.relato.dadosTecnicos')}</label>
      {dados && previa && <pre className="pre small">{JSON.stringify(previa, null, 2)}</pre>}
      <div className="row">
        <button type="submit" className="btn btn--primary" disabled={ocupado || assunto.trim().length < 5 || texto.trim().length < 10}>{t('ajuda.suporte.enviar')}</button>
        <button type="button" className="btn btn--ghost" onClick={() => fechar(null)}>{t('geral.comum.cancelar')}</button>
      </div>
      {err && <p className="error" role="alert">{err}</p>}
    </form>
  );
}

function ConversaDoChamado({ id, voltar }: { id: string; voltar: () => void }) {
  const t = useT();
  const r = useResource<Conversa>(`/api/suporte/chamados/${id}`, []);
  const [texto, setTexto] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const fazer = async (f: () => Promise<unknown>) => { setErr(null); try { await f(); r.reload(); } catch (e) { setErr(errMsg(e)); } };
  const c = r.data?.chamado;
  return (
    <div className="chamados">
      <button type="button" className="btn btn--sm btn--ghost" onClick={voltar}>← {t('ajuda.suporte.voltar')}</button>
      {c && <h4>{c.assunto} <span className="badge">{t(`ajuda.suporte.estado.${c.estado}`)}</span></h4>}
      <ul className="ponte-lista">
        {(r.data?.mensagens ?? []).map((m) => (
          <li key={m.id} className="ponte-item">
            <span className="muted small">{m.autor === 'equipe' ? t('ajuda.suporte.equipe') : t('ajuda.suporte.voce')} · {new Date(m.em).toLocaleString()}</span>
            <p className="small" style={{ whiteSpace: 'pre-wrap' }}>{m.texto}</p>
          </li>
        ))}
      </ul>
      {c && c.estado !== 'fechado' && (
        <form className="relato" onSubmit={(e) => { e.preventDefault(); void fazer(async () => { await api.post(`/api/suporte/chamados/${id}/mensagens`, { texto }); setTexto(''); }); }}>
          <textarea rows={3} value={texto} maxLength={4000} onChange={(e) => setTexto(e.target.value)} aria-label={t('ajuda.suporte.responder')} />
          <div className="row">
            <button type="submit" className="btn btn--sm" disabled={!texto.trim()}>{t('ajuda.suporte.responder')}</button>
            <button type="button" className="btn btn--sm btn--ghost" onClick={() => void fazer(() => api.post(`/api/suporte/chamados/${id}/fechar`))}>{t('ajuda.suporte.fechar')}</button>
          </div>
        </form>
      )}
      {err && <p className="error" role="alert">{err}</p>}
    </div>
  );
}
