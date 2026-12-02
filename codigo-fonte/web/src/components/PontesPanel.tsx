import { useState } from 'react';
import { useT } from '../i18n/index.ts';
import { api, errMsg } from '../lib/api.ts';
import { useResource } from '../lib/live.ts';
import { Icon } from './Icon.tsx';

/**
 * Conexões › Pontes (rc.51, simbiose): levar a equipe para outro corpo — um jogo, um robô, o carro, um assistente de voz.
 * Parear (código de 8 caracteres, vale 5 minutos), ver cada ponte (tipo, último uso e de onde), ajustar o que ela pode
 * (escopos), trocar o token num clique e remover. É gestão da segurança: só aqui, nunca pela ponte nem pelo agente.
 */
type Escopo = 'estado:ler' | 'eventos:ler' | 'conversa' | 'quadro' | 'aprovar' | 'rotinas' | 'desfazer';
const ESCOPOS: Escopo[] = ['estado:ler', 'eventos:ler', 'conversa', 'quadro', 'aprovar', 'rotinas', 'desfazer'];
interface Ponte { id: string; nome: string; tipo: 'jogo' | 'robo' | 'veiculo' | 'assistente' | 'outro'; nivel: string; grau_maximo: 'pin' | 'sem_pin'; escopos: Escopo[]; teclado: boolean; created_at: string; ultimo_uso: string | null; ultimo_de: string | null }

export function PontesPanel() {
  const t = useT();
  const r = useResource<{ pontes: Ponte[]; porta: number; ouvindo: boolean }>('/api/pontes', ['pontes.changed']);
  const [codigo, setCodigo] = useState<{ codigo: string; expira_em: string; endereco: string } | null>(null);
  const [token, setToken] = useState<{ id: string; token: string } | null>(null);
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
        <button type="button" className="btn btn--sm" onClick={() => void fazer(async () => setCodigo(await api.post('/api/pontes/codigo')))}>{t('conexoes.pontes.parear')}</button>
      )}
      {pontes.length > 0 && (
        <ul className="ponte-lista">
          {pontes.map((p) => (
            <li key={p.id} className="ponte-item">
              <div className="ponte-item__cab">
                <b>{p.nome}</b> <span className="muted small">{t(`conexoes.pontes.tipo.${p.tipo}`)}</span>
                <span className="badge">{p.grau_maximo === 'sem_pin' ? t('conexoes.pontes.semPin') : t('conexoes.pontes.comPin')}</span>
              </div>
              <p className="muted small">{p.ultimo_uso ? t('conexoes.pontes.ultimoUso', { quando: new Date(p.ultimo_uso).toLocaleString(), de: p.ultimo_de ?? '' }) : t('conexoes.pontes.nuncaUsada')}</p>
              <fieldset className="ponte-escopos">
                <legend className="small">{t('conexoes.pontes.podeFazer')}</legend>
                {ESCOPOS.map((e) => (
                  <label key={e} className="row small">
                    <input type="checkbox" checked={p.escopos.includes(e)} onChange={(ev) => void fazer(() => api.patch(`/api/pontes/${p.id}`, { escopos: ev.target.checked ? [...p.escopos, e] : p.escopos.filter((x) => x !== e) }))} />
                    {t(`conexoes.pontes.escopo.${e.replace(':', '_') as 'estado_ler'}`)}
                  </label>
                ))}
              </fieldset>
              {token?.id === p.id && <p className="small" role="status">{t('conexoes.pontes.tokenNovo')} <code className="ponte-token">{token.token}</code></p>}
              <div className="row row--wrap">
                <button type="button" className="btn btn--sm btn--ghost" onClick={() => void fazer(async () => setToken({ id: p.id, token: (await api.post<{ token: string }>(`/api/pontes/${p.id}/token`)).token }))}>{t('conexoes.pontes.trocarToken')}</button>
                <button type="button" className="btn btn--sm btn--ghost" onClick={() => void fazer(() => api.del(`/api/pontes/${p.id}`))}>{t('conexoes.pontes.remover')}</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {err && <p className="error" role="alert">{err}</p>}
    </section>
  );
}
