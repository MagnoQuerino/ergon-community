// O erro nas telas da conversa (rc.51, padronização, ponto 3): o modelo de erro de sempre (ErroCartao), compacto, com
// o porquê numa linha e o técnico recolhido. `erro`: o que a API jogou, ou a frase pronta da tela.
import { ErroCartao } from './ErroCartao.tsx';
import { useT } from '../i18n/index.ts';

export function ErroDaConversa({ erro, onTentarDeNovo, className }: { erro: unknown; onTentarDeNovo?: () => void; className?: string }) {
  const t = useT();
  if (erro === null || erro === undefined || erro === '' || erro === false) return null;
  return <div className={`conv-erro ${className ?? ''}`}><ErroCartao titulo={t('conversas.erro.naoFoi')} erro={erro} onTentarDeNovo={onTentarDeNovo} onEntrar={() => location.reload()} /></div>;
}
