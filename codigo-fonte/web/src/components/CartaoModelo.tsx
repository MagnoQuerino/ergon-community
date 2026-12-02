import type { ReactNode } from 'react';
import { useT } from '../i18n/index.ts';
import { FAMILIA, TOM_DO_SELO, modeloDeReserva, type ModeloCartao, type PessoaAprova, type TrilhaFluxo } from '../lib/cartao-tipo.ts';
import { useResource } from '../lib/live.ts';
import { PedirAOutra, TrilhaDoFluxo } from './FluxoAprovacao.tsx';
import { Icon } from './Icon.tsx';

/**
 * O cartão de aprovação com modelo fixo (rc.50, item 13): ícone grande e cor da família, o nome do tipo em cima para
 * confirmar, um título com verbo, até 4 tópicos, os selos fixos, as ações e "Mostrar detalhes" com o texto inteiro e o
 * técnico. Decidido, recolhe numa linha com o resultado.
 *
 * rc.50 (item 14): com fluxo de aprovação, a trilha aparece e só quem está na etapa vê os botões; os outros veem quem
 * falta. "Pedir a outra pessoa" (com `id`) monta o fluxo só deste pedido, quando há mais gente no workspace.
 */
/** cartões que são resposta (pergunta, chave, senha): só quem foi perguntado responde */
const SO_RESPOSTA = new Set(['question', 'info_request', 'segredo', 'permission', 'handoff', 'canal_externo']);

export function CartaoModelo({ id, kind, summary, modelo, status, resultado, meta, acoes, detalhes, fluxo }: {
  id?: string; kind: string; summary: string; modelo?: ModeloCartao | null; status: string; resultado?: ReactNode;
  meta?: ReactNode; acoes?: ReactNode; detalhes?: ReactNode; fluxo?: TrilhaFluxo | null;
}) {
  const t = useT();
  const m = modelo ?? modeloDeReserva(kind, summary);
  const familia = FAMILIA[m.tipo] ?? 'neutro';
  const aberto = status === 'proposed';
  // as pessoas do workspace (uma busca para todos os cartões): sem mais ninguém, nada de "Pedir a outra pessoa"
  const pessoas = useResource<PessoaAprova[]>(aberto && id && !SO_RESPOSTA.has(kind) ? '/api/aprovacoes/pessoas' : null, []).data ?? [];
  const esperaOutros = aberto && fluxo?.estado === 'aberto' && !fluxo.possoDecidir;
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
      {aberto && (m.selos.length > 0 || m.grau) && (
        <div className="cmod__selos">
          {m.grau && <span className="badge cmod__s cmod__s--perigo">{t(`conversas.cartao.grau.${m.grau}`)}</span>}
          {m.selos.map((s) => <span key={s} className={`badge cmod__s cmod__s--${TOM_DO_SELO[s]}`}>{t(`conversas.cartao.selo.${s}`)}</span>)}
        </div>
      )}
      {fluxo && <TrilhaDoFluxo fluxo={fluxo} />}
      {aberto && (esperaOutros ? <p className="cmod__espera">{t('conversas.fluxo.espera', { nomes: fluxo!.faltam.join(', ') })}</p> : acoes)}
      {aberto && id && !SO_RESPOSTA.has(kind) && (!fluxo || fluxo.origem === 'regra') && <PedirAOutra proposalId={id} pessoas={pessoas} />}
      <details className="cmod__det">
        <summary>{t('conversas.cartao.detalhes')}</summary>
        <div className="cmod__det-corpo">{detalhes ?? <p className="cmod__texto">{summary}</p>}</div>
      </details>
    </article>
  );
}
