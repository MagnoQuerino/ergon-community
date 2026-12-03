// "Comece aqui" (rc.51, padronização, ponto 14): os primeiros passos como cartões do modelo. Ver lib/comece-aqui.ts.
import { useT } from '../i18n/index.ts';
import { passosDoComeco, proximoPasso, type PassoId } from '../lib/comece-aqui.ts';
import type { View } from '../lib/types.ts';
import { Estado } from './Estado.tsx';
import { Icon } from './Icon.tsx';

/**
 * coord: o nome de quem coordena (o passo "Conversar com…"). onIr: abre a tela do passo ('conversa' abre a conversa com
 * quem coordena). compacto: no fim das boas-vindas, cartões menores e sem o título da lista.
 */
export function ComeceAqui({ coord, iaConectada, onIr, sem, compacto = false }: {
  coord: string; iaConectada: boolean; onIr: (v: View | 'conversa') => void; sem?: readonly PassoId[]; compacto?: boolean;
}) {
  const t = useT();
  const passos = passosDoComeco({ iaConectada, sem });
  const proximo = proximoPasso(passos);
  const feitos = passos.filter((p) => p.feito).length;
  return (
    <section className={`comece ${compacto ? 'comece--compacto' : ''}`} aria-labelledby="comece-titulo">
      <div className="comece__cab">
        <h3 id="comece-titulo">{t('ajuda.comece.titulo')}</h3>
        <span className="muted small">{t('ajuda.comece.progresso', { feitos, total: passos.length })}</span>
      </div>
      <ol className="comece__lista">
        {passos.map((p, i) => (
          <li key={p.id} className={`cmod cmod--${p.familia} comece__passo ${p.feito ? 'cmod--decidido comece__passo--feito' : ''} ${p.id === proximo ? 'comece__passo--proximo' : ''}`}>
            <div className="cmod__cab">
              <span className="cmod__selo" aria-hidden="true"><Icon name={p.icone} size={p.feito || compacto ? 20 : 24} /></span>
              <div className="cmod__txt">
                <span className="cmod__tipo">{t('ajuda.comece.passo', { n: i + 1 })}</span>
                <div className="cmod__titulo">{p.id === 'conversar' ? t('ajuda.comece.conversar.titulo', { nome: coord }) : t(`ajuda.comece.${p.id}.titulo`)}</div>
                {!p.feito && <div className="cmod__meta">{t(`ajuda.comece.${p.id}.texto`)}</div>}
              </div>
              {/* i18n-ok: o código do estado */}
              {p.feito && <Estado e="feito" />}
            </div>
            {!p.feito && (
              <div className="comece__acoes">
                <button type="button" className={`btn btn--sm ${p.id === proximo ? 'btn--primary' : ''}`} onClick={() => onIr(p.ir)}>{t(`ajuda.comece.${p.id}.acao`)}</button>
              </div>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
