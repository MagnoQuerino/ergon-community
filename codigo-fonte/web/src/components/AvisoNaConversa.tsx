// O aviso do sistema na conversa (rc.51, padronização, ponto 1): a linha de evento com a frase do dicionário, montada
// do código que o servidor gravou (lib/avisos-conversa.ts). Mensagem de antes, sem código, segue como texto (ChatPanel).
import type { ReactNode } from 'react';
import { LinhaEvento } from './LinhaEvento.tsx';
import { linhaDoAviso, type Aviso } from '../lib/avisos-conversa.ts';
import { fmtDataHora, useT } from '../i18n/index.ts';

export function AvisoNaConversa({ aviso, em, onTentar, extra }: {
  aviso: Aviso; em?: string | null;
  /** a resposta que não veio: "Tentar de novo" (só na última da conversa, com ela parada) */
  onTentar?: (() => void) | null;
  /** o que mais vai dentro, aberto no clique (a marca do comando, por exemplo) */
  extra?: ReactNode;
}) {
  const t = useT();
  const l = linhaDoAviso(aviso, t as unknown as (k: string, v?: Record<string, string | number>) => string, (iso) => fmtDataHora(iso));
  const acao = l.acao === 'conexoes' ? { rotulo: t('conversas.aviso.abrirConexoes'), onClick: () => { location.hash = '#conexoes'; } }
    : l.acao === 'tentar' && onTentar ? { rotulo: t('conversas.acao.tentarDeNovo'), onClick: onTentar } : undefined;
  const corpo = l.corpo.length || extra ? <>{extra}{l.corpo.map((x, i) => <p key={i} className="aviso-conv__linha">{x}</p>)}</> : undefined;
  return <div className="aviso-conv"><LinhaEvento tipo={l.tipo} frase={l.frase} em={em} falhou={l.falhou} acao={acao} corpo={corpo} /></div>;
}
