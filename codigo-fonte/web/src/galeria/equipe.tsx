// Galeria (desenvolvimento): a ficha do agente e a legenda da Cidade (rc.51, padronização, pontos 8 e 12).
import { FichaAgente } from '../components/FichaAgente.tsx';
import { LegendaCidade } from '../components/LegendaCidade.tsx';
import { AGENTE } from './simular.ts';

export function GaleriaEquipe() {
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <FichaAgente agentId="ag1" lite={AGENTE} cabecalho onMemoria={() => {}} />
      <div style={{ position: 'relative', minHeight: 220 }}><LegendaCidade themeId="dia" /></div>
    </div>
  );
}
