import { useState } from 'react';
import { useT } from '../i18n/index.ts';
import { api, errMsg } from '../lib/api.ts';
import { useResource } from '../lib/live.ts';
import { Icon } from './Icon.tsx';

/**
 * Conexões › Pontes (rc.51, simbiose): levar a equipe para outro corpo — um jogo, um robô, o carro, um assistente de voz.
 * Parear (código de 8 caracteres, vale 5 minutos), ver cada ponte (tipo, último uso e de onde), o nível (liberdade total,
 * livre, restrito), o grau máximo (PIN digitado ou "Sem PIN", este com a senha e a frase), destrancar depois de 5 PINs
 * errados, as faces (eventos, WebSocket, MCP, OpenAI, webhooks), os webhooks, o registro, trocar o token e remover.
 * É gestão da segurança: só aqui, nunca pela ponte nem pelo agente.
 */
type Escopo = 'estado:ler' | 'eventos:ler' | 'conversa' | 'quadro' | 'aprovar' | 'rotinas' | 'desfazer';
const ESCOPOS: Escopo[] = ['estado:ler', 'eventos:ler', 'conversa', 'quadro', 'aprovar', 'rotinas', 'desfazer'];
type Face = 'rest' | 'eventos' | 'websocket' | 'mcp' | 'openai' | 'webhooks';
const FACES_LIGAVEIS: Exclude<Face, 'rest'>[] = ['eventos', 'websocket', 'mcp', 'openai', 'webhooks'];
type Nivel = 'total' | 'livre' | 'restrito';
const NIVEIS: Nivel[] = ['total', 'livre', 'restrito'];
interface Ponte {
  id: string; nome: string; tipo: 'jogo' | 'robo' | 'veiculo' | 'assistente' | 'outro'; nivel: Nivel; grau_maximo: 'pin' | 'sem_pin'; escopos: Escopo[]; teclado: boolean;
  sem_pin_confirmado: boolean; grau_trancado: boolean; faces: Face[]; created_at: string; ultimo_uso: string | null; ultimo_de: string | null;
  corpo?: { agente: { id: string; nome: string } | null; ferramentas: Array<{ nome: string; descricao: string; fisico: boolean; sempre_perguntar: boolean }>; orcamento: { hora: number; dia: number } };
}
interface Webhook { id: string; url: string; ativo: boolean; falhas: number; ultimo_erro: string | null; ultima_entrega: string | null }
interface Registro { id: string; tipo: string; resultado: string; created_at: string }

export function PontesPanel() {
  const t = useT();
  const r = useResource<{ pontes: Ponte[]; porta: number; ouvindo: boolean }>('/api/pontes', ['pontes.changed']);
  const [codigo, setCodigo] = useState<{ codigo: string; expira_em: string; endereco: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const fazer = async (f: () => Promise<unknown>) => { setErr(null); try { await f(); r.reload(); } catch (e) { setErr(errMsg(e)); } };
  const pontes = r.data?.pontes ?? [];
  return (
    <section className="conn-group" id="conn-pontes">
      <h3><Icon name="plug" size={16} /> {t('conexoes.pontes.titulo')} <span className="badge">{t('conexoes.pontes.experimental')}</span></h3>
      <p className="muted small">{t('conexoes.pontes.texto')}</p>
      {codigo ? (
        <div className="ponte-codigo" role="status">
          <p className="small">{t('conexoes.pontes.digiteNaPonte')}</p>
          <p className="ponte-codigo__valor"><kbd>{codigo.codigo}</kbd></p>
          <p className="muted small">{t('conexoes.pontes.endereco', { endereco: codigo.endereco })} · {t('conexoes.pontes.vale5')}</p>
          <button type="button" className="btn btn--sm btn--ghost" onClick={() => setCodigo(null)}>{t('conexoes.pontes.fechar')}</button>
        </div>
      ) : (
        <div className="row row--wrap">
          <button type="button" className="btn btn--sm" onClick={() => void fazer(async () => setCodigo(await api.post('/api/pontes/codigo')))}>{t('conexoes.pontes.parear')}</button>
          {r.data && !r.data.ouvindo && <button type="button" className="btn btn--sm btn--ghost" onClick={() => void fazer(() => api.post('/api/pontes/ligar'))}>{t('conexoes.pontes.ligar')}</button>}
          {r.data?.ouvindo && <span className="muted small">{t('conexoes.pontes.oauth', { endereco: `http://127.0.0.1:${r.data.porta}/bridge/v1/mcp` })}</span>}
        </div>
      )}
      <ReleDoWorld />
      {pontes.length > 0 && <ul className="ponte-lista">{pontes.map((p) => <PonteItem key={p.id} p={p} fazer={fazer} />)}</ul>}
      {pontes.length > 0 && (
        <p className="ponte-freio">
          <button type="button" className="btn btn--sm btn--danger" onClick={() => void fazer(async () => { await api.post('/api/seguranca/bloquear'); window.location.reload(); })}>
            <Icon name="lock" size={14} /> {t('conexoes.pontes.bloquearAgora')}
          </button>
        </p>
      )}
      {err && <p className="error" role="alert">{err}</p>}
    </section>
  );
}

function PonteItem({ p, fazer }: { p: Ponte; fazer: (f: () => Promise<unknown>) => Promise<void> }) {
  const t = useT();
  const [token, setToken] = useState<string | null>(null);
  const [semPin, setSemPin] = useState(false);
  const mudar = (corpo: Record<string, unknown>) => fazer(() => api.patch(`/api/pontes/${p.id}`, corpo));
  const grauTexto = p.grau_maximo === 'pin' ? t('conexoes.pontes.comPin') : p.sem_pin_confirmado ? t('conexoes.pontes.semPin') : t('conexoes.pontes.semPinPendente');
  return (
    <li className="ponte-item">
      <div className="ponte-item__cab">
        <b>{p.nome}</b> <span className="muted small">{t(`conexoes.pontes.tipo.${p.tipo}`)}</span>
        <span className="badge">{t(`conexoes.pontes.nivel.${p.nivel}`)}</span>
        <span className="badge">{grauTexto}</span>
      </div>
      <p className="muted small">{p.ultimo_uso ? t('conexoes.pontes.ultimoUso', { quando: new Date(p.ultimo_uso).toLocaleString(), de: p.ultimo_de ?? '' }) : t('conexoes.pontes.nuncaUsada')}</p>
      {p.grau_trancado && (
        <p className="hint warn" role="alert">
          {t('conexoes.pontes.trancado')}{' '}
          <button type="button" className="btn btn--sm" onClick={() => void fazer(() => api.post(`/api/pontes/${p.id}/destrancar`))}>{t('conexoes.pontes.destrancar')}</button>
        </p>
      )}

      <details className="ponte-ajustes">
        <summary className="small">{t('conexoes.pontes.ajustes')}</summary>
        <fieldset className="ponte-escopos">
          <legend className="small">{t('conexoes.pontes.nivelTitulo')}</legend>
          {NIVEIS.map((n) => (
            <label key={n} className="row small">
              <input type="radio" name={`nivel-${p.id}`} checked={p.nivel === n} onChange={() => void mudar({ nivel: n })} />
              {t(`conexoes.pontes.nivel.${n}`)}
            </label>
          ))}
        </fieldset>

        <fieldset className="ponte-escopos">
          <legend className="small">{t('conexoes.pontes.grauTitulo')}</legend>
          {semPin ? <ConfirmarSemPin ponte={p.id} fechar={() => setSemPin(false)} fazer={fazer} /> : (
            <div className="row row--wrap">
              {(p.grau_maximo === 'pin' || !p.sem_pin_confirmado) && (
                <button type="button" className="btn btn--sm btn--ghost" onClick={() => setSemPin(true)}>{p.grau_maximo === 'sem_pin' ? t('conexoes.pontes.confirmar') : t('conexoes.pontes.usarSemPin')}</button>
              )}
              {p.grau_maximo === 'sem_pin' && (
                <button type="button" className="btn btn--sm btn--ghost" onClick={() => void fazer(() => api.post(`/api/pontes/${p.id}/grau`, { grau: 'pin' }))}>{t('conexoes.pontes.usarPin')}</button>
              )}
            </div>
          )}
        </fieldset>

        <fieldset className="ponte-escopos">
          <legend className="small">{t('conexoes.pontes.podeFazer')}</legend>
          {ESCOPOS.map((e) => (
            <label key={e} className="row small">
              <input type="checkbox" checked={p.escopos.includes(e)} onChange={(ev) => void mudar({ escopos: ev.target.checked ? [...p.escopos, e] : p.escopos.filter((x) => x !== e) })} />
              {t(`conexoes.pontes.escopo.${e.replace(':', '_') as 'estado_ler'}`)}
            </label>
          ))}
        </fieldset>

        <fieldset className="ponte-escopos">
          <legend className="small">{t('conexoes.pontes.facesTitulo')}</legend>
          {FACES_LIGAVEIS.map((f) => (
            <label key={f} className="row small">
              <input type="checkbox" checked={p.faces.includes(f)} onChange={(ev) => void mudar({ faces: ev.target.checked ? [...p.faces, f] : p.faces.filter((x) => x !== f) })} />
              {t(`conexoes.pontes.face.${f}`)}
            </label>
          ))}
        </fieldset>

        {p.corpo && (p.corpo.agente || p.corpo.ferramentas.length > 0) && <CorpoDaPonte p={p} fazer={fazer} />}
        {p.faces.includes('webhooks') && <WebhooksDaPonte ponte={p.id} />}
        <RegistroDaPonte ponte={p.id} />
      </details>

      {token && <p className="small" role="status">{t('conexoes.pontes.tokenNovo')} <code className="ponte-token">{token}</code></p>}
      <div className="row row--wrap">
        <button type="button" className="btn btn--sm btn--ghost" onClick={() => void fazer(async () => setToken((await api.post<{ token: string }>(`/api/pontes/${p.id}/token`)).token))}>{t('conexoes.pontes.trocarToken')}</button>
        <button type="button" className="btn btn--sm btn--ghost" onClick={() => void fazer(() => api.del(`/api/pontes/${p.id}`))}>{t('conexoes.pontes.remover')}</button>
      </div>
    </li>
  );
}

/** O corpo: quem está nele, as ferramentas ("Sempre perguntar" desligado por padrão) e o orçamento de despertares. */
function CorpoDaPonte({ p, fazer }: { p: Ponte; fazer: (f: () => Promise<unknown>) => Promise<void> }) {
  const t = useT();
  const c = p.corpo!;
  const [hora, setHora] = useState(String(c.orcamento.hora));
  const [dia, setDia] = useState(String(c.orcamento.dia));
  return (
    <fieldset className="ponte-escopos">
      <legend className="small">{t('conexoes.pontes.corpoTitulo')}</legend>
      {c.agente && (
        <p className="row small">{t('conexoes.pontes.noCorpo', { nome: c.agente.nome })}
          <button type="button" className="btn btn--sm btn--ghost" onClick={() => void fazer(() => api.post(`/api/pontes/${p.id}/desencarnar`))}>{t('conexoes.pontes.tirarDoCorpo')}</button></p>
      )}
      {c.ferramentas.length === 0 ? <p className="muted small">{t('conexoes.pontes.semFerramentas')}</p> : c.ferramentas.map((f) => (
        <label key={f.nome} className="row small" title={f.descricao}>
          <input type="checkbox" checked={f.sempre_perguntar} onChange={(ev) => void fazer(() => api.patch(`/api/pontes/${p.id}/ferramentas/${f.nome}`, { sempre_perguntar: ev.target.checked }))} />
          <code>{f.nome}</code>{f.fisico && <span className="badge">{t('conexoes.pontes.fisico')}</span>} <span className="muted">{t('conexoes.pontes.semperguntar')}</span>
        </label>
      ))}
      <form className="row row--wrap small" onSubmit={(e) => { e.preventDefault(); void fazer(() => api.put(`/api/pontes/${p.id}/orcamento`, { hora: Number(hora), dia: Number(dia) })); }}>
        <span>{t('conexoes.pontes.orcamento')}</span>
        <input type="number" min={0} max={10000} value={hora} onChange={(e) => setHora(e.target.value)} aria-label={t('conexoes.pontes.porHora')} className="ponte-num" /> {t('conexoes.pontes.porHora')}
        <input type="number" min={0} max={100000} value={dia} onChange={(e) => setDia(e.target.value)} aria-label={t('conexoes.pontes.porDia')} className="ponte-num" /> {t('conexoes.pontes.porDia')}
        <button type="submit" className="btn btn--sm btn--ghost">{t('conexoes.pontes.salvar')}</button>
      </form>
    </fieldset>
  );
}

/** O relé do Ergon World (para quem tem plano): a ponte chega por ele, sem túnel. */
function ReleDoWorld() {
  const t = useT();
  const r = useResource<{ disponivel: boolean; ligado: boolean; endereco: string | null }>('/api/pontes/rele', ['pontes.changed']);
  const [err, setErr] = useState<string | null>(null);
  if (!r.data?.disponivel) return null;
  const mudar = async (ligar: boolean) => { setErr(null); try { await api.post('/api/pontes/rele', { ligar }); r.reload(); } catch (e) { setErr(errMsg(e)); } };
  return (
    <div className="ponte-rele">
      <p className="row row--wrap small">
        <b>{t('conexoes.pontes.rele')}</b>
        {r.data.ligado && r.data.endereco && <code>{r.data.endereco}</code>}
        <button type="button" className="btn btn--sm btn--ghost" onClick={() => void mudar(!r.data!.ligado)}>{r.data.ligado ? t('conexoes.pontes.desligar') : t('conexoes.pontes.ligar')}</button>
      </p>
      <p className="muted small">{t('conexoes.pontes.releAviso')}</p>
      {err && <p className="error" role="alert">{err}</p>}
    </div>
  );
}

/** "Sem PIN": a pessoa lê o que muda, digita SEM PIN e a senha. */
function ConfirmarSemPin({ ponte, fechar, fazer }: { ponte: string; fechar: () => void; fazer: (f: () => Promise<unknown>) => Promise<void> }) {
  const t = useT();
  const [frase, setFrase] = useState('');
  const [senha, setSenha] = useState('');
  return (
    <form className="ponte-sem-pin" onSubmit={(e) => { e.preventDefault(); void fazer(async () => { await api.post(`/api/pontes/${ponte}/grau`, { grau: 'sem_pin', frase, senha }); fechar(); }); }}>
      <p className="small">{t('conexoes.pontes.semPinAviso')}</p>
      <label className="small">{t('conexoes.pontes.semPinFrase')} <input value={frase} onChange={(e) => setFrase(e.target.value)} autoComplete="off" maxLength={40} /></label>
      <label className="small">{t('conexoes.pontes.suaSenha')} <input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} autoComplete="current-password" maxLength={200} /></label>
      <div className="row">
        <button type="submit" className="btn btn--sm" disabled={!frase.trim() || !senha}>{t('conexoes.pontes.confirmar')}</button>
        <button type="button" className="btn btn--sm btn--ghost" onClick={fechar}>{t('conexoes.pontes.fechar')}</button>
      </div>
    </form>
  );
}

function WebhooksDaPonte({ ponte }: { ponte: string }) {
  const t = useT();
  const r = useResource<{ webhooks: Webhook[] }>(`/api/pontes/${ponte}/webhooks`, ['pontes.changed']);
  const [url, setUrl] = useState('');
  const [segredo, setSegredo] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const fazer = async (f: () => Promise<unknown>) => { setErr(null); try { await f(); r.reload(); } catch (e) { setErr(errMsg(e)); } };
  return (
    <fieldset className="ponte-escopos">
      <legend className="small">{t('conexoes.pontes.webhooksTitulo')}</legend>
      <ul className="ponte-webhooks">
        {(r.data?.webhooks ?? []).map((w) => (
          <li key={w.id} className="small">
            <code>{w.url}</code>{' '}
            {w.ativo ? <span className="muted">{w.ultima_entrega ? t('conexoes.pontes.webhookEntregue', { quando: new Date(w.ultima_entrega).toLocaleString() }) : t('conexoes.pontes.webhookNovo')}</span>
              : <span className="warn">{t('conexoes.pontes.webhookDesligado', { erro: w.ultimo_erro ?? '' })}</span>}
            {!w.ativo && <button type="button" className="btn btn--sm btn--ghost" onClick={() => void fazer(() => api.post(`/api/pontes/${ponte}/webhooks/${w.id}/religar`))}>{t('conexoes.pontes.religar')}</button>}
            <button type="button" className="btn btn--sm btn--ghost" onClick={() => void fazer(() => api.del(`/api/pontes/${ponte}/webhooks/${w.id}`))}>{t('conexoes.pontes.remover')}</button>
          </li>
        ))}
      </ul>
      <form className="row row--wrap" onSubmit={(e) => { e.preventDefault(); void fazer(async () => { setSegredo((await api.post<{ segredo: string }>(`/api/pontes/${ponte}/webhooks`, { url })).segredo); setUrl(''); }); }}>
        <input type="url" placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} aria-label={t('conexoes.pontes.webhookEndereco')} maxLength={500} />
        <button type="submit" className="btn btn--sm" disabled={url.length < 8}>{t('conexoes.pontes.webhookAdicionar')}</button>
      </form>
      {segredo && <p className="small" role="status">{t('conexoes.pontes.webhookSegredo')} <code className="ponte-token">{segredo}</code></p>}
      {err && <p className="error" role="alert">{err}</p>}
    </fieldset>
  );
}

function RegistroDaPonte({ ponte }: { ponte: string }) {
  const t = useT();
  const [lista, setLista] = useState<Registro[] | null>(null);
  return (
    <details className="ponte-registro" onToggle={(e) => { if ((e.target as HTMLDetailsElement).open && !lista) void api.get<{ registro: Registro[] }>(`/api/pontes/registro?ponte=${ponte}`).then((r) => setLista(r.registro)).catch(() => setLista([])); }}>
      <summary className="small">{t('conexoes.pontes.registro')}</summary>
      {lista === null ? <p className="muted small">{t('geral.comum.carregando')}</p> : lista.length === 0 ? <p className="muted small">{t('conexoes.pontes.registroVazio')}</p> : (
        <ul className="small">{lista.slice(0, 30).map((x) => <li key={x.id}>{new Date(x.created_at).toLocaleString()} · {x.tipo} · {x.resultado}</li>)}</ul>
      )}
    </details>
  );
}
