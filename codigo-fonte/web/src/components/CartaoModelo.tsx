import type { ReactNode } from 'react';
import { useT } from '../i18n/index.ts';
import { FAMILIA, TOM_DO_SELO, modeloDeReserva, type ModeloCartao } from '../lib/cartao-tipo.ts';
import { Icon } from './Icon.tsx';

/**
 * O cartão de aprovação com modelo fixo (rc.50, item 13): ícone grande e cor da família, o nome do tipo em cima para
 * confirmar, um título com verbo, até 4 tópicos, os selos fixos, as ações e "Mostrar detalhes" com o texto inteiro e o
 * técnico. Decidido, recolhe numa linha com o resultado.
 */
export function CartaoModelo({ kind, summary, modelo, status, resultado, meta, acoes, detalhes }: {
  kind: string; summary: string; modelo?: ModeloCartao | null; status: string; resultado?: ReactNode;
  meta?: ReactNode; acoes?: ReactNode; detalhes?: ReactNode;
}) {
  const t = useT();
  const m = modelo ?? modeloDeReserva(kind, summary);
  const familia = FAMILIA[m.tipo] ?? 'neutro';
  const aberto = status === 'proposed';
  return (
    <article className={`cmod cmod--${familia}${aberto ? '' : ' cmod--decidido'}`} aria-label={`${t(`conversas.cartao.tipo.${m.tipo}`)}: ${m.titulo}`}>
      <div className="cmod__cab">
        <span className="cmod__selo" aria-hidden="true"><Icon name={`k-${m.tipo}`} size={aberto ? 26 : 20} /></span>
        <div className="cmod__txt">
          <span className="cmod__tipo">{t(`conversas.cartao.tipo.${m.tipo}`)}</span>
          <div className="cmod__titulo">{m.titulo}</div>
          {meta && <div className="cmod__meta">{meta}</div>}
        </div>
        {!aberto && resultado}
      </div>
      {aberto && m.topicos.length > 0 && (
        <ul className="cmod__topicos">{m.topicos.map((x, i) => <li key={i}>{x}</li>)}</ul>
      )}
      {aberto && m.selos.length > 0 && (
        <div className="cmod__selos">{m.selos.map((s) => <span key={s} className={`badge cmod__s cmod__s--${TOM_DO_SELO[s]}`}>{t(`conversas.cartao.selo.${s}`)}</span>)}</div>
      )}
      {aberto && acoes}
      <details className="cmod__det">
        <summary>{t('conversas.cartao.detalhes')}</summary>
        <div className="cmod__det-corpo">{detalhes ?? <p className="cmod__texto">{summary}</p>}</div>
      </details>
    </article>
  );
}
