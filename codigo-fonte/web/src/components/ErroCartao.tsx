// Modelo de erro (rc.51, padronização, peça 3): o que aconteceu, o porquê em uma linha, o que fazer; o técnico
// recolhido. Ver lib/erro-tela.ts.
import type { ReactNode } from 'react';
import { Icon } from './Icon.tsx';
import { erroNaTela } from '../lib/erro-tela.ts';
import { useIdioma, useT } from '../i18n/index.ts';

/**
 * titulo: o que não deu, na voz da tela ("O e-mail não foi enviado"). erro: o que a API jogou. acoes: os botões da tela
 * (o principal primeiro); sem eles, "Tentar de novo" aparece quando a tela passa onTentarDeNovo e o erro é de rede.
 */
export function ErroCartao({ titulo, erro, acoes, onTentarDeNovo, onEntrar }: {
  titulo: string; erro: unknown; acoes?: ReactNode; onTentarDeNovo?: () => void; onEntrar?: () => void;
}) {
  const t = useT();
  const e = erroNaTela(erro, useIdioma());
  const porque = e.porque ?? t(`geral.erro.${e.porqueCodigo}`);
  const padrao = e.acao === 'tentarDeNovo' && onTentarDeNovo ? <button className="btn btn--sm" onClick={onTentarDeNovo}>{t('geral.erro.tentarDeNovo')}</button>
    : e.acao === 'entrar' && onEntrar ? <button className="btn btn--sm btn--primary" onClick={onEntrar}>{t('geral.erro.entrar')}</button> : null;
  return (
    <div className="erro-cartao" role="alert">
      <div className="erro-cartao__cab">
        <Icon name="e-falhou" size={20} />
        <div><b>{titulo}</b><p>{porque}</p></div>
      </div>
      {(acoes || padrao) && <div className="erro-cartao__acoes">{acoes ?? padrao}</div>}
      {e.tecnico && (
        <details className="erro-cartao__tecnico">
          <summary>{t('geral.erro.detalhes')}</summary>
          <pre>{e.tecnico}</pre>
        </details>
      )}
    </div>
  );
}
