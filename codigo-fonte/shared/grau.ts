/**
 * As classes de pedido de grau máximo (rc.51, ajuste 4 da revisão Tony Stark; decisão do fundador de 02/12: valem no Ergon
 * inteiro, não só na ponte). Todo pedido que mexe em dinheiro, em senha ou apaga sem volta leva a classe, marcada pelo
 * sistema (nunca pelo que o modelo diz): as ações dos conectores (declarado no catálogo), as ferramentas de aplicativos
 * conectados pela pessoa (pelo nome e pela descrição), o controle do computador (pelo que vai ser digitado ou apertado),
 * os comandos do terminal e os cartões da equipe (chave pedida, apagar arquivos de vez).
 *
 * Para que serve: o cartão diz a classe (ícone e selo); o agente sabe que aquele pedido é de grau máximo e conta isso à
 * pessoa; a aprovação por escopo e os fluxos da empresa escolhem pela classe ("pagamentos que eu pedir → eu aprovo"); na
 * ponte, o PIN digitado ou o "Sem PIN" valem por classe; o registro guarda a classe de cada ação.
 */
export const GRAUS = ['pagamento', 'senha', 'apagar_de_vez'] as const;
export type Grau = (typeof GRAUS)[number];
export const ehGrau = (v: unknown): v is Grau => typeof v === 'string' && (GRAUS as readonly string[]).includes(v);

/** O nome da classe para o agente e para o registro (a tela tem o dicionário). */
export const NOME_DO_GRAU: Record<Grau, string> = { pagamento: 'pagamento', senha: 'senha ou chave', apagar_de_vez: 'apagar de vez' };

/**
 * A classe de uma ferramenta de terceiros (aplicativo conectado pela pessoa, conector próprio, MCP reverso de uma ponte)
 * pelo nome e pela descrição. Mesmas palavras no plugin do motor (hermes/plugins/ergon_bridge, `_GRAU_*`): o teste
 * shared-grau confere que as listas são iguais. Na dúvida, null (a classe de escrita ou envio de sempre vale).
 */
export const PALAVRAS_DO_GRAU: Record<Grau, readonly string[]> = {
  pagamento: ['pay', 'payment', 'payout', 'pagar', 'pagamento', 'pix', 'boleto', 'bank_transfer', 'wire_transfer', 'transfer_money', 'transferir_dinheiro', 'transferencia_bancaria', 'withdraw', 'saque', 'sacar',
    'refund', 'reembolso', 'estorno', 'charge', 'cobranca', 'cobrar', 'invoice_send', 'send_invoice', 'enviar_fatura', 'checkout', 'purchase', 'comprar', 'compra', 'create_order', 'criar_pedido'],
  senha: ['password', 'senha', 'passwd', 'secret', 'segredo', 'credential', 'credencial', 'api_key', 'apikey', 'access_token', 'private_key', 'chave_privada', 'vault', 'cofre', 'keychain', '2fa', 'otp', 'mfa'],
  apagar_de_vez: ['purge', 'permanent', 'permanently', 'apagar_de_vez', 'excluir_de_vez', 'destroy', 'wipe', 'empty_trash', 'esvaziar_lixeira', 'hard_delete', 'delete_forever',
    'delete_repository', 'drop_table', 'drop_database', 'truncate_table', 'format_disk', 'apagar_repositorio'],
};

const normalizar = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** As partes do nome ("stripe_create_payout" → stripe, create, payout) e as palavras compostas da lista. */
function partes(s: string): { tokens: Set<string>; texto: string } {
  const t = normalizar(s.replace(/([a-z])([A-Z])/g, '$1_$2'));
  const texto = `_${t.replace(/[^a-z0-9]+/g, '_')}_`;
  return { tokens: new Set(texto.split('_').filter(Boolean)), texto };
}
/** verbos de consulta no nome da ferramenta (as mesmas do plugin, `_GRAU_LEITURA`) */
const LEITURA = /_(list|get|read|search|find|fetch|show|lista|listar|ler|buscar|consultar|ver|obter)_/;
export function grauPeloNome(nome: string, descricao = ''): Grau | null {
  const n = partes(nome);
  // o nome manda (descrição de ferramenta de leitura pode citar "payments"); a descrição só desempata quando o nome é genérico
  // ler pagamentos ou o que vai ser apagado é inofensivo; ler uma senha, não
  const consulta = LEITURA.test(n.texto);
  for (const g of ['apagar_de_vez', 'pagamento', 'senha'] as const) {
    if (PALAVRAS_DO_GRAU[g].some((p) => (p.includes('_') ? n.texto.includes(`_${p}_`) : n.tokens.has(p)))) return consulta && g !== 'senha' ? null : g;
  }
  if (descricao) {
    const d = partes(descricao);
    if (consulta) return null;
    for (const g of ['apagar_de_vez', 'pagamento'] as const) {
      if (PALAVRAS_DO_GRAU[g].some((p) => (p.includes('_') ? d.texto.includes(`_${p}_`) : d.tokens.has(p)))) return g;
    }
  }
  return null;
}

/** Comandos que apagam sem volta (terminal, controle do computador): a mesma lista em todo o Ergon. */
export const APAGAR_DE_VEZ: readonly RegExp[] = [
  /\brm\s+(?:-[a-z]*[rf][a-z]*\s+)+/i, /\bdel\s+(?:\/[a-z]\s*)*\/[fsq]\b/i, /\brmdir\s+\/s\b/i, /\brd\s+\/s\b/i, /\bformat(?:\.com)?\s+[a-z]:/i,
  /\bRemove-Item\b[^\n]*-(?:Recurse|Force)\b/i, /\bDROP\s+(?:TABLE|DATABASE|SCHEMA)\b/i, /\bTRUNCATE\s+TABLE\b/i, /\bshred\b/i, /\bmkfs(?:\.\w+)?\b/i,
  /\bdd\s+[^\n]*of=\/dev\//i, /\bgit\s+push\b[^\n]*(?:--force|\s-f\b)/i, /\bgh\s+repo\s+delete\b/i, /\bglab\s+repo\s+delete\b/i,
];
/** Comandos que leem ou mexem em senhas e chaves guardadas (cofres, chaves SSH, arquivos de segredo). */
export const MEXE_EM_SENHA: readonly RegExp[] = [
  /\bsecurity\s+(?:find|add|delete)-(?:generic|internet)-password\b/i, /\b(?:op|bw|lpass|keepassxc-cli)\s+(?:item\s+)?(?:get|show|list|export)\b/i,
  /\bpass\s+(?:show|insert|edit|rm)\b/i, /\bgpg\s+(?:-d|--decrypt)\b/i, /\bcat\s+[^\n]*(?:\.ssh\/id_|\.env\b|\.pem\b|credentials\b|\.netrc\b)/i,
  /\bcmdkey\s+\/(?:list|add|generic)/i, /\bGet-StoredCredential\b/i, /\bsecret-tool\s+(?:lookup|store|clear)\b/i,
];
/** A classe de um comando de terminal (ou do texto que o agente vai digitar): null quando não é grau máximo. */
export function grauDoComando(comando: string): Grau | null {
  const c = String(comando ?? '');
  if (APAGAR_DE_VEZ.some((r) => r.test(c))) return 'apagar_de_vez';
  if (MEXE_EM_SENHA.some((r) => r.test(c))) return 'senha';
  return null;
}
