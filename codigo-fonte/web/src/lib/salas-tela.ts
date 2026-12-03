/**
 * Salas (rc.51, padronização, ponto 11): o que a sala aberta mostra além das mensagens — a menção a você destacada, o
 * que foi decidido fixado no alto e o tipo (ícone e cor) de cada evento da sala na linha de evento. Puro, para os testes.
 */
import type { TipoCartao } from '../../../shared/cartao-modelo.ts';

/** Uma decisão fixada (services/salas/servico.ts, decisoes). */
export interface DecisaoDaSala { messageId: string; texto: string; autor: string | null; em: string; por: string; fixadaEm: string }

/** A mensagem marca esta pessoa (@ ou # com a chave dela)? As marcas vêm conferidas pelo servidor. */
export function mencionaQuem(marcas: unknown, chave: string | null | undefined): boolean {
  if (!chave || !Array.isArray(marcas)) return false;
  return marcas.some((m) => !!m && typeof m === 'object' && (m as { chave?: unknown }).chave === chave && ['pessoa', 'cessao'].includes(String((m as { tipo?: unknown }).tipo)));
}

/** As decisões à vista: as `max` mais novas (o servidor já manda da mais nova para a mais antiga); `todas` abre o resto. */
export function decisoesVisiveis(d: readonly DecisaoDaSala[], todas: boolean, max = 3): { visiveis: DecisaoDaSala[]; resto: number } {
  const visiveis = todas ? [...d] : d.slice(0, max);
  return { visiveis, resto: d.length - visiveis.length };
}

/** O tipo de cada evento da sala: quem entra e sai (agente), a cessão de conexões (conta), o resto um ajuste da sala. */
export function tipoDoEventoDaSala(evento: string | null | undefined): TipoCartao {
  switch (evento) {
    case 'entrou': case 'saiu': case 'tirou': case 'criou': return 'agente';
    case 'cedeu': case 'revogou': case 'recusou': case 'falta': case 'sem_acesso': return 'conta';
    case 'topico': return 'passar';
    default: return 'ajuste';
  }
}
