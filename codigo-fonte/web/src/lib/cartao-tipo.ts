/**
 * Os tipos de cartão (rc.50, item 13): cada um com o ícone e a família de cor (protótipo:
 * ergon-world/docs/mockups/cartoes-aprovacao.html). O servidor manda o tipo no modelo do cartão
 * (server/src/services/cartao-modelo.ts); vermelho só para apagar.
 */
import { grauDoKind, selosDoKind, tipoDoGrau, tipoDoKind, type ModeloCartao, type SeloCartao, type TipoCartao } from '../../../shared/cartao-modelo.ts';
export type { ModeloCartao, SeloCartao, TipoCartao };

export type Familia = 'info' | 'agua' | 'sucesso' | 'marca' | 'dourado' | 'urgente' | 'neutro' | 'atencao' | 'perigo';
export const FAMILIA: Record<TipoCartao, Familia> = {
  tarefa: 'info', pergunta: 'info', passar: 'info', rotina: 'agua', regra: 'sucesso', agente: 'marca', setor: 'marca', memoria: 'marca',
  conta: 'dourado', gasto: 'dourado', envio: 'urgente', canal: 'urgente', programa: 'neutro', calculo: 'neutro', lote: 'neutro', ajuste: 'neutro',
  acesso: 'atencao', chave: 'atencao', apagar: 'perigo', pagamento: 'dourado',
};
/** O tom de cada selo: o que pede atenção em amarelo, o que apaga em vermelho, o resto neutro ou verde. */
export const TOM_DO_SELO: Record<SeloCartao, 'ok' | 'info' | 'aviso' | 'perigo' | 'neutro'> = {
  validado: 'ok', pedidoSeu: 'info', iniciativa: 'aviso', deFora: 'aviso', desfaz: 'neutro', apaga: 'perigo', envia: 'aviso',
  soCalcula: 'ok', mexeArquivos: 'aviso', usaInternet: 'aviso', grauMaximo: 'perigo',
};

/** Sem o modelo do servidor (cartão de antes): a primeira linha é o título; as próximas, os tópicos. */
export function modeloDeReserva(kind: string, summary: string): ModeloCartao {
  const ls = String(summary ?? '').split('\n').map((l) => l.trim()).filter(Boolean);
  const grau = grauDoKind(kind);
  return { tipo: grau ? tipoDoGrau(grau) : tipoDoKind(kind), ...(grau ? { grau } : {}), titulo: (ls[0] ?? '').slice(0, 90), topicos: ls.slice(1, 5).map((l) => l.slice(0, 110)), selos: selosDoKind(kind) };
}

/** rc.50 (item 14): a trilha do fluxo de aprovação (server/src/services/fluxos-aprovacao.ts, Trilha). */
export interface TrilhaFluxo {
  origem: 'regra' | 'avulso'; estado: 'aberto' | 'aprovado' | 'recusado'; etapaAtual: number; possoDecidir: boolean;
  etapas: Array<{ precisa: number; aprovaram: number; candidatos: Array<{ id: string; nome: string }>;
    votos: Array<{ id: string; nome: string; voto: 'aprova' | 'recusa'; canal: string; comentario: string | null; em: string }> }>;
  faltam: string[]; cientes: string[];
}
export interface PessoaAprova { id: string; nome: string; papel: 'owner' | 'admin' | 'editor' | 'viewer' }
