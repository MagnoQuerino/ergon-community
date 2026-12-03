import { useEffect, useState } from 'react';
import { api } from '../lib/api.ts';
import { useResource } from '../lib/live.ts';
import { passkeyRegister, passkeysHere } from '../lib/passkey.ts';
import type { Me, SecurityStatus } from '../lib/types.ts';
import { RecoveryReveal } from '../components/AuthFlow.tsx';
import { Loading } from '../brand/Brand.tsx';
import { BaixarMeusDados } from '../components/BaixarMeusDados.tsx';
import { PrivacidadeCard } from '../components/AjustesEquipe.tsx';
import { DpdpConfigCard } from '../components/AvisoDpdp.tsx';
import { Icon } from '../components/Icon.tsx';
import { ConfirmPopup } from '../components/ConfirmPopup.tsx';
import { TEXTO_ANTES_DE_EXCLUIR, TEXTO_EXCLUIR_CONTA } from '../lib/textos-tela.ts';
import { fmtDataHora, t as tr, tn, useT } from '../i18n/index.ts';
import { EscolherAprovadores } from '../components/FluxoAprovacao.tsx';
import { FreioPontes } from '../components/FreioPontes.tsx';
import type { PessoaAprova, TipoCartao } from '../lib/cartao-tipo.ts';
import { ErroCartao } from '../components/ErroCartao.tsx';
import { Estado } from '../components/Estado.tsx';
import { PadraoMuda } from '../components/PadraoMuda.tsx';
import { estadoDaReservaWorld } from '../lib/estados-ajustes.ts';
import { AvisoDaTela, type Aviso } from '../components/AvisoDaTela.tsx';

const when = (iso: string | null) => (iso ? fmtDataHora(iso) : '—');
/** "Chrome · Windows" a partir do user agent (só para reconhecer a sessão). */
function device(ua: string | null): string {
  const s = ua ?? '';
  const b = /Edg\//.test(s) ? 'Edge' : /Chrome\//.test(s) ? 'Chrome' : /Firefox\//.test(s) ? 'Firefox' : /Safari\//.test(s) ? 'Safari' : tr('conta.seg.navegador');
  const o = /Windows/.test(s) ? 'Windows' : /Mac OS X/.test(s) ? 'macOS' : /Android/.test(s) ? 'Android' : /iPhone|iPad/.test(s) ? 'iOS' : /Linux/.test(s) ? 'Linux' : '';
  return o ? `${b} · ${o}` : b;
}

/** Botão liga/desliga do destrancar sozinho (precisa do ajudante do computador para ligar). */
function AutoUnlockSwitch({ s, busy, onOn, onOff }: { s: SecurityStatus; busy: boolean; onOn: () => void; onOff: () => void }) {
  const t = useT();
  const on = s.autoUnlock.length > 0;
  const pending = !on && s.autoUnlockPending;
  return (
    <button role="switch" aria-checked={on || pending} aria-label={t('conta.seg.destrancarSozinho')} className={`switch ${on || pending ? 'switch--on' : ''}`}
      disabled={busy || pending || (!on && !s.agentConfigured)} onClick={on ? onOff : onOn}>
      <span className="switch__knob" /><span className="switch__txt">{on ? t('conta.estado.ligado') : pending ? t('conta.estado.ligando') : t('conta.estado.desligado')}</span>
    </button>
  );
}

/**
 * Trancamento: ligado, o Ergon pede a senha ao reiniciar; desligado (padrão no computador), abre sozinho e a proteção
 * passa a ser a do computador. Desligar mostra antes um aviso curto dos riscos.
 */
function LockCard({ s, busy, onSet }: { s: SecurityStatus; busy: boolean; onSet: (on: boolean) => void }) {
  const t = useT();
  const [ask, setAsk] = useState(false);
  const on = s.lock.enabled;
  return (
    <section className="card" id="cfg-seg-trava">
      <div className="row sec-toggle">
        <h3>{t('conta.seg.trancamento')}</h3>
        <button role="switch" aria-checked={on} aria-label={t('conta.seg.trancamentoAria')} className={`switch ${on ? 'switch--on' : ''}`}
          disabled={busy || ask} onClick={() => (on ? setAsk(true) : onSet(true))}>
          <span className="switch__knob" /><span className="switch__txt">{on ? t('conta.estado.ligado') : t('conta.estado.desligado')}</span>
        </button>
      </div>
      <PadraoMuda op="trava" mais={on ? t('conta.seg.trancamentoLigadoTexto', { n: s.lock.sessionDays }) : t('conta.seg.trancamentoDesligadoTexto', { n: s.lock.sessionDays })} />
      {ask && (
        <div className="lock-warn" role="alertdialog" aria-label={t('conta.seg.desligarAria')}>
          <p>{tn('conta.seg.desligarAviso', { antes: <b>{t('conta.seg.antesDeDesligar')}</b> })}</p>
          <p>{tn('conta.seg.desligarAlternativa', { destrancar: <b>{t('conta.seg.destrancarSozinhoCurto')}</b> })}</p>
          <div className="row">
            <button className="btn btn--primary" disabled={busy} onClick={() => { setAsk(false); onSet(false); }}>{t('conta.seg.desligarMesmoAssim')}</button>
            <button className="btn btn--ghost" disabled={busy} onClick={() => setAsk(false)}>{t('conta.seg.manterLigado')}</button>
          </div>
        </div>
      )}
    </section>
  );
}

/**
 * A senha do Ergon World como reserva dos dados: em uso (com o e-mail), a refazer (a senha mudou lá) ou não usada. Usar
 * ou refazer pede só a senha do World (o e-mail é o da conta ligada); o aviso é uma linha, o detalhe fica na Ajuda.
 */
function RecWorld({ s, busy, onAct }: { s: SecurityStatus; busy: boolean; onAct: (label: string, fn: () => Promise<unknown>, ok?: string) => void }) {
  const t = useT();
  const w = s.recoveryWorld ?? null;
  const [aberto, setAberto] = useState(false);
  const [f, setF] = useState({ email: '', password: '' });
  const email = s.worldRecovery?.email ?? null;
  const pedir = !!w?.stale || aberto;
  return (
    <li>
      <span className="sec-rec__nome"><Icon name="globe" size={14} /> {t('conta.rec.world')}</span>
      <span title={w && !w.stale ? t('conta.seg.worldEmUso') : w?.stale ? t('conta.seg.worldMudou') : t('conta.seg.worldNaoUsada')}><Estado e={estadoDaReservaWorld(w)} /></span>
      <p className="sec-rec__texto muted small">{w && !w.stale ? t('conta.seg.worldTexto', { email: w.email }) : w?.stale ? t('conta.seg.worldMudouTexto') : t('conta.seg.worldSemTexto')}</p>
      {!w && !aberto && <button className="btn btn--sm" disabled={busy} onClick={() => setAberto(true)}>{t('conta.rec.worldUsar')}</button>}
      {w && !w.stale && !aberto && <button className="btn btn--sm btn--ghost" disabled={busy} onClick={() => onAct('rec-world-off', () => api.del('/api/security/recovery/world'), t('conta.seg.worldDesligada'))}>{t('conta.seg.worldDesligar')}</button>}
      {pedir && (
        <form onSubmit={(e) => { e.preventDefault(); onAct('rec-world', async () => { await api.post('/api/security/recovery/world', { password: f.password, ...(email ? {} : { email: f.email.trim().toLowerCase() }) }); setF({ email: '', password: '' }); setAberto(false); }, t('conta.seg.worldLigada')); }}>
          {!email && <label className="field">{t('conta.world.email')}<input required type="email" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} maxLength={254} /></label>}
          <label className="field">{t('conta.world.senha')}<input required type="password" autoComplete="off" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></label>
          <button className="btn btn--sm btn--primary" disabled={busy || !f.password}>{t('conta.rec.worldUsar')}</button>
          <span className="hint rec-world__aviso"><Icon name="shield" size={13} /> {t('conta.rec.worldAviso')}</span>
        </form>
      )}
    </li>
  );
}

/** Configurações › Segurança: senha, trava, frase, autenticador, passkeys, destrancar sozinho e sessões. */
export function SegurancaPanel({ me, onChanged }: { me: Me; onChanged: () => void }) {
  const t = useT();
  const st = useResource<SecurityStatus>('/api/security/status', []);
  const [msg, setMsg] = useState<Aviso | null>(null);
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [rec, setRec] = useState<{ phrase: string; ask: number[] } | null>(null);
  const [totp, setTotp] = useState<{ secret: string; qr: string; code: string } | null>(null);
  const [pkName, setPkName] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const s = st.data;
  // ajustes da instalação (trancamento): quem administra; frase, trava, abrir sozinho: cada pessoa a sua
  const admin = me.admin;
  const isolated = !!s?.people?.isolated;
  const [leaving, setLeaving] = useState<string | null>(null);
  // ligando: o ajudante do computador busca a chave em poucos segundos; a tela acompanha
  useEffect(() => {
    if (!s?.autoUnlockPending) return;
    const timer = window.setInterval(() => st.reload(), 2000);
    return () => clearInterval(timer);
  }, [s?.autoUnlockPending]); // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (label: string, fn: () => Promise<unknown>, ok?: string) => {
    setMsg(null); setBusy(label);
    try { await fn(); if (ok) setMsg({ kind: 'ok', text: ok }); st.reload(); onChanged(); } catch (e) { setMsg({ kind: 'error', text: e }); } finally { setBusy(null); }
  };
  if (!s) return st.error ? <ErroCartao titulo={t('conta.erro.carregar')} erro={st.error} onTentarDeNovo={st.reload} /> : <Loading />;
  const here = passkeysHere(s.rpId);

  return (
    <>
      <AvisoDaTela msg={msg} titulo={t('conta.erro.salvar')} onFechar={() => setMsg(null)} />

      <section className="card">
        <h3>{t('conta.seg.protecao')}</h3>
        <ul className="sec-list">
          <li><span className="badge badge--ok">{t('conta.seg.cifrado')}</span> {t('conta.seg.cifradoBanco')}</li>
          <li><span className="badge badge--ok">{t('conta.seg.cifrado')}</span> {t('conta.seg.cifradoConteudo')}</li>
          {isolated && <li><span className="badge badge--ok">{t('conta.seg.soSeu')}</span> {t('conta.seg.isolado', { n: s.people!.count })}</li>}
          {s.motorVault
            ? <li><span className="badge badge--ok">{t('conta.seg.cifrado')}</span> {t('conta.seg.cifradoEquipe')}</li>
            : <li><span className="badge">{t('conta.seg.semEquipe')}</span> {t('conta.seg.semEquipeTexto')}</li>}
        </ul>
        <p className="hint">{s.lock.enabled ? t('conta.seg.chaveNaMemoria') : t('conta.seg.chaveAoLado')} {t('conta.seg.discoRecomendado')}</p>
      </section>

      {admin && s.mode === 'local' && s.protected && (
        <LockCard s={s} busy={busy === 'lock'} onSet={(on) => void act('lock', () => api.put('/api/security/lock', { enabled: on }),
          on ? t('conta.seg.trancamentoLigadoOk') : t('conta.seg.trancamentoDesligadoOk'))} />
      )}

      {/* rc.27: o que a equipe de IA faz com os seus dados (não treinar; busca privada) */}
      <PrivacidadeCard />
      {/* rc.47: a Lei DPDP da Índia (o dono do workspace responde pelos dados de quem usa) */}
      {me.role === 'owner' && <DpdpConfigCard onChanged={onChanged} />}

      <section className="card" id="cfg-seg-senha">
        <h3>{t('conta.senha.rotulo')}</h3>
        <form className="row row--wrap" onSubmit={(e) => {
          e.preventDefault();
          if (pw.next !== pw.confirm) return setMsg({ kind: 'error', text: t('conta.senha.novasDiferentes') });
          void act('senha', async () => { await api.post('/api/security/password', { current: pw.current, next: pw.next }); setPw({ current: '', next: '', confirm: '' }); }, t('conta.seg.senhaAlterada'));
        }}>
          <label className="field">{t('conta.senha.atual')}<input required type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} /></label>
          <label className="field">{t('conta.senha.nova')}<input required type="password" autoComplete="new-password" minLength={s.minPassword} value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} /></label>
          <label className="field">{t('conta.seg.repita')}<input required type="password" autoComplete="new-password" minLength={s.minPassword} value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} /></label>
          <button className="btn btn--primary" disabled={busy === 'senha'}>{busy === 'senha' ? t('conta.acao.salvando') : t('conta.seg.trocarSenha')}</button>
        </form>
        <p className="hint">{t('conta.seg.senhaDica', { min: s.minPassword })}</p>
      </section>

      <IdleLock minutes={s.idleMinutes} owner busy={busy === 'idle'} onSave={(m, label) => void act('idle', () => api.put('/api/security/idle', { minutes: m }), label)} />

      {/* rc.42: as duas reservas, lado a lado na mesma lista: a frase e a senha do Ergon World (uma basta) */}
      <section className="card" id="cfg-seg-recuperacao">
        {!rec && <h3>{t('conta.seg.recuperacao')}</h3>}
        {rec ? (
          <div className="sec-reveal"><RecoveryReveal r={rec} onDone={() => { setRec(null); setMsg({ kind: 'ok', text: t('conta.seg.fraseConfirmada') }); st.reload(); onChanged(); }} onCancel={() => setRec(null)} /></div>
        ) : (
          <>
            <ul className="sec-rec">
              {s.worldRecovery?.available && <RecWorld s={s} busy={!!busy} onAct={(label, fn, ok) => void act(label, fn, ok)} />}
              <li>
                <span className="sec-rec__nome"><Icon name="pen" size={14} /> {isolated ? t('conta.seg.suaFrase') : t('conta.frase.titulo')}</span>
                {/* rc.51 (ponto 4): o estado da frase numa palavra do dicionário (a palavra antiga fica no título; i18n-ok: códigos do estado) */}
                {(s.phrase ?? s.recovery) ? <span title={t('conta.seg.confirmada')}><Estado e="feito" /></span>
                  : s.recovery ? <span title={t('conta.seg.fraseNenhuma')}><Estado e="desligado" /></span> : <span title={t('conta.seg.semFrase')}><Estado e="voce" /></span>}
                <p className="sec-rec__texto muted small">{(s.phrase ?? s.recovery) ? t('conta.seg.comFrase') : s.recovery ? t('conta.seg.fraseOpcional') : t('conta.seg.semFraseTexto')}</p>
                <button className="btn btn--sm" disabled={!!busy} onClick={() => void act('frase', async () => setRec(await api.post('/api/security/recovery/new')))}>{(s.phrase ?? s.recovery) ? t('conta.seg.gerarNova') : t('conta.seg.gerar')}</button>
              </li>
            </ul>
            <p className="hint">{s.worldRecovery?.available ? t('conta.seg.recuperacaoDica') : t('conta.seg.gerarDica')}</p>
          </>
        )}
      </section>

      <section className="card" id="cfg-seg-totp">
        <h3>{t('conta.seg.autenticador')}</h3>
        {s.totp ? (
          <>
            <p><Estado e="conectado" /> {t('conta.seg.totpLigadoTexto')}</p>
            <button className="btn btn--sm btn--ghost" disabled={!!busy} onClick={() => void act('totp-off', () => api.del('/api/security/totp'), t('conta.seg.totpDesligadoOk'))}>{t('conta.seg.desligar')}</button>
          </>
        ) : totp ? (
          <form className="totp" onSubmit={(e) => { e.preventDefault(); void act('totp', async () => { await api.post('/api/security/totp/confirm', { code: totp.code.replace(/\s/g, '') }); setTotp(null); }, t('conta.seg.totpLigadoOk')); }}>
            <img src={totp.qr} alt={t('conta.seg.qrAlt')} width={180} height={180} />
            <div>
              <p>{t('conta.seg.totpPasso1')}</p>
              <p className="muted small">{tn('conta.seg.semCamera', { chave: <code className="totp__secret">{totp.secret.replace(/(.{4})/g, '$1 ').trim()}</code> })}</p>
              <label className="field">{t('conta.seg.totpPasso2')}<input required autoFocus inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" value={totp.code} onChange={(e) => setTotp({ ...totp, code: e.target.value })} /></label>
              <div className="row"><button className="btn btn--primary btn--sm" disabled={!!busy}>{t('conta.seg.ligar')}</button><button type="button" className="btn btn--ghost btn--sm" onClick={() => setTotp(null)}>{t('conta.acao.cancelar')}</button></div>
            </div>
          </form>
        ) : (
          <>
            <p className="muted">{t('conta.seg.totpOpcional')}</p>
            <button className="btn btn--sm" disabled={!!busy} onClick={() => void act('totp-start', async () => { const r = await api.post<{ secret: string; qr: string }>('/api/security/totp/start'); setTotp({ secret: r.secret, qr: r.qr, code: '' }); })}>{t('conta.seg.configurar')}</button>
          </>
        )}
      </section>

      <section className="card" id="cfg-seg-passkeys">
        <h3>{t('conta.seg.passkeys')}</h3>
        <p className="muted small">{t('conta.seg.passkeysTexto')}</p>
        {s.passkeys.length > 0 && (
          <ul className="sec-rows">
            {s.passkeys.map((p) => (
              <li key={p.id}><b>{p.name}</b><span className="muted small">{t('conta.seg.passkeyLinha', { criada: when(p.created_at), uso: when(p.last_used_at) })}</span>
                <button className="btn btn--sm btn--ghost" disabled={!!busy} onClick={() => void act('pk-del', () => api.del(`/api/security/passkeys/${p.id}`), t('conta.seg.passkeyRemovida'))}>{t('conta.acao.remover')}</button></li>
            ))}
          </ul>
        )}
        {here ? (
          <form className="row row--wrap" onSubmit={(e) => { e.preventDefault(); void act('pk', async () => { await passkeyRegister(pkName.trim() || t('conta.seg.passkeyNomePadrao')); setPkName(''); }, t('conta.seg.passkeyCadastrada')); }}>
            <label className="field">{t('conta.seg.passkeyNome')}<input value={pkName} maxLength={60} placeholder={t('conta.seg.passkeyNomeExemplo')} onChange={(e) => setPkName(e.target.value)} /></label>
            <button className="btn btn--primary" disabled={!!busy}>{busy === 'pk' ? t('conta.seg.esperandoAparelho') : t('conta.seg.adicionarPasskey')}</button>
          </form>
        ) : <p className="hint warn">{tn('conta.seg.passkeysSoPor', { endereco: <a href={s.publicUrl}>{s.publicUrl}</a> })}</p>}
      </section>

      <NivelAprovacoes souDono={me.role === 'owner'} />
      <ChavesDaEquipe />
      <Liberacoes />
      <FluxosAprovacao souDono={me.role === 'owner'} />
      <FreioPontes />

      {s.mode === 'local' && (s.lock.enabled || isolated) && (
        <section className="card">
          <div className="row sec-toggle">
            <h3>{isolated ? t('conta.seg.abrirMeusDadosSozinho') : t('conta.seg.destrancarSozinho')}</h3>
            <AutoUnlockSwitch s={s} busy={!!busy} onOn={() => void act('auto-on', () => api.post('/api/security/auto-unlock'))}
              onOff={() => void act('auto-off', () => api.del('/api/security/auto-unlock'), t('conta.seg.autoDesligadoOk'))} />
          </div>
          {s.autoUnlock.length
            ? <p>{tn('conta.seg.autoLigadoEm', { onde: <b>{s.autoUnlock[0].label || t('conta.seg.esteComputador')}</b>, desde: when(s.autoUnlock[0].createdAt) })}</p>
            : s.autoUnlockPending ? <p className="muted">{s.agent ? t('conta.seg.autoLigandoAjudante') : t('conta.seg.autoLigandoEsperando')}</p>
            : <p>{t('conta.seg.autoDesligadoTexto')}</p>}
          {!s.autoUnlock.length && !s.agentConfigured && <p className="hint warn">{t('conta.seg.semAjudante')}</p>}
          <p className="hint">{t('conta.seg.cofreDica')}</p>
          {isolated && <p className="hint warn">{t('conta.seg.variasPessoas')}</p>}
        </section>
      )}

      {!admin && s.mode === 'local' && (
        <section className="card">
          <h3>{t('conta.seg.excluirTitulo')}</h3>
          <p className="muted">{TEXTO_EXCLUIR_CONTA}</p>
          <div className="sec-passo">
            <p><b>1. {TEXTO_ANTES_DE_EXCLUIR}</b></p>
            <BaixarMeusDados />
          </div>
          <p><b>{t('conta.seg.excluirPasso')}</b></p>
          {leaving === null
            ? <button className="btn btn--sm btn--ghost" disabled={!!busy} onClick={() => setLeaving('')}>{t('conta.seg.excluirComecar')}</button>
            : (
              <form className="lock-warn" onSubmit={(e) => { e.preventDefault(); void act('leave', async () => { await api.del('/api/me/account', { confirm: leaving }); location.hash = ''; location.reload(); }); }}>
                <label className="field">{t('conta.seg.excluirConfirmar', { usuario: me.user.username })}<input required autoFocus value={leaving} onChange={(e) => setLeaving(e.target.value)} /></label>
                <div className="row">
                  <button className="btn btn--danger btn--sm" disabled={busy === 'leave' || leaving !== me.user.username}>{busy === 'leave' ? t('conta.acao.excluindo') : t('conta.acao.excluirDeVez')}</button>
                  <button type="button" className="btn btn--ghost btn--sm" onClick={() => setLeaving(null)}>{t('conta.acao.cancelar')}</button>
                </div>
              </form>
            )}
        </section>
      )}

      <section className="card" id="cfg-seg-sessoes">
        <h3>{t('conta.seg.sessoes')}</h3>
        <ul className="sec-rows">
          {s.sessions.map((x) => (
            <li key={x.id}><b>{device(x.user_agent)}</b><span className="muted small">{t(x.current ? 'conta.seg.sessaoAtual' : 'conta.seg.sessaoOutra', { desde: when(x.created_at), uso: when(x.last_seen_at) })}</span>
              {!x.current && <button className="btn btn--sm btn--ghost" disabled={!!busy} onClick={() => void act('sess', () => api.del(`/api/security/sessions/${x.id}`), t('conta.seg.sessaoEncerrada'))}>{t('conta.seg.encerrar')}</button>}</li>
          ))}
        </ul>
      </section>
    </>
  );
}

/**
 * Trava por inatividade: desligada por padrão. Ligada, você diz depois de quanto tempo sem usar (minutos ou horas,
 * até 24 h). Só mouse e teclado contam; com a tela trancada, os agentes continuam trabalhando.
 */
function IdleLock({ minutes, owner, busy, onSave }: { minutes: number; owner: boolean; busy: boolean; onSave: (minutes: number, label: string) => void }) {
  const t = useT();
  const on = minutes > 0;
  const initUnit = minutes > 0 && minutes % 60 === 0 ? 'h' : 'min';
  const [unit, setUnit] = useState<'min' | 'h'>(initUnit);
  const [value, setValue] = useState(String(minutes > 0 ? (initUnit === 'h' ? minutes / 60 : minutes) : 15));
  useEffect(() => { if (minutes > 0) { const u = minutes % 60 === 0 ? 'h' : 'min'; setUnit(u); setValue(String(u === 'h' ? minutes / 60 : minutes)); } }, [minutes]);
  const n = Math.round(Number(value.replace(',', '.')) * (unit === 'h' ? 60 : 1));
  const valid = Number.isFinite(n) && n >= 1 && n <= 24 * 60;
  const text = (m: number) => (m % 60 === 0 ? t('conta.trava.h', { h: m / 60 }) : m > 60 ? t('conta.trava.hMin', { h: Math.floor(m / 60), min: m % 60 }) : t('conta.trava.min', { min: m }));
  return (
    <section className="card">
      <header className="row">
        <h3>{t('conta.trava.titulo')}</h3>
        <button role="switch" aria-checked={on} aria-label={t('conta.trava.aria')} className={`switch ${on ? 'switch--on' : ''}`} disabled={!owner || busy}
          onClick={() => onSave(on ? 0 : (valid ? n : 15), on ? t('conta.trava.desligadaOk') : t('conta.trava.ligadaOk', { tempo: text(valid ? n : 15) }))}>
          <span className="switch__knob" /><span className="switch__txt">{on ? t('conta.trava.ligada') : t('conta.trava.desligada')}</span>
        </button>
      </header>
      {on ? (
        <div className="row row--wrap">
          <label className="field field--inline">{tn('conta.trava.depoisDe', {
            campo: (
              <>
                <input type="number" min={1} max={unit === 'h' ? 24 : 1440} step={unit === 'h' ? 0.5 : 1} value={value} disabled={!owner} onChange={(e) => setValue(e.target.value)} style={{ width: 80 }} />
                <select value={unit} disabled={!owner} onChange={(e) => setUnit(e.target.value as 'min' | 'h')}>
                  <option value="min">{t('conta.trava.minutos')}</option><option value="h">{t('conta.trava.horas')}</option>
                </select>
              </>
            ),
          })}</label>
          <button className="btn btn--sm" disabled={!owner || busy || !valid || n === minutes} onClick={() => onSave(n, t('conta.trava.ajustadaOk', { tempo: text(n) }))}>{t('conta.acao.salvar')}</button>
          {!valid && <span className="hint warn">{t('conta.trava.limites')}</span>}
        </div>
      ) : (
        <p className="muted">{t('conta.trava.desligadaTexto')}</p>
      )}
      <p className="hint">{t('conta.trava.dica')}</p>
    </section>
  );
}

/** rc.50 (item 3): o nível de aprovações do workspace (livre, equilibrado, restrito). */
function NivelAprovacoes({ souDono }: { souDono: boolean }) {
  const t = useT();
  const r = useResource<{ nivel: 'livre' | 'equilibrado' | 'restrito' }>('/api/aprovacoes/nivel', ['audit.created']);
  const [err, setErr] = useState<unknown>(null);
  const mudar = async (nivel: string) => { setErr(null); try { await api.put('/api/aprovacoes/nivel', { nivel }); r.reload(); } catch (e) { setErr(e); } };
  const atual = r.data?.nivel;
  return (
    <section className="card">
      <h3>{t('conta.nivel.titulo')}</h3>
      <p className="muted small">{t('conta.nivel.texto')}</p>
      {atual === 'equilibrado' && souDono && <p className="hint small" role="note">{t('conta.nivel.oferta')}</p>}
      <div className="nivel-aprov" role="radiogroup" aria-label={t('conta.nivel.titulo')}>
        {(['livre', 'equilibrado', 'restrito'] as const).map((n) => (
          <label key={n} className={`nivel-aprov__op${atual === n ? ' is-on' : ''}`}>
            <input type="radio" name="nivel-aprov" checked={atual === n} disabled={!souDono || !atual} onChange={() => void mudar(n)} />
            <span><b>{t(`conta.nivel.${n}`)}</b><span className="muted small">{t(`conta.nivel.${n}Texto`)}</span></span>
          </label>
        ))}
      </div>
      {!souDono && <p className="muted small">{t('conta.nivel.soDono')}</p>}
      {err != null && <ErroCartao titulo={t('conta.erro.salvar')} erro={err} />}
    </section>
  );
}

/** rc.50 (item 11): o que a pessoa liberou sem perguntar (programas que só calculam), para ver e revogar. */
function Liberacoes() {
  const t = useT();
  const r = useResource<Array<{ id: string; tipo: string; escopo: 'conversa' | 'agente' | 'equipe'; agente: string | null; expires_at: string | null }>>('/api/liberacoes', ['proposals.changed', 'audit.created']);
  const [err, setErr] = useState<unknown>(null);
  const revogar = async (id: string) => { setErr(null); try { await api.del(`/api/liberacoes/${id}`); r.reload(); } catch (e) { setErr(e); } };
  return (
    <section className="card">
      <h3>{t('conta.liberacoes.titulo')}</h3>
      <p className="muted small">{t('conta.liberacoes.texto')}</p>
      {!r.data?.length ? <p className="muted small">{r.error ?? t('conta.liberacoes.nenhuma')}</p> : (
        <ul className="sec-rows">
          {r.data.map((l) => (
            <li key={l.id}><b>{t('conta.liberacoes.calcula')}</b>
              <span className="muted small">{[l.escopo === 'agente' ? t('conta.liberacoes.agente', { nome: l.agente ?? '' }) : t(`conta.liberacoes.${l.escopo}`), l.expires_at && t('conta.liberacoes.ate', { quando: fmtDataHora(l.expires_at) })].filter(Boolean).join(' · ')}</span>
              <button className="btn btn--sm btn--ghost" onClick={() => void revogar(l.id)}>{t('conta.liberacoes.revogar')}</button>
            </li>
          ))}
        </ul>
      )}
      {err != null && <ErroCartao titulo={t('conta.erro.salvar')} erro={err} />}
    </section>
  );
}

/** rc.50 (item 14): fluxos de aprovação por regra (quem aprova o quê), a ausência e o registro exportável. */
const TIPOS_FLUXO = ['envio', 'gasto', 'conta', 'apagar', 'programa', 'acesso', 'agente', 'rotina', 'tarefa', 'setor', 'regra', 'ajuste'] as const;
function FluxosAprovacao({ souDono }: { souDono: boolean }) {
  const t = useT();
  const pessoas = useResource<PessoaAprova[]>('/api/aprovacoes/pessoas', []).data ?? [];
  const r = useResource<Array<{ id: string; nome: string; ativo: boolean; descricao: string; escopo: { tipos?: TipoCartao[]; valorMin?: number } }>>('/api/aprovacoes/fluxos', ['audit.created']);
  const [err, setErr] = useState<unknown>(null);
  const [novo, setNovo] = useState(false);
  const [nome, setNome] = useState('');
  const [tipos, setTipos] = useState<string[]>([]);
  const [valor, setValor] = useState('');
  const [separacao, setSeparacao] = useState(false);
  const [ate, setAte] = useState('');
  const [subst, setSubst] = useState('');
  const fazer = async (f: () => Promise<unknown>) => { setErr(null); try { await f(); r.reload(); return true; } catch (e) { setErr(e); return false; } };
  if (pessoas.length < 2) return null;
  return (
    <section className="card">
      <h3>{t('conta.fluxos.titulo')}</h3>
      <p className="muted small">{t('conta.fluxos.texto')}</p>
      {!r.data?.length ? <p className="muted small">{r.error ?? t('conta.fluxos.nenhum')}</p> : (
        <ul className="sec-rows">
          {r.data.map((f) => (
            <li key={f.id}><b>{f.nome}</b>
              <span className="muted small">{[f.escopo.tipos?.length ? f.escopo.tipos.map((x) => t(`conversas.cartao.tipo.${x as TipoCartao}`)).join(', ') : t('conta.fluxos.todos'),
                f.escopo.valorMin !== undefined ? t('conta.fluxos.acima', { valor: f.escopo.valorMin }) : null, f.descricao].filter(Boolean).join(' · ')}</span>
              {souDono && <>
                <button className="btn btn--sm btn--ghost" onClick={() => void fazer(() => api.patch(`/api/aprovacoes/fluxos/${f.id}`, { ativo: !f.ativo }))}>{t(f.ativo ? 'conta.fluxos.desligar' : 'conta.fluxos.ligar')}</button>
                <button className="btn btn--sm btn--ghost" onClick={() => void fazer(() => api.del(`/api/aprovacoes/fluxos/${f.id}`))}>{t('conta.fluxos.apagar')}</button>
              </>}
            </li>
          ))}
        </ul>
      )}
      {souDono && !novo && <button className="btn btn--sm" onClick={() => setNovo(true)}>{t('conta.fluxos.novo')}</button>}
      {souDono && novo && (
        <div className="fluxo-form">
          <label className="fluxo-form__logica"><span>{t('conta.fluxos.nome')}</span><input value={nome} maxLength={80} onChange={(e) => setNome(e.target.value)} /></label>
          <fieldset className="fluxo-form__pessoas"><legend>{t('conta.fluxos.quais')}</legend>
            {TIPOS_FLUXO.map((x) => (
              <label key={x} className="fluxo-form__pessoa"><input type="checkbox" checked={tipos.includes(x)} onChange={(e) => setTipos((l) => (e.target.checked ? [...l, x] : l.filter((y) => y !== x)))} />{t(`conversas.cartao.tipo.${x}`)}</label>
            ))}
          </fieldset>
          <label className="fluxo-form__logica"><span>{t('conta.fluxos.valorMin')}</span><input type="number" min={0} value={valor} onChange={(e) => setValor(e.target.value)} /></label>
          <label className="fluxo-form__pessoa"><input type="checkbox" checked={separacao} onChange={(e) => setSeparacao(e.target.checked)} />{t('conta.fluxos.separacao')}</label>
          <EscolherAprovadores pessoas={pessoas} onCancelar={() => setNovo(false)} onEnviar={async (fluxo) => {
            const ok = await fazer(() => api.post('/api/aprovacoes/fluxos', { nome: nome.trim() || t('conta.fluxos.semNome'),
              escopo: { ...(tipos.length ? { tipos } : {}), ...(valor !== '' ? { valorMin: Number(valor) } : {}) }, fluxo: { ...fluxo, separacao } }));
            if (ok) { setNovo(false); setNome(''); setTipos([]); setValor(''); setSeparacao(false); }
          }} />
        </div>
      )}
      <h4>{t('conta.fluxos.ausencia')}</h4>
      <p className="muted small">{t('conta.fluxos.ausenciaTexto')}</p>
      <div className="fluxo-form__logica">
        <input type="date" value={ate} onChange={(e) => setAte(e.target.value)} aria-label={t('conta.fluxos.ate')} />
        <select value={subst} onChange={(e) => setSubst(e.target.value)} aria-label={t('conta.fluxos.substituto')}>
          <option value="">{t('conta.fluxos.substituto')}</option>
          {pessoas.filter((p) => p.papel !== 'viewer').map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
        </select>
        <button className="btn btn--sm" disabled={!ate || !subst} onClick={() => void fazer(() => api.put('/api/aprovacoes/ausencia', { ate: new Date(`${ate}T23:59:59`).toISOString(), substituto: subst }))}>{t('conta.fluxos.marcar')}</button>
        <button className="btn btn--sm btn--ghost" onClick={() => void fazer(() => api.put('/api/aprovacoes/ausencia', {}))}>{t('conta.fluxos.voltei')}</button>
      </div>
      {souDono && <p><a className="btn btn--sm btn--ghost" href="/api/aprovacoes/registro.csv" download>{t('conta.fluxos.registro')}</a></p>}
      {err != null && <ErroCartao titulo={t('conta.erro.salvar')} erro={err} />}
    </section>
  );
}

/**
 * Chaves, senhas e tokens que a equipe pediu e você informou num cartão protegido: só os nomes (o valor nunca volta à
 * tela), para quê e quando; apagar tira do cofre da equipe. A senha de administrador guardada aparece aqui também.
 */
function ChavesDaEquipe() {
  const t = useT();
  const r = useResource<{ disponivel: boolean; sudo: boolean; chaves: Array<{ nome: string; motivo: string; quando: string; agente: string }> }>('/api/seguranca/chaves', ['audit.created']);
  const [apagar, setApagar] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  const x = r.data;
  const confirmar = async () => {
    const nome = apagar; if (!nome) return;
    setBusy(true); setErr(null);
    try { await api.del(`/api/seguranca/chaves/${nome}`); setApagar(null); r.reload(); } catch (e) { setErr(e); } finally { setBusy(false); }
  };
  return (
    <section className="card">
      <h3>{t('conta.chaves.titulo')}</h3>
      <p className="muted small">{t('conta.chaves.texto')}</p>
      {!x ? <p className="muted small">{r.error ?? t('conta.chaves.lendo')}</p>
        : !x.disponivel ? <p className="hint small">{t('conta.chaves.indisponivel')}</p>
        : !x.chaves.length && !x.sudo ? <p className="muted small">{t('conta.chaves.nenhuma')}</p>
        : (
          <ul className="sec-rows">
            {x.chaves.map((c) => (
              <li key={c.nome}><b className="mono">{c.nome}</b>
                <span className="muted small">{[c.motivo, c.agente && t('conta.chaves.pedidaPor', { nome: c.agente }), c.quando && fmtDataHora(c.quando)].filter(Boolean).join(' · ')}</span>
                <button className="btn btn--sm btn--ghost" onClick={() => setApagar(c.nome)}><Icon name="trash" size={13} /> {t('conta.chaves.apagar')}</button>
              </li>
            ))}
            {x.sudo && (
              <li><b>{t('conta.chaves.sudo')}</b><span className="muted small">{t('conta.chaves.sudoTexto')}</span>
                <button className="btn btn--sm btn--ghost" onClick={() => setApagar('SUDO_PASSWORD')}><Icon name="trash" size={13} /> {t('conta.chaves.apagar')}</button>
              </li>
            )}
          </ul>
        )}
      {apagar && (
        <ConfirmPopup title={apagar === 'SUDO_PASSWORD' ? t('conta.chaves.apagarSudoTitulo') : t('conta.chaves.apagarTitulo', { nome: apagar })} confirmLabel={busy ? t('conta.chaves.apagando') : t('conta.chaves.apagar')}
          onConfirm={() => void confirmar()} onCancel={() => setApagar(null)}>
          <p>{t('conta.chaves.apagarCorpo')}</p>
        </ConfirmPopup>
      )}
      {err != null && <ErroCartao titulo={t('conta.erro.salvar')} erro={err} />}
    </section>
  );
}
