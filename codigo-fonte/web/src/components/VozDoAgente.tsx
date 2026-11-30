import { useRef, useState } from 'react';
import { useT } from '../i18n/index.ts';
import { api, errMsg } from '../lib/api.ts';
import { useResource } from '../lib/live.ts';
import type { PerfilVoz } from '../../../shared/vozes.ts';
import { Icon } from './Icon.tsx';

/**
 * A voz do agente no perfil dele (rc.50, item 5): ouvir a prévia, sortear outra (uma que nenhum colega usa) e o ritmo.
 * A voz é Kokoro; sem ela na equipe, a prévia sai pela voz de sempre (Piper ou a online).
 */
export function VozDoAgente({ agentId }: { agentId: string }) {
  const t = useT();
  const r = useResource<{ perfil: PerfilVoz; misturas: string[] }>(`/api/agents/${agentId}/voz`, []);
  const [busy, setBusy] = useState<'previa' | 'sortear' | 'ritmo' | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const p = r.data?.perfil;
  const ouvir = async () => {
    setBusy('previa'); setErr(null);
    try {
      const blob = await api.postBlob(`/api/agents/${agentId}/voz/previa`, {});
      const a = audio.current ?? (audio.current = new Audio());
      if (a.src.startsWith('blob:')) URL.revokeObjectURL(a.src);
      a.src = URL.createObjectURL(blob);
      await a.play();
    } catch (e) { setErr(errMsg(e)); } finally { setBusy(null); }
  };
  const mudar = async (corpo: object, qual: 'sortear' | 'ritmo') => {
    setBusy(qual); setErr(null);
    try { await api.put(`/api/agents/${agentId}/voz`, corpo); r.reload(); } catch (e) { setErr(errMsg(e)); } finally { setBusy(null); }
  };
  if (!p) return null;
  return (
    <div className="block voz-agente">
      <h4>{t('agente.voz.titulo')} <span className="muted small">{t('agente.voz.dica')}</span></h4>
      <div className="row row--wrap">
        <button type="button" className="btn btn--sm" onClick={() => void ouvir()} disabled={busy !== null}><Icon name="play" size={13} /> {busy === 'previa' ? t('agente.voz.preparando') : t('agente.voz.ouvir')}</button>
        <button type="button" className="btn btn--sm btn--ghost" onClick={() => void mudar({ sortear: true }, 'sortear')} disabled={busy !== null}><Icon name="shuffle" size={13} /> {t('agente.voz.sortear')}</button>
        <label className="row small">{t('agente.voz.ritmo')}
          <select value={p.velocidade.toFixed(2)} disabled={busy !== null} onChange={(e) => void mudar({ perfil: { ...p, velocidade: Number(e.target.value) } }, 'ritmo')}>
            {[0.9, 0.95, 1, 1.05, 1.1].map((v) => <option key={v} value={v.toFixed(2)}>{t(v < 1 ? 'agente.voz.calmo' : v > 1 ? 'agente.voz.rapido' : 'agente.voz.normal', { n: v.toFixed(2) })}</option>)}
            {![0.9, 0.95, 1, 1.05, 1.1].some((v) => v.toFixed(2) === p.velocidade.toFixed(2)) && <option value={p.velocidade.toFixed(2)}>{p.velocidade.toFixed(2)}</option>}
          </select>
        </label>
      </div>
      {err && <p className="error small" role="alert">{err}</p>}
    </div>
  );
}
