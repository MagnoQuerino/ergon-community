// "O que muda" (rc.51, padronização, peça 6): antes e depois, linha a linha, lado a lado ou em linha. O que não muda
// fica cinza. Ver lib/o-que-muda.ts.
import { useState, type ReactNode } from 'react';
import { resumoDaMudanca, type LinhaQueMuda } from '../lib/o-que-muda.ts';
import { useT } from '../i18n/index.ts';

export function OQueMuda({ titulo, linhas, semIguais }: { titulo?: ReactNode; linhas: LinhaQueMuda[]; semIguais?: boolean }) {
  const t = useT();
  const [emLinha, setEmLinha] = useState(false);
  const r = resumoDaMudanca(linhas);
  const mostrar = semIguais ? linhas.filter((l) => l.tipo !== 'igual') : linhas;
  return (
    <div className={`muda${emLinha ? ' muda--linha' : ''}`}>
      <div className="muda__cab">
        {titulo && <div className="muda__titulo">{titulo}</div>}
        <div className="muda__resumo">
          {r.muda > 0 && <span className="estado estado--atencao">{t('geral.muda.muda', { n: r.muda })}</span>}
          {r.nova > 0 && <span className="estado estado--sucesso">{t('geral.muda.nova', { n: r.nova })}</span>}
          {r.sai > 0 && <span className="estado estado--perigo">{t('geral.muda.sai', { n: r.sai })}</span>}
        </div>
        <div className="seg" role="group" aria-label={t('geral.muda.vista')}>
          <button className={emLinha ? undefined : 'is-on'} aria-pressed={!emLinha} onClick={() => setEmLinha(false)}>{t('geral.muda.ladoALado')}</button>
          <button className={emLinha ? 'is-on' : undefined} aria-pressed={emLinha} onClick={() => setEmLinha(true)}>{t('geral.muda.emLinha')}</button>
        </div>
      </div>
      <div className="muda__linhas" role="table">
        <div className="muda__l muda__l--cab" role="row">
          <span role="columnheader" /><span role="columnheader">{t('geral.muda.antes')}</span><span role="columnheader">{t('geral.muda.depois')}</span>
        </div>
        {mostrar.map((l) => (
          <div key={l.campo} className={`muda__l muda__l--${l.tipo}`} role="row">
            <span className="muda__campo" role="rowheader">{l.rotulo}</span>
            {l.tipo === 'igual'
              ? <span className="muda__igual" role="cell">{l.antes ?? '—'}</span>
              : <>
                  <span className={l.antes === null ? 'muda__vazio' : 'muda__antes'} role="cell">{l.antes !== null && <><b aria-hidden="true">−</b> {l.antes}</>}</span>
                  <span className={l.depois === null ? 'muda__vazio' : 'muda__depois'} role="cell">{l.depois !== null && <><b aria-hidden="true">+</b> {l.depois}</>}</span>
                </>}
          </div>
        ))}
      </div>
    </div>
  );
}
