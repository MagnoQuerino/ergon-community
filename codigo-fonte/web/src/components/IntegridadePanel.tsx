import { useState } from 'react';
import { useT } from '../i18n/index.ts';
import { api, errMsg } from '../lib/api.ts';
import { useResource } from '../lib/live.ts';
import { Icon } from './Icon.tsx';

/**
 * Ajuda › Esta instalação (rc.51, simbiose §3): o selo da build (oficial, modificada ou sem verificação) e o modo limpo
 * ("Testar sem pontes e mods"). O selo serve para a triagem do suporte, não para segurança. O modo limpo desliga pontes,
 * pacotes não verificados, competências enviadas, aplicativos conectados pela pessoa e liberdade total, sem apagar nada.
 */
type Estado = 'oficial' | 'modificada' | 'sem_verificacao';
type Desliga = 'pontes' | 'pacotes_nao_verificados' | 'competencias_enviadas' | 'mcp_proprio' | 'liberdade_total';
interface Integridade {
  build: { estado: Estado; versao: string | null; motivo: string | null; diferentes: string[] };
  modo_limpo: { ligado: boolean; pela_partida: boolean; desliga: Desliga[] };
  pontes_ativas: number;
}

export function IntegridadePanel() {
  const t = useT();
  const r = useResource<Integridade>('/api/suporte/integridade', ['suporte.changed', 'pontes.changed']);
  const [err, setErr] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const d = r.data;
  if (!d) return <p className="muted">{t('geral.comum.carregando')}</p>;
  const mudar = async (ligado: boolean) => {
    setErr(null); setOcupado(true);
    try { await api.post('/api/suporte/modo-limpo', { ligado }); r.reload(); } catch (e) { setErr(errMsg(e)); } finally { setOcupado(false); }
  };
  const limpo = d.modo_limpo.ligado;
  return (
    <div className="integridade">
      <section className="integridade__bloco">
        <h4>{t('ajuda.integridade.buildTitulo')}</h4>
        <p className={`selo-build selo-build--${d.build.estado}`} role="status">
          <Icon name={d.build.estado === 'oficial' ? 'shield-check' : d.build.estado === 'modificada' ? 'alert' : 'shield'} size={16} /> <b>{t(`ajuda.integridade.build.${d.build.estado}`)}</b>
          {d.build.versao && <span className="muted small"> · {d.build.versao}</span>}
        </p>
        <p className="muted small">{t(`ajuda.integridade.buildTexto.${d.build.estado}`)}</p>
        {d.build.diferentes.length > 0 && (
          <details className="small"><summary>{t('ajuda.integridade.diferentes', { n: d.build.diferentes.length })}</summary>
            <ul>{d.build.diferentes.map((f) => <li key={f}><code>{f}</code></li>)}</ul>
          </details>
        )}
        <p className="muted small">{t('ajuda.integridade.honesto')}</p>
      </section>
      <section className="integridade__bloco">
        <h4>{t('ajuda.integridade.limpoTitulo')}</h4>
        <p className="small">{limpo ? t('ajuda.integridade.limpoLigado') : t('ajuda.integridade.limpoTexto')}</p>
        <ul className="small">{d.modo_limpo.desliga.map((x) => <li key={x}>{t(`ajuda.integridade.desliga.${x}`)}</li>)}</ul>
        <p className="muted small">{t('ajuda.integridade.semApagar')}</p>
        {d.modo_limpo.pela_partida ? <p className="hint">{t('ajuda.integridade.pelaPartida')}</p> : (
          <button type="button" className={`btn btn--sm ${limpo ? '' : 'btn--ghost'}`} disabled={ocupado} onClick={() => void mudar(!limpo)}>
            {limpo ? t('ajuda.integridade.desligar') : t('ajuda.integridade.ligar')}
          </button>
        )}
        {d.pontes_ativas > 0 && <p className="muted small">{t('ajuda.integridade.pontes', { n: d.pontes_ativas })}</p>}
        {err && <p className="error" role="alert">{err}</p>}
      </section>
    </div>
  );
}
