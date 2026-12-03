// A linha de andamento de uma resposta (rc.51, padronização, ponto 2): o que o agente fez (buscou, leu, rodou um
// programa…) em ícones, numa linha só; o clique abre os passos, na ordem. Enquanto ele trabalha, a mesma linha diz o
// que está fazendo agora. Tipos e ícones: lib/andamento.ts.
import { useId, useState } from 'react';
import { Icon } from './Icon.tsx';
import { api } from '../lib/api.ts';
import { ICONE_DO_PASSO, iconesDaLinha, totalDePassos, type PassoDaResposta, type ResumoDoAndamento, type TipoDePasso } from '../lib/andamento.ts';
import { useT } from '../i18n/index.ts';

export function LinhaAndamento({ runId, nome, resumo, agora }: {
  runId: string; nome: string; resumo: readonly ResumoDoAndamento[];
  /** trabalhando: o passo de agora (e o que ele busca); null quando escreve a resposta */
  agora?: { passo: TipoDePasso | null; detalhe?: string | null } | null;
}) {
  const t = useT();
  const idCorpo = useId();
  const [aberto, setAberto] = useState(false);
  const [passos, setPassos] = useState<PassoDaResposta[] | null>(null);
  const [falhou, setFalhou] = useState(false);
  const total = totalDePassos(resumo);
  const vivo = agora !== undefined && agora !== null;
  if (!total && !vivo) return null;
  const abrir = async () => {
    const prox = !aberto;
    setAberto(prox);
    if (!prox) return;
    // trabalhando, os passos mudam: relê a cada abertura; terminada, uma vez basta
    if (passos && !vivo) return;
    try { setPassos((await api.get<{ passos: PassoDaResposta[] }>(`/api/runs/${runId}/passos`)).passos); setFalhou(false); }
    catch { setFalhou(true); }
  };
  const { visiveis, resto } = iconesDaLinha(resumo);
  const fazendo = agora?.passo ? (agora.passo === 'busca' && agora.detalhe ? t('conversas.andamento.agoraBusca', { busca: agora.detalhe }) : t(`conversas.andamento.agora.${agora.passo}`)) : null;
  return (
    <div className={`andamento ${vivo ? 'andamento--vivo' : ''}`} aria-label={t('conversas.andamento.aria', { nome })} role="group">
      <button type="button" className="andamento__linha" aria-expanded={aberto} aria-controls={idCorpo} onClick={() => void abrir()} disabled={!total && !vivo}>
        {vivo && <span className="typing andamento__digitando" aria-hidden="true"><i /><i /><i /></span>}
        <span className="andamento__icones">
          {visiveis.map((x) => (
            <span key={x.tipo} className={`andamento__tipo ${x.falhou ? 'andamento__tipo--falhou' : ''}`} title={t(`conversas.andamento.tipo.${x.tipo}`)}>
              <Icon name={ICONE_DO_PASSO[x.tipo]} size={13} />{x.n > 1 && <small>{x.n}</small>}
            </span>
          ))}
          {resto > 0 && <span className="andamento__tipo andamento__tipo--resto">+{resto}</span>}
        </span>
        <span className="andamento__frase">{fazendo ? t('conversas.digitando.atividade', { nome, atividade: fazendo }) : t('conversas.andamento.passos', { n: total })}</span>
        {total > 0 && <Icon name="chevron" size={13} />}
      </button>
      <div className="andamento__corpo" id={idCorpo} hidden={!aberto}>
        {aberto && !passos && !falhou && <p className="muted small">{t('conversas.andamento.carregando')}</p>}
        {aberto && falhou && <p className="muted small">{t('conversas.andamento.semPassos')}</p>}
        {passos && (passos.length ? (
          <ol className="andamento__passos">
            {passos.map((p, i) => (
              <li key={i} className={p.ok === false ? 'is-falhou' : ''}>
                <Icon name={p.ok === false ? 'e-falhou' : ICONE_DO_PASSO[p.tipo]} size={13} />
                <span>{t(`conversas.andamento.tipo.${p.tipo}`)}{p.detalhe && <small className="muted"> · {p.detalhe}</small>}{p.ok === false && <small> · {t('conversas.andamento.falhou')}</small>}</span>
              </li>
            ))}
          </ol>
        ) : <p className="muted small">{t('conversas.andamento.semPassos')}</p>)}
      </div>
    </div>
  );
}
