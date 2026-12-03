// A legenda da Cidade (rc.51, padronização, ponto 12): a marca que aparece sobre a cabeça do agente e a palavra dela no
// dicionário de estados (lib/estados.ts). Ver iso/marcas.ts.
import { useState } from 'react';
import { LEGENDA_DA_CIDADE, MARK_ROWS, corDaMarca, type Marca } from '../iso/marcas.ts';
import { THEMES, type ThemeId } from '../iso/theme.ts';
import { useT } from '../i18n/index.ts';
import { Estado } from './Estado.tsx';
import { Icon } from './Icon.tsx';

const CHAVE = 'ergon.cidade.legenda';
const lerAberta = (): boolean => { try { return localStorage.getItem(CHAVE) !== '0'; } catch { return true; } };

/** A marca desenhada como na cena (os mesmos pixels e as cores do tema da cidade). */
export function MarcaDaCidade({ marca, themeId, size = 16 }: { marca: Marca; themeId: ThemeId; size?: number }) {
  const th = THEMES[themeId];
  const rows = MARK_ROWS[marca];
  const cor: Record<string, string> = { o: th.outline, c: corDaMarca(th, marca), g: th.outline };
  const w = rows[0].length; const h = rows.length;
  return (
    <svg className="legenda-cidade__marca" width={(size * w) / h} height={size} viewBox={`0 0 ${w} ${h}`} shapeRendering="crispEdges" aria-hidden="true">
      {rows.flatMap((row, j) => [...row].map((ch, i) => (cor[ch] ? <rect key={`${i}-${j}`} x={i} y={j} width={1} height={1} fill={cor[ch]} /> : null)))}
    </svg>
  );
}

export function LegendaCidade({ themeId }: { themeId: ThemeId }) {
  const t = useT();
  const [aberta, setAberta] = useState(lerAberta);
  const trocar = () => { const v = !aberta; setAberta(v); try { localStorage.setItem(CHAVE, v ? '1' : '0'); } catch { /* sem armazenamento: só não lembra */ } };
  return (
    <div className={`legenda-cidade${aberta ? ' is-open' : ''}`} role="group" aria-label={t('cidade.legenda.titulo')}>
      <button type="button" className="legenda-cidade__botao" onClick={trocar} aria-expanded={aberta} title={t(aberta ? 'cidade.legenda.recolher' : 'cidade.legenda.mostrar')}>
        <Icon name="help" size={14} /><span>{t('cidade.legenda.titulo')}</span>
      </button>
      {aberta && (
        <ul className="legenda-cidade__lista">
          {LEGENDA_DA_CIDADE.map((l) => <li key={l.marca}><MarcaDaCidade marca={l.marca} themeId={themeId} /><Estado e={l.estado} /></li>)}
        </ul>
      )}
    </div>
  );
}
