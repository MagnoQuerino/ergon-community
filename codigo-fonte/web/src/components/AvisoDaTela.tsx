// O aviso de uma ação nas Configurações, na conta e na Ajuda (rc.51, padronização, ponto 3): deu certo, uma linha verde;
// não deu, o modelo de erro (ErroCartao: o que aconteceu, o porquê em uma linha, o técnico recolhido). Guarda o erro
// inteiro (não a frase), para o cartão separar o porquê do técnico.
import { useT } from '../i18n/index.ts';
import { ErroCartao } from './ErroCartao.tsx';

export type Aviso = { kind: 'ok' | 'error'; text: unknown };

/** titulo: o que não deu, na voz da tela ("O backup não foi feito"). onFechar: o botão que tira o cartão. */
export function AvisoDaTela({ msg, titulo, onFechar, onTentarDeNovo, className = '' }: {
  msg: Aviso | null; titulo: string; onFechar?: () => void; onTentarDeNovo?: () => void; className?: string;
}) {
  const t = useT();
  if (!msg) return null;
  if (msg.kind === 'ok') return <p className={`ok ${className}`} role="status">{String(msg.text)}</p>;
  return <ErroCartao titulo={titulo} erro={msg.text} onTentarDeNovo={onTentarDeNovo}
    acoes={onFechar ? <button type="button" className="btn btn--sm" onClick={onFechar}>{t('configuracoes.erro.fechar')}</button> : undefined} />;
}
