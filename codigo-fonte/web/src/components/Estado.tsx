// Selo de estado (rc.51, padronização, peça 2): uma palavra do dicionário, com ícone. Ver lib/estados.ts.
import { Icon } from './Icon.tsx';
import { TOM_DO_ESTADO, iconeDoEstado, type Estado as Codigo } from '../lib/estados.ts';
import { useT } from '../i18n/index.ts';

export function Estado({ e }: { e: Codigo }) {
  const t = useT();
  return (
    <span className={`estado estado--${TOM_DO_ESTADO[e]}`}>
      <Icon name={iconeDoEstado(e)} size={14} />
      {t(`geral.estados.${e}`)}
    </span>
  );
}
