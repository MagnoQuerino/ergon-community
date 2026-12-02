import { useState } from 'react';
import { useT } from '../i18n/index.ts';
import { api, errMsg } from '../lib/api.ts';
import { useResource } from '../lib/live.ts';
import { Icon } from './Icon.tsx';

/**
 * Segurança › Pontes e freio (rc.51, simbiose §2): o PIN das pontes (um para todas; a ponte prova que o conhece, nunca o
 * manda), os comandos de segurança ("Ergon, bloquear sistema", "<coordenador>, bloquear sistema" e os da pessoa) e
 * "Bloquear sistema agora". Só aqui, no app.
 */
interface Estado { pin: boolean; comandos: Array<{ id: string; frase: string }>; padrao: string[] }

export function FreioPontes() {
  const t = useT();
  const r = useResource<Estado>('/api/seguranca/pontes', ['pontes.changed']);
  const [pin, setPin] = useState('');
  const [senha, setSenha] = useState('');
  const [frase, setFrase] = useState('');
  const [ok, setOk] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const fazer = async (f: () => Promise<unknown>, msg?: string) => { setErr(null); setOk(null); try { await f(); r.reload(); if (msg) setOk(msg); } catch (e) { setErr(errMsg(e)); } };
  const d = r.data;
  return (
    <section className="card freio">
      <h3><Icon name="shield" size={16} /> {t('conta.freio.titulo')}</h3>
      <h4>{t('conta.freio.pinTitulo')}</h4>
      <p className="muted small">{t('conta.freio.pinTexto')}</p>
      <p className="small">{d?.pin ? t('conta.freio.pinDefinido') : t('conta.freio.pinNaoDefinido')}</p>
      <form className="row row--wrap" onSubmit={(e) => { e.preventDefault(); void fazer(async () => { await api.put('/api/seguranca/pin', { pin, senha }); setPin(''); setSenha(''); }, t('conta.freio.pinSalvo')); }}>
        <input inputMode="numeric" pattern="[0-9]*" autoComplete="off" placeholder={t('conta.freio.pinNovo')} aria-label={t('conta.freio.pinNovo')} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 12))} />
        <input type="password" autoComplete="current-password" placeholder={t('conta.freio.suaSenha')} aria-label={t('conta.freio.suaSenha')} value={senha} onChange={(e) => setSenha(e.target.value)} />
        <button type="submit" className="btn btn--sm" disabled={pin.length < 4 || !senha}>{d?.pin ? t('conta.freio.trocarPin') : t('conta.freio.definirPin')}</button>
        {d?.pin && <button type="button" className="btn btn--sm btn--ghost" onClick={() => void fazer(() => api.del('/api/seguranca/pin'))}>{t('conta.freio.tirarPin')}</button>}
      </form>

      <h4>{t('conta.freio.comandosTitulo')}</h4>
      <p className="muted small">{t('conta.freio.comandosTexto')}</p>
      <ul className="small">
        {(d?.padrao ?? []).map((f) => <li key={f}>“{f}”</li>)}
        {(d?.comandos ?? []).map((c) => (
          <li key={c.id}>“{c.frase}” <button type="button" className="btn btn--sm btn--ghost" onClick={() => void fazer(() => api.del(`/api/seguranca/comandos/${c.id}`))}>{t('conta.freio.remover')}</button></li>
        ))}
      </ul>
      <form className="row row--wrap" onSubmit={(e) => { e.preventDefault(); void fazer(async () => { await api.post('/api/seguranca/comandos', { frase }); setFrase(''); }); }}>
        <input placeholder={t('conta.freio.comandoExemplo')} aria-label={t('conta.freio.comandoNovo')} value={frase} onChange={(e) => setFrase(e.target.value)} maxLength={80} />
        <button type="submit" className="btn btn--sm" disabled={frase.trim().length < 3}>{t('conta.freio.adicionar')}</button>
      </form>

      <h4>{t('conta.freio.bloquearTitulo')}</h4>
      <p className="muted small">{t('conta.freio.bloquearTexto')}</p>
      <button type="button" className="btn btn--sm btn--danger" onClick={() => void fazer(async () => { await api.post('/api/seguranca/bloquear'); window.location.reload(); })}>
        <Icon name="lock" size={14} /> {t('conta.freio.bloquearAgora')}
      </button>
      {ok && <p className="ok" role="status">{ok}</p>}
      {err && <p className="error" role="alert">{err}</p>}
    </section>
  );
}
