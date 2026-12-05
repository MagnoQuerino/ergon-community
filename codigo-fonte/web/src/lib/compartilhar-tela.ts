// Capilaridade (rc.55): o que a tela precisa saber do cartão compartilhado (os tipos, os ícones, os campos de data, os
// estados com nome) e quem vai ver o que for compartilhado num lugar. O cartão em si vem montado pelo servidor.

export const TIPOS_DO_CARTAO = ['tarefa', 'rotina', 'execucao', 'documento', 'entrega', 'aprovacao', 'decisao', 'mensagens', 'agente'] as const; // i18n-ok: códigos
export type TipoDoCartao = (typeof TIPOS_DO_CARTAO)[number];

export interface AlvoCartao { tipo: TipoDoCartao; ref: string; conversa?: string; ids?: string[] }
export type DestinoCartao =
  | { tipo: 'sala'; id: string }
  | { tipo: 'topico'; sala: string; nome?: string; visibilidade?: 'compartilhado' | 'privado' }
  | { tipo: 'particular'; chave: string }
  | { tipo: 'conversa'; id: string }
  | { tipo: 'agente'; agentId: string };

export interface Cartao {
  v: 1; tipo: TipoDoCartao; ref: string; titulo: string; estado?: string | null; campos: Array<{ k: string; v: string }>; corpo?: string | null;
  itens?: Array<{ t: string; f: boolean }>; mensagens?: Array<{ autor: string; agente?: boolean; em: string; texto: string; anexos?: string[] }>;
  origem?: { conversa: string; nome: string }; em: string; retirado?: string; sumiu?: boolean;
}
/** Como a mensagem traz: a versão, se é de quem vê, se segue vivo e se o original está neste aparelho. */
export interface CartaoTela extends Cartao { at: string; meu: boolean; vivo: boolean; aqui: boolean }

export const ICONE_DO_CARTAO: Readonly<Record<TipoDoCartao, string>> = { // i18n-ok: nomes de ícones
  tarefa: 'k-tarefa', rotina: 'k-rotina', execucao: 'activity', documento: 'file', entrega: 'check', aprovacao: 'shield-check', decisao: 'pin', mensagens: 'chat', agente: 'k-agente',
};

/** Os campos que o servidor manda como data (a tela formata no idioma de quem vê). */
export const CAMPOS_DE_DATA: readonly string[] = ['prazo', 'inicio', 'fim', 'criadoEm', 'fixadaEm', 'ultimaExecucao', 'proxima', 'ultimoAndamento']; // i18n-ok: códigos

/** Os campos com nome na tela; "campo:<nome>" é um campo do quadro e mostra o próprio nome. */
export const CAMPOS_DO_CARTAO = ['numero', 'quadro', 'coluna', 'responsaveis', 'prazo', 'prioridade', 'ultimoAndamento', 'entrega', 'agenda', 'ultimaExecucao', 'resultado', 'erro', // i18n-ok: códigos
  'falhas7d', 'proxima', 'rotina', 'inicio', 'fim', 'agente', 'tipoArquivo', 'tamanho', 'pasta', 'criadoEm', 'tipoEntrega', 'entregaveis', 'decididaPor', 'pedido', 'risco', 'autor',
  'fixadaPor', 'fixadaEm', 'quantas', 'conversa', 'papel', 'coordena'] as const; // i18n-ok: códigos

/** Os estados com nome (fora da tarefa, que usa os do quadro); um código desconhecido não aparece. */
export const ESTADOS_DO_CARTAO = ['aberta', 'active', 'paused', 'archived', 'queued', 'running', 'succeeded', 'failed', 'cancelled', 'pending', 'approved', 'rejected', 'expired', 'fixada', 'inactive'] as const; // i18n-ok: códigos

/** Pedidos que tocam conexões, credenciais, chaves ou a gestão da segurança: o servidor recusa; a tela nem oferece. */
export const PEDIDOS_QUE_NAO_SAEM: readonly string[] = ['segredo', 'conexao', 'gestao', 'permission', 'tools', 'canal_externo']; // i18n-ok: códigos

export function rotuloDoCampo(k: string, t: (k: string) => string): string {
  if (k.startsWith('campo:')) return k.slice(6);
  return (CAMPOS_DO_CARTAO as readonly string[]).includes(k) ? t(`conversas.compartilhado.campo.${k}`) : k;
}

interface ContagemDestinos {
  salas: Array<{ id: string; pessoas: number; agentes: number; topicos: Array<{ id: string; pessoas: number; agentes: number }> }>;
  pessoas: Array<{ chave: string; nome: string }>;
  conversas: Array<{ id: string; agente: string }>;
  agentes: Array<{ id: string; nome: string }>;
}

/**
 * Quem vai ver, além de quem compartilha: as pessoas e os agentes do lugar (a sala, o tópico, o tópico novo de uma
 * sala), ou o nome de quem recebe (a conversa particular, a conversa com um agente).
 */
export function quemVaiVer(d: DestinoCartao, x: ContagemDestinos): { pessoas: number; agentes: number; nome?: string } | null {
  if (d.tipo === 'particular') { const p = x.pessoas.find((y) => y.chave === d.chave); return p ? { pessoas: 1, agentes: 0, nome: p.nome } : null; }
  if (d.tipo === 'conversa') { const c = x.conversas.find((y) => y.id === d.id); return c ? { pessoas: 0, agentes: 1, nome: c.agente } : null; }
  if (d.tipo === 'agente') { const a = x.agentes.find((y) => y.id === d.agentId); return a ? { pessoas: 0, agentes: 1, nome: a.nome } : null; }
  const id = d.tipo === 'sala' ? d.id : d.sala;
  for (const s of x.salas) {
    if (s.id === id) return { pessoas: Math.max(0, s.pessoas - 1), agentes: s.agentes };
    const tp = s.topicos.find((y) => y.id === id);
    if (tp) return { pessoas: Math.max(0, tp.pessoas - 1), agentes: tp.agentes };
  }
  return null;
}
