/**
 * A Ponte em inglês (rc.51, decisão do fundador de 03/12): tudo o que a comunidade toca sai em inglês por padrão —
 * `/bridge/v1/…`, campos, valores fixos, eventos e erros — e o português continua funcionando (`/ponte/v1/…`).
 *
 * Por dentro nada muda: este módulo só traduz na borda. O caminho inglês é reescrito para o português antes da rota
 * (`rewriteUrl`), o pedido aceita campos nas duas línguas pelos dois caminhos, e a resposta sai na língua do caminho.
 * Só nomes de campo e valores de uma lista fechada são traduzidos; o conteúdo da pessoa (mensagens, títulos) nunca.
 */
import type { IncomingMessage } from 'node:http';

// ---------------------------------------------------------------- caminhos
/** Os trechos do caminho, em inglês → português (ids e nomes técnicos ficam como estão). */
const TRECHOS: Record<string, string> = {
  bridge: 'ponte', pair: 'parear', me: 'eu', state: 'estado', events: 'eventos', say: 'falar', conversations: 'conversas',
  messages: 'mensagens', comments: 'comentarios', approvals: 'cartoes', decide: 'decidir', answer: 'responder', challenge: 'desafio',
  routines: 'rotinas', run: 'rodar', body: 'corpo', tools: 'ferramentas', calls: 'chamadas', embody: 'encarnar', release: 'desencarnar',
  sealed: 'selado', undo: 'desfazer', redo: 'refazer',
};
/** O OAuth tem nomes padrão em inglês (o português segue valendo). */
const OAUTH: Record<string, string> = { '/oauth/register': '/oauth/registrar', '/oauth/authorize': '/oauth/autorizar' };

const EM_INGLES = new WeakSet<IncomingMessage>();
/** Este pedido chegou pelo caminho inglês (a resposta sai em inglês). */
export const emIngles = (raw: IncomingMessage): boolean => EM_INGLES.has(raw);

/** `/bridge/v1/approvals/crt_x/decide?since=3` → `/ponte/v1/cartoes/crt_x/decidir?desde=3`; marca o pedido como inglês. */
export function caminhoEmPortugues(url: string): { url: string; ingles: boolean } {
  const q = url.indexOf('?');
  const caminho = q < 0 ? url : url.slice(0, q);
  const busca = q < 0 ? '' : url.slice(q);
  if (OAUTH[caminho]) return { url: OAUTH[caminho] + busca, ingles: true };
  if (caminho !== '/bridge/v1' && !caminho.startsWith('/bridge/v1/') && !caminho.startsWith('/.well-known/oauth-protected-resource/bridge/')) return { url, ingles: false };
  const partes = caminho.split('/').map((s) => TRECHOS[s] ?? s);
  return { url: partes.join('/') + busca, ingles: true };
}
/** Para o rewriteUrl do Fastify (e o WebSocket): reescreve e lembra a língua. */
export function reescrever(raw: IncomingMessage): string {
  const r = caminhoEmPortugues(raw.url ?? '/');
  if (r.ingles) EM_INGLES.add(raw);
  return r.url;
}

// ---------------------------------------------------------------- campos e valores
/** Nomes de campo, português → inglês. Um para um (a volta é o inverso). */
const CAMPOS: Record<string, string> = {
  versao: 'version', modo_limpo: 'safe_mode', eventos: 'events', recursos: 'features',
  codigo: 'code', nome: 'name', tipo: 'type', teclado: 'keyboard', ponte: 'bridge', pessoa: 'person', nivel: 'level',
  grau_maximo: 'critical_auth', escopos: 'scopes', sem_pin_confirmado: 'no_pin_confirmed', grau_trancado: 'critical_locked',
  agentes: 'agents', cor: 'color', setor: 'sector', funcao: 'role', estado: 'state', coordenador: 'coordinator', corpo: 'body',
  quadro: 'board', colunas: 'columns', numero: 'number', titulo: 'title', coluna: 'column', responsavel: 'assignee', prazo: 'due',
  concluido: 'done', aguardando_voce: 'waiting_for_you', topicos: 'points', grau: 'critical', criado_em: 'created_at',
  rotinas: 'routines', cidade: 'city', predios: 'buildings', chave: 'key', significado: 'meaning',
  desde: 'since', limite: 'limit', proximo: 'next', dados: 'data', em: 'at',
  agente: 'agent', texto: 'text', voz: 'voice', origem: 'origin', conversa: 'conversation', esperar: 'wait', fala: 'speech',
  mensagem: 'message', fila: 'queued', resposta: 'reply', bloqueado: 'locked', mensagens: 'messages', de: 'from',
  descricao: 'description', decisao: 'decision', desafio: 'challenge', prova: 'proof', sal: 'salt', expira_em: 'expires_at',
  tamanho: 'length', ferramentas: 'tools', parametros: 'parameters', classe: 'class', fisico: 'physical',
  sempre_perguntar: 'always_ask', resultado: 'result', erro: 'error', relevante: 'relevant', acordou: 'woke', motivo: 'reason',
  nada: 'nothing', chamada: 'call', ferramenta: 'tool', argumentos: 'arguments', cartao: 'approval', rotina: 'routine',
  parear: 'pair', metodo: 'method', caminho: 'path', cabecalhos: 'headers',
  // o catálogo de pontes da comunidade (server/catalogo/pontes)
  autor: 'author', plataformas: 'platforms', repositorio: 'repository', licenca: 'license',
};
const CAMPOS_PT: Record<string, string> = Object.fromEntries(Object.entries(CAMPOS).map(([pt, en]) => [en, pt]));

/** Os nomes de evento (asyncapi). */
export const EVENTOS_EN: Record<string, string> = {
  'agente.disse': 'agent.said', 'agente.iniciativa': 'agent.initiative', 'tarefa.mudou': 'task.changed', 'aguardando.mudou': 'waiting.changed',
  'aprovacao.pedida': 'approval.requested', 'aprovacao.decidida': 'approval.decided', 'rotina.mudou': 'routine.changed',
  'corpo.chamada': 'body.call', 'corpo.encarnado': 'body.embodied', 'corpo.desencarnado': 'body.released', 'ponte.conectada': 'bridge.connected',
};
/** Os códigos de erro da Ponte (os das rotas do app passam como vieram). */
export const ERROS_EN: Record<string, string> = {
  origem: 'origin', modo_limpo: 'safe_mode', bloqueado: 'locked', ritmo: 'rate_limit', fluxos: 'too_many_streams', escopo: 'scope',
  codigo: 'code', validacao: 'validation', pedido: 'bad_request', interno: 'internal', agente: 'agent', conversa: 'conversation',
  confirmar_sem_pin: 'confirm_no_pin', precisa_pin: 'pin_required', pin_errado: 'wrong_pin', grau_trancado: 'critical_locked',
  sem_pin_definido: 'no_pin_set', chamada: 'call', selado: 'sealed', caminho: 'path', fluxo: 'stream', metodo: 'method',
  gestao_so_no_app: 'security_only_in_app', ponte: 'bridge',
};
const TIPOS_DE_PONTE = { jogo: 'game', robo: 'robot', veiculo: 'vehicle', assistente: 'assistant', outro: 'other' };
const TIPOS_DE_CARTAO = {
  tarefa: 'task', pergunta: 'question', passar: 'handoff', rotina: 'routine', regra: 'rule', agente: 'agent', setor: 'sector', memoria: 'memory',
  conta: 'account', gasto: 'spend', envio: 'send', canal: 'channel', programa: 'program', calculo: 'calculation', lote: 'batch', ajuste: 'adjustment',
  acesso: 'access', chave: 'key', apagar: 'delete', pagamento: 'payment',
};
const ESCOPOS_EN = { 'estado:ler': 'state:read', 'eventos:ler': 'events:read', conversa: 'conversation', quadro: 'board', aprovar: 'approve', rotinas: 'routines', desfazer: 'undo', corpo: 'body' };
const GRAUS = { pagamento: 'payment', senha: 'password', apagar_de_vez: 'delete_forever' };

/** Valores fixos, por campo (o nome do campo em português). Fora daqui, nenhum valor é traduzido. */
const VALORES: Record<string, Record<string, string>> = {
  api: { ponte: 'bridge' },
  tipo: { ...TIPOS_DE_PONTE, ...TIPOS_DE_CARTAO, ...EVENTOS_EN },
  nivel: { restrito: 'restricted', livre: 'free', total: 'full' },
  grau_maximo: { sem_pin: 'no_pin' },
  escopos: ESCOPOS_EN,
  faces: { eventos: 'events' },
  recursos: {
    parear: 'pair', estado: 'state', eventos: 'events', falar: 'say', esperar: 'wait', cartoes: 'approvals', rotinas: 'routines',
    desfazer: 'undo', bloquear: 'lock', corpo: 'body',
  },
  estado: { ocioso: 'idle', trabalhando: 'working', esperando_voce: 'waiting_for_you', fora: 'away', em_corpo: 'embodied' },
  status: { ativa: 'active', pausada: 'paused' },
  grau: GRAUS,
  resultado: { aplicado: 'applied', recusado: 'rejected', falhou: 'failed' },
  de: { pessoa: 'person', agente: 'agent', sistema: 'system' },
  motivo: { nao_relevante: 'not_relevant', sem_agente: 'no_agent', orcamento: 'budget' },
  classe: { leitura: 'read', escrita: 'write', envio: 'send' },
  origem: { pessoa: 'person', terceiro: 'third_party' },
  decisao: { aprovar: 'approve', recusar: 'reject' },
  error: ERROS_EN,
  significado: {
    'trabalho da equipe (onde os agentes ficam trabalhando)': 'team work (where the agents work)',
    'reunião e conversa em grupo (salas)': 'meetings and group chat (rooms)',
    'pesquisa e documentos': 'research and documents',
    'execução de programas e código': 'running programs and code',
    'conexões com contas e aplicativos de fora': 'connections to outside accounts and apps',
    'coordenação': 'coordination',
  },
};
/** Na volta (pedido em inglês), só os valores que a ponte manda. O tipo só no pareamento (no corpo, o tipo é livre). */
const VALORES_PT: Record<string, Record<string, string>> = Object.fromEntries(
  ['nivel', 'origem', 'decisao', 'classe', 'escopos', 'faces'].map((c) => [c, Object.fromEntries(Object.entries(VALORES[c]).map(([pt, en]) => [en, pt]))]));
const TIPOS_DE_PONTE_PT: Record<string, string> = Object.fromEntries(Object.entries(TIPOS_DE_PONTE).map(([pt, en]) => [en, pt]));

/** O que a ponte manda e o Ergon guarda como veio (um JSON Schema, o resultado de uma ferramenta). */
const OPACOS_NA_IDA = new Set(['parametros', 'parameters', 'resultado', 'result']);
/** O que o Ergon devolve como veio (os argumentos que o agente passou à ferramenta do corpo, o JSON Schema declarado). */
const OPACOS_NA_VOLTA = new Set(['argumentos', 'parametros']);

/** A resposta em inglês: campos e valores fixos; o conteúdo, como veio. */
export function paraIngles(x: unknown, campo = ''): unknown {
  if (Array.isArray(x)) return x.map((v) => paraIngles(v, campo));
  if (typeof x === 'string') return VALORES[campo]?.[x] ?? x;
  if (!x || typeof x !== 'object') return x;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(x as Record<string, unknown>)) out[CAMPOS[k] ?? k] = OPACOS_NA_VOLTA.has(k) ? v : paraIngles(v, k);
  return out;
}

/** O pedido em português (aceita as duas línguas): campos e os valores que a ponte manda. */
export function paraPortugues(x: unknown, opcoes: { tipoDaPonte?: boolean } = {}, campo = ''): unknown {
  if (Array.isArray(x)) return x.map((v) => paraPortugues(v, opcoes, campo));
  if (typeof x === 'string') return (campo === 'tipo' && opcoes.tipoDaPonte ? TIPOS_DE_PONTE_PT[x] : VALORES_PT[campo]?.[x]) ?? x;
  if (!x || typeof x !== 'object') return x;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(x as Record<string, unknown>)) {
    const pt = CAMPOS_PT[k] ?? k;
    // as duas línguas no mesmo pedido: vale a portuguesa (a mais antiga)
    if (pt in out && pt !== k) continue;
    out[pt] = OPACOS_NA_IDA.has(k) ? v : paraPortugues(v, opcoes, pt);
  }
  return out;
}

/** Um evento (lista, SSE, WebSocket ou webhook) em inglês. */
export const eventoEmIngles = (e: { id?: number; tipo: string; dados: unknown; em?: string }) => paraIngles(e) as { id?: number; type: string; data: unknown; at?: string };

// ---------------------------------------------------------------- mensagens de erro
/** As mensagens de erro da Ponte em inglês, por código; as que dependem do pedido usam o que veio na portuguesa. */
const MENSAGENS: Record<string, (pt: string) => string> = {
  host: () => 'Address not allowed for the Bridge.',
  origem: () => 'The Bridge does not serve web pages.',
  modo_limpo: () => 'Ergon is in safe mode (testing without bridges and mods): bridges come back when the person turns safe mode off in Help.',
  token: (pt) => /não está mais/.test(pt) ? 'The person who paired this bridge is no longer in the workspace.'
    : /Mande o token/.test(pt) ? 'Send the bridge token: Authorization: Bearer ergp_…' : 'Unknown or revoked token: pair again in Ergon.',
  bloqueado: () => 'Ergon is locked for this person ("lock system"). They unlock it by signing in to the app with their password.',
  ritmo: () => 'Too many requests in a row: wait a few seconds.',
  fluxos: () => 'Too many open connections for this bridge.',
  escopo: (pt) => `This bridge does not have the "${paraIngles(/"([^"]+)"/.exec(pt)?.[1] ?? '', 'escopos')}" scope. The person who paired it changes that in Ergon (Connections › Bridges).`,
  face: (pt) => `The "${paraIngles(/"([^"]+)"/.exec(pt)?.[1] ?? '', 'faces')}" face is off for this bridge. The person who paired it turns it on in Ergon (Connections › Bridges).`,
  codigo: () => 'Invalid or expired code: generate another one in Ergon (Connections › Bridges).',
  validacao: (pt) => pt,
  pedido: (pt) => pt,
  interno: () => 'The Bridge could not do it right now.',
  agente: (pt) => /"([^"]+)"/.test(pt) ? `No agent "${/"([^"]+)"/.exec(pt)![1]}" on this team.` : /ativos/.test(pt) ? 'This team has no active agents.' : 'Agent not found on this team.',
  conversa: () => 'This conversation does not belong to this bridge.',
  confirmar_sem_pin: () => 'This bridge was paired "No PIN" (the platform has no keyboard), but that only applies after the person confirms it in the app, in Connections › Bridges, with their password.',
  precisa_pin: (pt) => `This is a critical action${/\(([^)]+)\)/.test(pt) ? ` (${paraIngles(/\(([^)]+)\)/.exec(pt)![1], 'grau')})` : ''}: request a challenge (GET /bridge/v1/pin/challenge) and send the proof of the typed PIN.`,
  pin_errado: (pt) => `Wrong PIN. ${/Restam (\d+)/.exec(pt)?.[1] ?? '?'} attempt(s) left before it locks.`,
  grau_trancado: (pt) => /5 vezes/.test(pt) ? 'Wrong PIN 5 times: critical actions on this bridge are now locked. Unlock them in the app, in Connections › Bridges.'
    : 'Critical actions on this bridge are locked (5 wrong PINs). Unlock them in the app, in Connections › Bridges.',
  sem_pin_definido: () => 'The person has not set the bridges PIN yet (in the app: Security › PIN).',
  chamada: (pt) => /já está/.test(pt) ? `This call is already "${paraIngles(/"([^"]+)"/.exec(pt)?.[1] ?? '', 'resultado')}".` : 'Call not found on this bridge.',
  selado: (pt) => /repetido/.test(pt) ? 'Repeated or out-of-time envelope.' : /incompleto/.test(pt) ? 'Incomplete sealed pairing.' : 'Envelope does not open: pair again.',
  caminho: () => 'Path outside the Bridge.',
  fluxo: () => 'Over the sealed channel, fetch events with ?since= (list).',
  metodo: () => 'Use POST (JSON-RPC 2.0).',
  messages: () => 'Send at least one message with role "user".',
  model: () => 'This team has no active agents.',
};
export function erroEmIngles(codigo: string, mensagem: string): { error: string; message: string } {
  return { error: ERROS_EN[codigo] ?? codigo, message: MENSAGENS[codigo]?.(mensagem) ?? mensagem };
}
