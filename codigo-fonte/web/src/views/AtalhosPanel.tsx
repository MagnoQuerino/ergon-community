import { useEffect, useMemo, useRef, useState } from 'react';
import { useT } from '../i18n/index.ts';
import { ACOES, GRUPOS, PREF_PADRAO, comboDe, conflitosDe, mapaDe, setGravando, validar, type Conjunto, type PrefAtalhos } from '../lib/atalhos.ts';
import { savePrefs, usePrefs } from '../lib/prefs.ts';
import { Icon } from '../components/Icon.tsx';

/**
 * Configurações › Atalhos (rc.50, item 8): a lista com busca; clicar em "Gravar" e apertar as teclas grava (o validador
 * recusa o reservado e o que já é de outra ação, e avisa o que o navegador usa); voltar ao padrão por atalho e todos;
 * desligar todos; o conjunto (Padrão, Mínimo, Teclado de lista); exportar e importar (o que conflita aparece antes).
 */
export function AtalhosPanel() {
  const t = useT();
  const prefs = usePrefs();
  const p: PrefAtalhos = prefs.atalhos ?? PREF_PADRAO;
  const mapa = useMemo(() => mapaDe(p), [p]);
  const [busca, setBusca] = useState('');
  const [gravando, setGrav] = useState<string | null>(null);
  const [aviso, setAviso] = useState<{ id: string; texto: string; erro: boolean } | null>(null);
  const [importado, setImportado] = useState<{ meus: Record<string, string | null>; conflitos: ReturnType<typeof conflitosDe> } | null>(null);
  const arquivo = useRef<HTMLInputElement>(null);
  const salvar = (x: Partial<PrefAtalhos>) => savePrefs({ atalhos: { ...p, ...x } });
  const nome = (id: string) => t(`configuracoes.atalhos.acao.${id}` as 'configuracoes.atalhos.acao.paleta');

  // gravando: a próxima tecla (com modificador) vira o atalho; Esc cancela
  useEffect(() => {
    if (!gravando) return;
    setGravando(true);
    const on = (e: KeyboardEvent) => {
      e.preventDefault(); e.stopPropagation();
      if (e.key === 'Escape') { setGrav(null); return; }
      const c = comboDe(e);
      if (!c) return;
      const v = validar(c, gravando, mapa);
      if (!v.ok) {
        setAviso({ id: gravando, erro: true, texto: v.motivo === 'conflito' ? t('configuracoes.atalhos.conflito', { combo: c, acao: nome(v.com!) }) : t('configuracoes.atalhos.reservado', { combo: c }) });
        return;
      }
      salvar({ meus: { ...p.meus, [gravando]: c } });
      setAviso(v.aviso ? { id: gravando, erro: false, texto: t(`configuracoes.atalhos.aviso.${v.aviso}`, { combo: c }) } : null);
      setGrav(null);
    };
    addEventListener('keydown', on, true);
    return () => { removeEventListener('keydown', on, true); setGravando(false); };
  }, [gravando, mapa]); // eslint-disable-line react-hooks/exhaustive-deps

  const q = busca.trim().toLowerCase();
  const exportar = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ ergonAtalhos: 1, conjunto: p.conjunto, meus: p.meus }, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = 'ergon-atalhos.json'; a.click(); URL.revokeObjectURL(url);
  };
  const importar = async (f: File) => {
    try {
      const j = JSON.parse(await f.text()) as { meus?: Record<string, string | null> };
      const meus = j.meus && typeof j.meus === 'object' ? j.meus : {};
      setImportado({ meus, conflitos: conflitosDe(meus, p) });
    } catch { setAviso({ id: '', erro: true, texto: t('configuracoes.atalhos.arquivoInvalido') }); }
  };
  const aplicarImportado = () => {
    if (!importado) return;
    const ruins = new Set(importado.conflitos.map((c) => c.acao));
    salvar({ meus: { ...p.meus, ...Object.fromEntries(Object.entries(importado.meus).filter(([k]) => !ruins.has(k))) } });
    setImportado(null);
  };

  return (
    <section className="card atalhos" id="cfg-atalhos">
      <h3><Icon name="grid" size={16} /> {t('configuracoes.atalhos.titulo')}</h3>
      <p className="muted small">{t('configuracoes.atalhos.texto')}</p>
      <div className="atalhos__topo">
        <label className="row small">{t('configuracoes.atalhos.conjunto')}
          <select value={p.conjunto} onChange={(e) => salvar({ conjunto: e.target.value as Conjunto })}>
            {(['padrao', 'minimo', 'lista'] as const).map((c) => <option key={c} value={c}>{t(`configuracoes.atalhos.conjuntos.${c}`)}</option>)}
          </select>
        </label>
        <label className="row small"><input type="checkbox" checked={p.desligados} onChange={(e) => salvar({ desligados: e.target.checked })} /> {t('configuracoes.atalhos.desligarTodos')}</label>
        <input className="input" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder={t('configuracoes.atalhos.buscar')} aria-label={t('configuracoes.atalhos.buscar')} />
      </div>
      {GRUPOS.map((g) => {
        const lista = ACOES.filter((a) => a.grupo === g && (!q || nome(a.id).toLowerCase().includes(q) || (mapa.get(a.id) ?? '').toLowerCase().includes(q)));
        if (!lista.length) return null;
        return (
          <div key={g} className="atalhos__grupo">
            <h4>{t(`configuracoes.atalhos.grupo.${g}`)}</h4>
            <ul className="atalhos__lista">
              {lista.map((a) => (
                <li key={a.id} className="atalhos__item">
                  <span className="atalhos__nome">{nome(a.id)}</span>
                  <span className="atalhos__tecla">{gravando === a.id ? <em>{t('configuracoes.atalhos.aperte')}</em> : mapa.get(a.id) ? <kbd>{mapa.get(a.id)}</kbd> : <span className="muted small">{t('configuracoes.atalhos.semAtalho')}</span>}</span>
                  <span className="atalhos__acoes">
                    <button type="button" className="btn btn--sm btn--ghost" onClick={() => { setAviso(null); setGrav(gravando === a.id ? null : a.id); }}>{gravando === a.id ? t('configuracoes.atalhos.cancelar') : t('configuracoes.atalhos.gravar')}</button>
                    {a.id in p.meus && <button type="button" className="btn btn--sm btn--ghost" onClick={() => { const { [a.id]: _x, ...resto } = p.meus; salvar({ meus: resto }); }}>{t('configuracoes.atalhos.padrao')}</button>}
                    {mapa.has(a.id) && <button type="button" className="btn btn--sm btn--ghost" onClick={() => salvar({ meus: { ...p.meus, [a.id]: null } })}>{t('configuracoes.atalhos.tirar')}</button>}
                  </span>
                  {aviso?.id === a.id && <p className={`small ${aviso.erro ? 'error' : 'hint warn'}`} role={aviso.erro ? 'alert' : 'status'}>{aviso.texto}</p>}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      <div className="atalhos__pe">
        <button type="button" className="btn btn--sm" onClick={() => salvar({ meus: {}, conjunto: 'padrao', desligados: false })}>{t('configuracoes.atalhos.todosPadrao')}</button>
        <button type="button" className="btn btn--sm btn--ghost" onClick={exportar}>{t('configuracoes.atalhos.exportar')}</button>
        <button type="button" className="btn btn--sm btn--ghost" onClick={() => arquivo.current?.click()}>{t('configuracoes.atalhos.importar')}</button>
        <input ref={arquivo} type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void importar(f); e.target.value = ''; }} />
      </div>
      {aviso && !aviso.id && <p className="error small" role="alert">{aviso.texto}</p>}
      {importado && (
        <div className="atalhos__importado" role="dialog" aria-label={t('configuracoes.atalhos.importar')}>
          {importado.conflitos.length ? (
            <>
              <p className="small">{t('configuracoes.atalhos.importarConflitos', { n: importado.conflitos.length })}</p>
              <ul className="small">{importado.conflitos.map((c) => <li key={c.acao}><kbd>{c.combo}</kbd> · {ACOES.some((a) => a.id === c.acao) ? nome(c.acao) : c.acao} — {t(`configuracoes.atalhos.motivo.${c.motivo as 'conflito'}`)}{c.com ? ` (${nome(c.com)})` : ''}</li>)}</ul>
            </>
          ) : <p className="small">{t('configuracoes.atalhos.importarOk')}</p>}
          <div className="row">
            <button type="button" className="btn btn--sm btn--primary" onClick={aplicarImportado}>{t('configuracoes.atalhos.aplicar')}</button>
            <button type="button" className="btn btn--sm btn--ghost" onClick={() => setImportado(null)}>{t('configuracoes.atalhos.cancelar')}</button>
          </div>
        </div>
      )}
    </section>
  );
}

/** A folha de atalhos (`?` fora de um campo): só leitura, com o caminho para trocar. */
export function FolhaDeAtalhos({ onClose, onConfigurar }: { onClose: () => void; onConfigurar: () => void }) {
  const t = useT();
  const prefs = usePrefs();
  const mapa = mapaDe(prefs.atalhos ?? PREF_PADRAO);
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); onClose(); } };
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  }, [onClose]);
  return (
    <div className="folha-atalhos__fundo" onClick={onClose}>
      <div className="folha-atalhos" role="dialog" aria-modal="true" aria-label={t('configuracoes.atalhos.folha')} onClick={(e) => e.stopPropagation()}>
        <div className="folha-atalhos__cab">
          <h3>{t('configuracoes.atalhos.folha')}</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={t('configuracoes.atalhos.fechar')}><Icon name="x" size={16} /></button>
        </div>
        <div className="folha-atalhos__corpo">
          {GRUPOS.map((g) => {
            const lista = ACOES.filter((a) => a.grupo === g && mapa.has(a.id));
            if (!lista.length) return null;
            return (
              <div key={g}>
                <h4>{t(`configuracoes.atalhos.grupo.${g}`)}</h4>
                <ul>{lista.map((a) => <li key={a.id}><span>{t(`configuracoes.atalhos.acao.${a.id}` as 'configuracoes.atalhos.acao.paleta')}</span><kbd>{mapa.get(a.id)}</kbd></li>)}</ul>
              </div>
            );
          })}
        </div>
        <button type="button" className="btn btn--sm" onClick={onConfigurar}>{t('configuracoes.atalhos.trocar')}</button>
      </div>
    </div>
  );
}
