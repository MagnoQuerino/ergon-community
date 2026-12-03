// Linha de evento (rc.51, padronização, peça 4): aviso do sistema na conversa — ícone do tipo, uma frase, uma ação;
// o resto abre no clique. Os tipos e as famílias de cor são os dos cartões (lib/cartao-tipo.ts).
import { useId, useState, type ReactNode } from 'react';
import { Icon } from './Icon.tsx';
import { FAMILIA, type TipoCartao } from '../lib/cartao-tipo.ts';
import { fmtData, useT } from '../i18n/index.ts';

export function LinhaEvento({ tipo, frase, em, acao, corpo, falhou, riscado }: {
  tipo: TipoCartao; frase: string; em?: string | null;
  acao?: { rotulo: string; onClick: () => void }; corpo?: ReactNode;
  /** problema: o ícone vira o de falha, no vermelho */
  falhou?: boolean;
  /** desfeito: a frase fica riscada */
  riscado?: boolean;
}) {
  const t = useT();
  const [aberto, setAberto] = useState(false);
  const idCorpo = useId();
  const familia = falhou ? 'perigo' : FAMILIA[tipo];
  return (
    <div className={`evento evento--${familia}${riscado ? ' evento--riscado' : ''}`}>
      <div className="evento__linha">
        <span className="evento__selo" aria-hidden="true"><Icon name={falhou ? 'e-falhou' : `k-${tipo}`} size={15} /></span>
        <span className="evento__frase">{frase}</span>
        {acao && <button className="btn btn--sm btn--ghost" onClick={acao.onClick}>{acao.rotulo}</button>}
        {em && <span className="evento__hora">{fmtData(em, { hour: '2-digit', minute: '2-digit' })}</span>}
        {corpo && (
          <button className="icon-btn evento__abrir" aria-expanded={aberto} aria-controls={idCorpo}
            aria-label={t(aberto ? 'geral.evento.recolher' : 'geral.evento.abrir')} onClick={() => setAberto(!aberto)}>
            <Icon name="chevron" size={14} />
          </button>
        )}
      </div>
      {corpo && <div className="evento__corpo" id={idCorpo} hidden={!aberto}>{corpo}</div>}
    </div>
  );
}
