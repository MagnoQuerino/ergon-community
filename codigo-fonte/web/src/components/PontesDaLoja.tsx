import { useT } from '../i18n/index.ts';
import { useResource } from '../lib/live.ts';
import { Icon } from './Icon.tsx';

/** Loja › Pontes (rc.51): o catálogo de pontes da comunidade. Não verificadas; instalar é com o autor (o código dele). */
interface PonteDaLoja { id: string; nome: string; autor: string; descricao: string; tipo: string; repositorio: string; escopos: string[]; versao: string }
const DENUNCIAR = 'https://github.com/magnoquerino/ergon-community/issues/new';

export function PontesDaLoja() {
  const t = useT();
  const r = useResource<{ pontes: PonteDaLoja[] }>('/api/loja/pontes', []);
  const lista = r.data?.pontes ?? [];
  if (!r.data) return <p className="muted">{t('geral.comum.carregando')}</p>;
  return (
    <section className="loja-pontes">
      <p className="muted small">{t('conexoes.pontes.lojaTexto')} <a href="#conexoes">{t('conexoes.pontes.titulo')}</a></p>
      <ul className="ponte-lista">
        {lista.map((p) => (
          <li key={p.id} className="ponte-item">
            <div className="ponte-item__cab">
              <b>{p.nome}</b> <span className="muted small">{p.autor} · {p.versao}</span>
              <span className="badge">{t(`conexoes.pontes.tipo.${p.tipo as 'jogo'}`)}</span>
              <span className="badge">{t('conexoes.pontes.naoVerificada')}</span>
            </div>
            <p className="small">{p.descricao}</p>
            <p className="muted small">{t('conexoes.pontes.pede')} {p.escopos.map((e) => t(`conexoes.pontes.escopo.${e.replace(':', '_') as 'estado_ler'}`)).join(', ')}</p>
            <div className="row row--wrap">
              <a className="btn btn--sm btn--ghost" href={p.repositorio} target="_blank" rel="noopener noreferrer"><Icon name="code" size={14} /> {t('conexoes.pontes.verCodigo')}</a>
              <a className="btn btn--sm btn--ghost" href={`${DENUNCIAR}?title=${encodeURIComponent(`Ponte: ${p.id}`)}`} target="_blank" rel="noopener noreferrer"><Icon name="flag" size={14} /> {t('conexoes.pontes.denunciar')}</a>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
