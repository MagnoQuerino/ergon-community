// Configurações › Aparência (rc.51): o tema da plataforma. Cores da empresa viram a paleta inteira, com prévia ao vivo;
// fonte, tamanho, densidade, cantos e largura. O nome e a logo do Ergon não mudam.
import { useEffect, useState } from 'react';
import { FONTES_DO_TEMA, temaDaEmpresa, validarTemaPlataforma, type AjusteDoTema, type TemaPlataforma } from '../../../shared/tema-plataforma.ts';
import { api, errMsg, postForFile, salvarArquivo } from '../lib/api.ts';
import { carregarAparencia, preverTema, type Aparencia } from '../lib/tema-plataforma.ts';
import { t } from '../i18n/index.ts';

const VAZIO: TemaPlataforma = { claro: {}, escuro: {} };

export function AparenciaPanel() {
  const [a, setA] = useState<Aparencia | null>(null);
  const [cores, setCores] = useState<string[]>(['#1d184b', '#1f5b6b', '#b88b5b']);
  const [rascunho, setRascunho] = useState<TemaPlataforma | null>(null);
  const [ajustes, setAjustes] = useState<AjusteDoTema[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const recarregar = async () => setA(await carregarAparencia());
  useEffect(() => { void recarregar(); return () => preverTema(null); }, []);
  // prévia ao vivo: o que está sendo montado aparece na tela inteira, sem gravar
  useEffect(() => { preverTema(rascunho); }, [rascunho]);

  const base = (): TemaPlataforma => rascunho ?? a?.pessoal ?? a?.empresa?.tema ?? VAZIO;
  const mudar = (p: Partial<TemaPlataforma>) => {
    const v = validarTemaPlataforma({ ...base(), ...p });
    if (v.ok) { setRascunho(v.tema); setAjustes(v.ajustes); }
  };
  const gerar = () => { const tema = temaDaEmpresa(cores, base().nome); setRascunho({ ...base(), ...tema }); setAjustes([]); };
  const feito = (m: string) => { setMsg(m); setErr(null); };
  const usarPraMim = async () => {
    try { const r = await api.put<{ ajustes: AjusteDoTema[] }>('/api/aparencia/pessoal', { tema: rascunho }); setAjustes(r.ajustes); setRascunho(null); await recarregar(); feito(t('configuracoes.aparencia.salvo')); }
    catch (e) { setErr(errMsg(e)); }
  };
  const usarPraTodos = async () => {
    try { await api.put('/api/aparencia/empresa', { tema: rascunho }); setRascunho(null); await recarregar(); feito(t('configuracoes.aparencia.salvoTodos')); }
    catch (e) { setErr(errMsg(e)); }
  };
  const padrao = async () => {
    try { await api.put('/api/aparencia/pessoal', { tema: null }); setRascunho(null); setAjustes([]); await recarregar(); feito(t('configuracoes.aparencia.voltou')); }
    catch (e) { setErr(errMsg(e)); }
  };
  const exportar = async () => {
    try { const r = await postForFile('/api/aparencia/exportar', { tema: base() }); salvarArquivo(r.blob, 'tema.ergon'); }
    catch (e) { setErr(errMsg(e)); }
  };
  const permitir = async (pessoal: boolean) => {
    try { await api.put('/api/aparencia/permissao', { pessoal }); await recarregar(); } catch (e) { setErr(errMsg(e)); }
  };
  if (!a) return null;
  const tm = base();

  return (
    <section className="card aparencia" aria-labelledby="aparencia-titulo">
      <h2 id="aparencia-titulo">{t('configuracoes.aparencia.titulo')}</h2>
      {a.empresa && <p className="muted">{t('configuracoes.aparencia.daEmpresa', { nome: a.empresa.titulo })}</p>}
      {!a.pessoalPermitido && !a.podeAdministrar && <p className="muted">{t('configuracoes.aparencia.travado')}</p>}

      <fieldset className="aparencia__cores" disabled={!a.pessoalPermitido && !a.podeAdministrar}>
        <legend>{t('configuracoes.aparencia.cores')}</legend>
        <div className="row">
          {cores.map((c, i) => (
            <label key={i} className="aparencia__cor">
              <span className="sr-only">{t('configuracoes.aparencia.cor', { n: i + 1 })}</span>
              <input type="color" value={c} onChange={(e) => setCores(cores.map((x, j) => (j === i ? e.target.value : x)))} />
            </label>
          ))}
          <button className="btn" onClick={gerar}>{t('configuracoes.aparencia.gerar')}</button>
        </div>
      </fieldset>

      <div className="aparencia__grade">
        <label>{t('configuracoes.aparencia.fonte')}
          <select value={tm.fonte ?? 'sistema'} onChange={(e) => mudar({ fonte: e.target.value as TemaPlataforma['fonte'] })}>
            {(Object.keys(FONTES_DO_TEMA) as Array<keyof typeof FONTES_DO_TEMA>).map((f) => <option key={f} value={f}>{t(`configuracoes.aparencia.fontes.${f}`)}</option>)}
          </select>
        </label>
        <label>{t('configuracoes.aparencia.tamanho')}
          <select value={tm.tamanho ?? 'normal'} onChange={(e) => mudar({ tamanho: e.target.value as TemaPlataforma['tamanho'] })}>
            {(['pequeno', 'normal', 'grande'] as const).map((x) => <option key={x} value={x}>{t(`configuracoes.aparencia.tamanhos.${x}`)}</option>)}
          </select>
        </label>
        <label>{t('configuracoes.aparencia.densidade')}
          <select value={tm.densidade ?? 'normal'} onChange={(e) => mudar({ densidade: e.target.value as TemaPlataforma['densidade'] })}>
            {(['compacto', 'normal', 'espacoso'] as const).map((x) => <option key={x} value={x}>{t(`configuracoes.aparencia.densidades.${x}`)}</option>)}
          </select>
        </label>
        <label>{t('configuracoes.aparencia.largura')}
          <select value={tm.largura ?? 'normal'} onChange={(e) => mudar({ largura: e.target.value as TemaPlataforma['largura'] })}>
            {(['estreita', 'normal', 'larga'] as const).map((x) => <option key={x} value={x}>{t(`configuracoes.aparencia.larguras.${x}`)}</option>)}
          </select>
        </label>
        <label>{t('configuracoes.aparencia.cantos')}
          <input type="range" min={0} max={20} value={tm.raio ?? 10} onChange={(e) => mudar({ raio: Number(e.target.value) })} />
        </label>
      </div>

      {ajustes.length > 0 && (
        <details className="secao-recolhida">
          <summary>{t('configuracoes.aparencia.ajustes', { n: ajustes.length })}</summary>
          <ul>{ajustes.map((x, i) => <li key={i}>{t('configuracoes.aparencia.ajuste', { modo: t(`configuracoes.aparencia.modos.${x.modo}`), de: x.antes, para: x.depois })}</li>)}</ul>
        </details>
      )}

      <div className="row aparencia__acoes">
        {rascunho && a.pessoalPermitido && <button className="btn btn--primary" onClick={() => void usarPraMim()}>{t('configuracoes.aparencia.usarPraMim')}</button>}
        {rascunho && a.podeAdministrar && <button className="btn" onClick={() => void usarPraTodos()}>{t('configuracoes.aparencia.usarPraTodos')}</button>}
        {rascunho && <button className="btn btn--ghost" onClick={() => { setRascunho(null); setAjustes([]); }}>{t('configuracoes.aparencia.descartar')}</button>}
        {!rascunho && a.pessoal && <button className="btn btn--ghost" onClick={() => void padrao()}>{t('configuracoes.aparencia.padrao')}</button>}
        <button className="btn btn--ghost" onClick={() => void exportar()}>{t('configuracoes.aparencia.exportar')}</button>
      </div>
      {a.podeAdministrar && (
        <label className="check">
          <input type="checkbox" checked={a.pessoalPermitido} onChange={(e) => void permitir(e.target.checked)} /> {t('configuracoes.aparencia.cadaPessoa')}
        </label>
      )}
      {msg && <p className="ok" role="status">{msg}</p>}
      {err && <p className="err" role="alert">{err}</p>}
    </section>
  );
}
