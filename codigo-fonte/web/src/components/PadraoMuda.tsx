// A linha de cada opção das Configurações (rc.51, padronização, ponto 9): o padrão e o que muda, em uma linha. O texto é
// o mesmo da busca (lib/busca-config.ts). `mais`: a explicação antiga, inteira, fica ao passar o mouse (e no leitor de tela).
import { useT } from '../i18n/index.ts';
import { chaveMuda, chavePadrao, temPadrao } from '../lib/busca-config.ts';

export function PadraoMuda({ op, id, mais }: { op: string; id?: string; mais?: string }) {
  const t = useT();
  // as chaves vêm do índice (texto sem marcadores, menos o "Padrão: {valor}")
  const tx = t as unknown as (k: string) => string;
  return (
    <p id={id} className="cfg-pm" title={mais}>
      {temPadrao(op) && <span className="cfg-pm__padrao">{t('configuracoes.busca.padrao', { valor: tx(chavePadrao(op)) })}</span>}
      <span className="cfg-pm__muda">{tx(chaveMuda(op))}</span>
      {mais && <span className="sr-only"> {mais}</span>}
    </p>
  );
}
