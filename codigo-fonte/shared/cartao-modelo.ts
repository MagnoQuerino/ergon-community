/**
 * O modelo dos cartões de aprovação (rc.50, item 13), igual no servidor e na tela: os tipos, os selos e o tipo de cada
 * `kind`. O servidor monta o modelo (server/src/services/cartao-modelo.ts); a tela desenha (web/src/lib/cartao-tipo.ts)
 * e, para cartão de antes sem modelo, usa o mesmo mapa daqui.
 */
import type { Grau } from './grau.ts';

export type TipoCartao = 'tarefa' | 'rotina' | 'regra' | 'agente' | 'setor' | 'memoria' | 'conta' | 'envio' | 'calculo' | 'programa'
  | 'acesso' | 'chave' | 'gasto' | 'passar' | 'pergunta' | 'canal' | 'apagar' | 'lote' | 'ajuste' | 'pagamento';
/** Selos fixos, em código (a tela traduz). */
export type SeloCartao = 'validado' | 'pedidoSeu' | 'iniciativa' | 'deFora' | 'desfaz' | 'apaga' | 'envia' | 'soCalcula' | 'mexeArquivos' | 'usaInternet' | 'grauMaximo';
/** `grau`: a classe de grau máximo do pedido (shared/grau.ts), quando é pagamento, senha ou apagar de vez (rc.51) */
export interface ModeloCartao { tipo: TipoCartao; titulo: string; topicos: string[]; selos: SeloCartao[]; grau?: Grau | null }
/** O tipo do cartão de um pedido de grau máximo: pagamento tem o próprio; senha é chave; apagar de vez é apagar. */
export const tipoDoGrau = (g: Grau): TipoCartao => (g === 'pagamento' ? 'pagamento' : g === 'senha' ? 'chave' : 'apagar');

export const TIPO_POR_KIND: Record<string, TipoCartao> = {
  task: 'tarefa', delete_task: 'apagar', purge: 'apagar', routine: 'rotina', routine_edit: 'rotina', regra: 'regra',
  create_agent: 'agente', edit_agent: 'agente', deactivate_agent: 'agente', reactivate_agent: 'agente', tools: 'acesso', permission: 'acesso',
  sector: 'setor', sector_new: 'setor', sector_edit: 'setor', segredo: 'chave', ledger: 'gasto', batch: 'lote', question: 'pergunta',
  info_request: 'pergunta', handoff: 'passar', canal_externo: 'canal', depois_de_ler: 'acesso', aprovacao: 'programa', conexao: 'conta', gestao: 'ajuste',
};
export const tipoDoKind = (kind: string): TipoCartao => TIPO_POR_KIND[kind] ?? 'ajuste';
/** Os selos que o próprio tipo já garante (o resto depende do payload). */
export const selosDoKind = (kind: string): SeloCartao[] => (kind === 'purge' ? ['apaga', 'grauMaximo'] : kind === 'segredo' ? ['grauMaximo'] : tipoDoKind(kind) === 'apagar' ? ['apaga'] : []);
/** A classe que o próprio tipo de cartão já garante: apagar arquivos de vez; a chave ou senha pedida pelo agente. */
export const grauDoKind = (kind: string): Grau | null => (kind === 'purge' ? 'apagar_de_vez' : kind === 'segredo' ? 'senha' : null);
