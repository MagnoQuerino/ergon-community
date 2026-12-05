import { limparCaminhos } from '../../../shared/caminhos.ts';
import type { TeamAgent } from './teamData.ts';
import type { CartaoTela } from './compartilhar-tela.ts';
import { t, type Chave, type Idioma } from '../i18n/index.ts';

interface Floor { id: string; building_id: string; level: number; name: string; slots: number; active: number; origin: 'base' | 'simulated' | 'entitlement' }
/** Andar com as contagens do servidor (agentes ativos por status de trabalho): janelas, selo e mapa sem carregar ninguém. */
export interface StructureFloor extends Omit<Floor, 'building_id'> { working: number; waiting: number; queued: number }
/** Estrutura da cidade (prédio, praça, área de lazer ou bairro) no lote (i, j) do mapa. */
export interface Structure { id: string; kind: string; name: string; i: number; j: number; origin: 'base' | 'local'; floors: StructureFloor[] }
/** GET /api/city/overview: a cidade inteira sem nenhum agente (total = agentes ativos). */
export interface CityOverview { total: number; structures: Structure[] }
/** Agente leve embutido nas respostas (conversas, cards, itens, busca): o bastante para o retrato e o nome. */
export interface AgentLite { id: string; name: string; role: string; color: string; char_key: string | null; look_seed: number | null; sector_name: string }
/** GET /api/city/agents: morador para a cena, com vaga e casa calculadas no servidor (iguais às de antes). */
export interface CityAgent extends AgentLite {
  building_id: string; floor_id: string; level: number; slot: number; house: number;
  run_status: 'queued' | 'running' | 'waiting_user' | null; last_outcome: string | null;
}
export interface CityAgentsPage { total: number; agents: CityAgent[]; next?: string | null }
/** O que as telas precisam saber da equipe sem a lista inteira (vem no /api/state). */
export interface TeamInfo {
  active: number; archived: number;
  coordinator: TeamAgent | null;
  /** quem revisa por padrão (a mesma regra do servidor que começa a revisão) */
  reviewer: { id: string; name: string } | null;
  /** os primeiros agentes ativos que não coordenam (dicas e exemplos da Ajuda) */
  others: Array<{ id: string; name: string }>;
}
export interface UsagePeriod { from: string; runs: number; runsWithTokens: number; tokensIn: number; tokensOut: number; runsWithCost: number; costUsd: number | null }
export type Billing = 'subscription' | 'credits' | 'api' | 'none';
export interface Usage {
  month: UsagePeriod; year: UsagePeriod; subscription: null | { provider: string; windows: Array<{ label: string; usedPercent: number; resetsAt: string | null }> };
  billing: Billing; costVisible: boolean; note: string; executor: 'real' | 'simulated';
  /** rc.27: limites e saldo de cada conta de IA, como o provedor informa; ausente = servidor de antes */
  accounts?: ContaDeIa[];
}
export interface JanelaDeUso { kind: 'sessao' | 'semana' | 'semana_modelo' | 'assinatura' | 'chave' | 'outro'; label: string; usedPercent: number; leftPercent: number; resetsAt: string | null; scope: 'conta' | 'modelo' }
export interface ContaDeIa { provider: string; plan: string | null; windows: JanelaDeUso[]; balanceUsd: number | null; unlimited: boolean; renewsAt: string | null; readAt: string | null }
export interface ModeloReserva { provider: string; model: string }
export type Raciocinio = 'high' | 'medium' | 'low' | 'modelo';
/** GET /api/team/ajustes: as escolhas da equipe que valem na equipe de IA, e as contas conectadas para montar a reserva */
export interface AjustesDaEquipe {
  reserva: { modo: 'auto' | 'lista' | 'desligado'; lista: ModeloReserva[]; emUso: ModeloReserva[] };
  naoTreinar: boolean; buscaPrivada: boolean; buscaPrivadaAguarda: boolean; arrumarCompetencias: boolean;
  /** anotar na memória depois da conversa (ligado por padrão) e a profundidade do raciocínio (alta por padrão) */
  anotarMemoria: boolean; raciocinio: Raciocinio;
  /** a voz do "Ouvir" (Piper por padrão) e o modelo da transcrição (base por padrão), rc.33; ausente = servidor de antes */
  vozFalar?: 'piper' | 'edge'; vozModelo?: 'base' | 'small';
  pendente: boolean; atualizacao: boolean; outros: number;
  pausa: { pausada: boolean; desde: string | null };
  opcoes?: { principal: { provider: string | null; model: string | null }; contas: Array<{ id: string; name: string; billing: Billing; models: Array<{ id: string; label: string }> }> };
}
/** GET /api/usage/composicao: do que é feita cada chamada ao modelo, por agente (frações de 0 a 1) */
export interface ComposicaoAgente {
  agentId: string; nome: string; execucoes: number; chamadas: number; mediaPorChamada: number;
  /** anexos: o que o sistema junta ao pedido (arquivos anexados, documentos citados, dados das contas) */
  partes: { instrucoes: number; ferramentas: number; memoria: number; anexos: number; conversa: number };
  instrucoes: { agente: number; base: number; competencias: number };
  cache: number | null; estimado: boolean;
  /** em quantos pedidos a conversa foi resumida pelo caminho (a parte antiga virou um resumo); ausente = servidor de antes */
  resumidas?: number;
}
export interface ComposicaoResumo { dias: number; agentes: ComposicaoAgente[]; geral: ComposicaoAgente | null }
/** floors só no GET /api/capacity (o /api/state traz só os totais) */
export interface Capacity { slots: number; active: number; free: number; floors?: Floor[]; maxFloors: number; note: string }
/** atualizando: o motor deste computador ainda não tem o conjunto da ferramenta (a atualização da equipe traz) */
export type ToolStatus = 'disponível' | 'parcial' | 'desligada' | 'bloqueada' | 'preparado' | 'planejado' | 'atualizando';
/** Ferramenta do catálogo do Ergon com o estado real ("planejado" nunca aparece como disponível). */
/** guarded: executa código — bloqueada por padrão, liberada só com a senha */
export interface AgentTool { id: string; label: string; kind: 'ergon' | 'ia'; status: ToolStatus; note: string; safe?: boolean; guarded?: boolean; platform?: boolean; toolset?: string; /** custo ou risco: a tela avisa */ aviso?: 'custo' | 'risco';
  /** rc.42: vale para a equipe toda (interruptor da equipe ou acesso total), não se escolhe por agente */ escopo?: 'equipe'; acessoTotal?: boolean }
export interface Sector { id: string; key: string; name: string; description: string | null; creates_tasks: 'demands' | 'explicit_only'; tools: string[]; skills: string[]; position: number; custom: number; members: number }
export interface Agent {
  id: string; name: string; role: string; color: string; status: 'active' | 'archived'; demo: number; floor_id: string; floor_level: number; building_id: string;
  /** chave do setor */
  profile: string; sector_name: string; run_status: 'queued' | 'running' | 'waiting_user' | null;
  /** personagem da equipe (ex.: "socrates"), bio curta, métodos, ferramentas e o modelo indicado */
  char_key: string | null; bio: string | null; skills: string[]; tools: AgentTool[]; model_hint: 'ponta' | 'intermediário' | 'econômico' | null;
  /** subagente: instruções, modelo próprio (vazio = padrão da conta) e skills da biblioteca */
  charter: string | null; model: string | null; provider: string | null; hermes_skills: string[]; deactivation_note: string | null;
  /** 1 = o Coordenador: o único cargo fixo (sempre presente; função, setor e ferramentas de coordenação não mudam) */
  coordinator: number;
  /** boneco sorteado do pacote gráfico ("Redefinir aparência"); null = o do personagem (ou pelo nome) */
  look_seed?: number | null;
  /** Último desfecho encerrado: "succeeded|<finished_at>", "failed|…" ou "cancelled|…" (reações da cena). */
  last_outcome: string | null;
  /** o jeito de falar dele com você (shared/personalities.ts) */
  personality?: string;
}
export interface AppState {
  workspace: { id: string; name: string; demo_data: number };
  capacity: Capacity;
  /** a equipe sem a lista inteira: listas por partes em /api/team/*, a cidade em /api/city/*, o perfil em /api/agents/:id */
  team: TeamInfo;
  sectors: Sector[];
  teamAutorun: boolean;
  /** a equipe puxa conversa quando você chega (ligado por padrão) */
  teamInitiative?: boolean;
  /** passos por pedido (idas ao modelo de IA antes de parar): 20 por padrão, a pessoa escolhe de 5 a 60 */
  teamMaxTurns?: number;
  /** a escolha ainda não chegou à equipe (estava desligada, ou o envio falhou: o sistema tenta de novo sozinho) */
  teamMaxTurnsPendente?: boolean;
  /** quantos outros workspaces usam a mesma equipe (a escolha vale para todos eles) */
  teamMaxTurnsOutros?: number;
  /** resumir as conversas longas mais cedo (ligado por padrão): a parte antiga da conversa vira um resumo */
  teamCompactacao?: boolean;
  /** a escolha ainda não chegou à equipe (o sistema tenta de novo sozinho) */
  teamCompactacaoPendente?: boolean;
  /** a equipe é de antes desta opção: a escolha fica guardada e chega com a próxima atualização da equipe */
  teamCompactacaoAtualizacao?: boolean;
  /** ajudantes temporários dos agentes (ligados por padrão, poucos ao mesmo tempo) */
  teamAjudantes?: { ligado: boolean; max: number };
  /** quantos agentes já trabalham no próprio perfil (memória, competências e conversas dele) */
  teamPerfis?: { total: number; prontos: number };
  /** rc.27: a equipe em pausa (nenhum trabalho novo começa até retomar); ausente = servidor de antes */
  teamPausa?: { pausada: boolean; desde: string | null };
  /** personagens da equipe de partida com nome ou história de outro tema (0 = tema padrão) */
  themed: number;
  /** processos (cards, rotinas, revisões) seguem o limite; conversas não entram nele */
  runs: { running: number; queued: number; waiting: number; processes: number; limit: ProcessLimit; daily?: DailyLimit; cardsWaiting: number };
  decisionsPending: number;
  executor: { mode: 'real' | 'simulated'; label: string };
  serverTime: string;
}
export interface Me {
  user: { id: string; username: string; displayName: string; avatar?: string | null }; workspaceId: string; role: string; csrf: string; workspaces: Array<{ id: string; name: string; role: string }>;
  /** tela trancada por inatividade; instalação já protegida (cifrada); minutos até trancar; 2º fatores da pessoa */
  locked: boolean; protected: boolean; idleMinutes: number; factors: { totp: boolean; passkeys: number }; mode: 'local' | 'cloud'; rpId: string; recovery: boolean;
  /** a reserva pela senha do Ergon World deixou de abrir (a senha mudou lá): escolher de novo */
  recoveryWorldStale?: boolean;
  /** primeiro acesso: perguntar se liga o destrancar sozinho (ajudante presente, ainda sem escolha) */
  autoUnlockPrompt: boolean;
  /** várias pessoas no computador: quem administra a instalação; a parte da pessoa ainda fechada (digitar a senha); quantas contas */
  admin: boolean; personSealed: boolean; people: number;
  /** boas-vindas: 'pending' = conta nova ainda sem as perguntas iniciais */
  onboarding: 'pending' | 'done';
  prefs: Prefs;
  /** termos de uso: a versão atual e se a pessoa já aceitou (sem aceite, o aviso aparece uma vez) */
  termos?: { versao: string; aceitos: boolean; aceitosEm: string | null };
  /** rc.47: o aviso de consentimento da Lei DPDP (Índia), quando o dono do workspace liga; config só com ele ligado */
  dpdp?: EstadoDpdp;
}
export interface ConfigDpdp {
  responsavel: string; prazoDias: number;
  grievance: { nome: string; email: string; telefone: string; endereco: string };
  consentManager: { nome: string; registro: string; url: string } | null;
}
export interface EstadoDpdp { ligado: boolean; versao: string; aceito: boolean; aceitoEm: string | null; retiradoEm: string | null; config: ConfigDpdp | null }
/** Preferências da pessoa: dicas ligadas, dicas dispensadas e tour inicial feito. */
/** updateNotice: procurar versão nova ao abrir e mostrar "Atualização disponível" (ligado por padrão) */
/** lang: o idioma escolhido pela pessoa (sem escolha: o do navegador) */
export interface Prefs { tips: boolean; dismissed: string[]; tourDone: boolean; updateNotice: boolean; cityCalm: boolean; musicVolume: number; musicShuffle: boolean; cityBarCollapsed?: boolean; lang?: Idioma;
  /** rc.50 (item 8): os atalhos da pessoa */ atalhos?: import('./atalhos.ts').PrefAtalhos }
export interface OnboardingOptions {
  state: 'pending' | 'done'; choice: { use?: string; niche?: string; preset?: string; skipped?: boolean } | null;
  uses: Array<{ key: string; label: string; hint: string }>; niches: Array<{ key: string; label: string }>;
  presets: Array<{ key: string; title: string; summary: string; size: number; sectors: string[] }>;
}
export interface OnboardingResult {
  preset: { key: string; title: string; summary: string }; coordinator: string;
  team: Array<{ id: string; name: string; role: string; sector: string; sectorName: string; charKey: string | null }>;
}
export interface VersionInfo { version: string; build: string; mode: 'local' | 'cloud'; latest: { version: string; notes: string | null; url: string | null } | null; updateAvailable: boolean;
  /** última consulta que deu certo; configured: esta instalação consulta versões novas */
  checkedAt?: string | null; configured?: boolean;
  /** versões publicadas anteriores à instalada (a mais nova primeiro); rollback: dá para voltar pelo Ergon Desktop */
  previous?: Array<{ version: string; url: string | null; publishedAt: string | null; prerelease: boolean; rollback?: 'pode' | 'antiga' | 'sem-pacote' | 'instalada-fora' }> }
/** Estado público da entrada (antes do login). sealed: reiniciado e trancado, só senha ou frase abrem os dados. */
export interface AuthState { needsSetup: boolean; authenticated: boolean; locked: boolean; sealed: boolean; protected: boolean; mode: 'local' | 'cloud'; rpId: string; publicUrl: string; setupTokenRequired: boolean;
  /** conta nova neste computador: qualquer pessoa ('aberto'), só com convite ('convite'), ou não se aplica (null) */
  signup?: 'aberto' | 'convite' | null;
  /** a versão dos termos de uso que a conta nova aceita */
  termosVersao?: string;
  /** "Esqueci a senha" oferece a senha do Ergon World (alguém aqui a escolheu como reserva) */
  worldRecovery?: boolean }
export interface SecurityStatus {
  mode: 'local' | 'cloud'; protected: boolean; recovery: boolean;
  /** as duas reservas: a frase confirmada e a senha do Ergon World (null: não escolhida); se o World está aqui e o e-mail ligado */
  phrase?: boolean; recoveryWorld?: { email: string; stale: boolean } | null; worldRecovery?: { available: boolean; email: string | null };
  autoUnlock: Array<{ id: string; label: string; createdAt: string }>;
  /** trancamento: desligado = abre sozinho ao reiniciar (a proteção é a do computador); na nuvem é sempre ligado */
  lock: { enabled: boolean; forced: boolean; sessionDays: number };
  totp: boolean; passkeys: Array<{ id: string; name: string; created_at: string; last_used_at: string | null }>; idleMinutes: number; rpId: string; publicUrl: string; minPassword: number; motorVault: boolean;
  /** ajudante do computador (guarda a chave do destrancar sozinho no cofre do sistema) */
  agent: { label: string; platform: string } | null; agentConfigured: boolean; autoUnlockPending: boolean; autoUnlockAsked: string | null;
  sessions: Array<{ id: string; created_at: string; last_seen_at: string | null; user_agent: string | null; ip: string | null; current: number }>; recentAuth: boolean;
  /** várias pessoas: quantas contas e se as partes já estão isoladas (cada uma só abre pela própria pessoa) */
  people?: { count: number; isolated: boolean };
}
/** Pessoas neste computador (só quem administra vê): sem nada do conteúdo de ninguém. */
export interface PeopleInfo {
  signup: 'aberto' | 'convite'; isolated: boolean; invites: Array<{ id: string; created_at: string; expires_at: string }>;
  people: Array<{ id: string; username: string; displayName: string; createdAt: string; lastSeen: string | null; admin: boolean; phrase: boolean; open: boolean; migrated: boolean }>;
}
export interface BoardSummary { id: string; name: string; origin: 'native' | 'mirror'; audience: 'team' | 'user'; source: string | null; sync_state: string | null; last_synced_at: string | null; last_error: string | null }
/** system_key: o código fixo das colunas do sistema (todo, doing, with_you, done); null nas colunas de quadros espelhados */
export interface Column { id: string; name: string; position: number; system_key?: 'todo' | 'doing' | 'with_you' | 'done' | null }
/** Trabalhos ao mesmo tempo: a sua escolha (ou o padrão da máquina), sob o teto do plano. limit null = sem limite. */
/** execuções por dia: limit 0 = sem limite */
export interface DailyLimit { limit: number; choice: number | null; used: number; freesAt: string | null }
export interface ProcessLimit {
  limit: number | null; choice: 'auto' | 'ilimitado' | number; machine: number; cap: number | null; memoryGb: number; cpus: number;
}
export interface TaskCard {
  id: string; number: number; column_id: string; agent_id: string | null; title: string; description: string; completed: number;
  completed_by: string | null; origin: string; is_fixture: number; revision: number; link_state: string | null; link_conflict: string | null; proposals: number;
  external_assignee: string | null; parent_task_id: string | null; run_status: string | null; de_fora?: string | null; handoffs: number; is_help: number; team_number: number | null; team_agent_id: string | null;
  updated_at: string;
  /** prazo (AAAA-MM-DD) ou null */
  due_on: string | null;
  /** quadro do card de origem: 'user' = você enviou à equipe; 'team' = um agente pediu ajuda */
  parent_audience: 'user' | 'team' | null;
  /** estado real do trabalho (cards da equipe) e arquivos do card */
  work_state: string | null; requires_approval: number; inputs: number; deliverables: number;
  /** fila da equipe: marcado como prioridade (vai ao topo) */
  priority?: number;
  /** responsável e agente do card enviado à equipe (nome e cor vindos do servidor; desativados incluídos) */
  agent_name?: string | null; agent_color?: string | null; team_agent_name?: string | null; team_agent_color?: string | null;
  /** quadros da pessoa (rc.41): o que aparece no card — subtarefas [feitas, total], contadores, pessoas e valores dos campos */
  card?: ResumoCartao | null;
}
/** Campos próprios de um quadro da pessoa (rc.41). A cor de uma opção é uma chave da paleta (lib/cartao-tela.ts). */
export type TipoCampo = 'text' | 'number' | 'date' | 'select' | 'labels' | 'person';
export interface OpcaoCampo { id: string; name: string; color: string }
export interface CampoQuadro { id: string; boardId: string; name: string; type: TipoCampo; options: OpcaoCampo[]; position: number; showOnCard: boolean }
export type ValorCampo = string | number | string[] | null;
export interface PessoaWs { id: string; name: string; username?: string }
export interface ResumoCartao { sub: [number, number] | null; comments: number; links: number; files: number; people: PessoaWs[]; values: Record<string, ValorCampo>; mine: boolean }
/** O que vai dentro do cartão (GET /api/tasks/:id/card). */
export interface Cartao {
  taskId: string; editable: boolean; mirror: boolean; fields: CampoQuadro[]; values: Record<string, ValorCampo>;
  subtasks: Array<{ id: string; title: string; done: boolean; position: number }>;
  links: Array<{ id: string; url: string; title: string }>;
  people: PessoaWs[]; members: PessoaWs[];
  comments: Array<{ id: string; authorType: 'user' | 'agent'; authorName: string; body: string; createdAt: string; mine: boolean }>;
  attachments: Array<{ id: string; artifactId: string; filename: string; mime: string | null; size: number | null; available: boolean }>;
  limits: { comment: number };
}
export interface BoardView { board: BoardSummary; columns: Column[]; tasks: TaskCard[]; fields?: CampoQuadro[]; members?: PessoaWs[] }
/** queued: 1 = na fila da conversa (Ctrl+Enter); vai para o agente quando ele terminar */
/** A transcrição de um áudio da conversa (rc.33), gravada no servidor; motivo da falha: código (a tela tem os textos). */
export interface Transcricao { estado: 'transcrevendo' | 'preparando' | 'pronta' | 'falhou'; texto: string | null; motivo: string | null; duracao: number | null }
export interface Attachment { id: string; filename: string; mime: string; size: number; transcricao?: Transcricao }
export interface Message { id: string; role: 'user' | 'agent' | 'system'; content: string; mode: 'real' | 'simulated' | 'local'; run_id: string | null; created_at: string; run_status: string | null; queued?: number; attachments?: Attachment[];
  /** responde citando esta mensagem */ reply_to?: string | null;
  /** entrega de cards: os cards dela (estado e rodada), para Revisar ali mesmo */ cards?: Array<{ id: string; number: number; title: string; completed: number; work_state: string | null; review_round: number }>;
  /** marcada por você */ marked?: number;
  /** rc.50 (itens 4 e 7): a marca do comando que gerou esta mensagem (quem executou, a rodada, o veredito) */
  comando?: MarcaComando;
  /** rc.55: o conteúdo compartilhado nesta mensagem (o cartão) */ cartao?: CartaoTela }
export interface MarcaComando { cmd: string; tipo: 'meta' | 'repetir' | 'checagem' | 'revisao'; rodada?: number; total?: number; quem?: string; veredito?: 'aprovado' | 'ajustar' | 'refazer' | null; falhou?: boolean }
/** purpose: conversa aberta por uma rotina ("routine:<id>", "routine-recommend"); null = conversa comum com o agente */
export interface Conversation { id: string; agent_id: string; title: string; created_at: string; last_at: string | null; purpose?: string | null; read_at?: string | null; archived_at?: string | null; pinned_at?: string | null }
/**
 * Conversa na lista: last_at = a última atividade (de qualquer um); unread = mensagens do colega que você ainda não
 * viu; waiting = pedidos esperando você; priority = a marca do agente (urgente ou "precisa de você").
 */
export interface RecentConversation {
  id: string; agent_id: string; title: string; created_at: string; last_user_at: string | null; last_at: string | null;
  pinned_at?: string | null; priority?: 'urgente' | 'alta' | null; priority_reason?: string | null; unread?: number; waiting?: number;
  last_text?: string | null; last_role?: string | null;
  /** o colega da conversa (retrato e nome sem a lista da equipe) */
  agent?: AgentLite;
}
/** Rótulo curto de cada tipo de proposta (cartões da conversa e "aguardando você"). */
const TIPOS = ['question', 'routine', 'routine_edit', 'sector', 'create_agent', 'tools', 'permission', 'handoff', 'edit_agent', 'deactivate_agent', 'reactivate_agent', 'sector_edit',
  'sector_new', 'task', 'ledger', 'delete_task', 'info_request', 'batch', 'purge', 'conexao', 'depois_de_ler', 'regra', 'segredo', 'aprovacao', 'gestao', 'canal_externo'] as const;
/** Uma tabela de rótulos lida na hora de mostrar: cada chave pelo dicionário, no idioma atual (a tela redesenha ao trocar). */
const rotulo = t as (chave: Chave) => string;
function rotulos(chaves: readonly string[], chave: (k: string) => Chave): Record<string, string> {
  const tem = new Set(chaves);
  return new Proxy({} as Record<string, string>, {
    get: (_o, k) => (typeof k === 'string' && tem.has(k) ? rotulo(chave(k)) : undefined),
    has: (_o, k) => typeof k === 'string' && tem.has(k),
    ownKeys: () => [...tem],
    getOwnPropertyDescriptor: (_o, k) => (typeof k === 'string' && tem.has(k) ? { enumerable: true, configurable: true, value: rotulo(chave(k)) } : undefined),
  });
}
export const PROPOSAL_KIND: Record<string, string> = rotulos(TIPOS, (k) => `servidor.tipo.${k}` as Chave);
export interface Proposal { id: string; conversation_id: string | null; run_id: string | null; kind: 'conexao' | 'depois_de_ler' | 'aprovacao' | 'regra' | 'gestao' | 'sector' | 'create_agent' | 'tools' | 'permission' | 'routine' | 'routine_edit' | 'question' | 'edit_agent' | 'deactivate_agent' | 'reactivate_agent' | 'sector_edit' | 'sector_new' | 'task' | 'ledger' | 'delete_task' | 'info_request' | 'handoff' | 'batch' | 'purge' | 'segredo' | 'canal_externo'; summary: string; status: 'proposed' | 'applied' | 'rejected' | 'failed'; result: string | null; created_at: string; payload?: string | null;
  /** comando para aprovar (rc.33): o comando, só para "Ver detalhes técnicos", e a etiqueta do risco */
  detalhe?: string | null; risco?: string | null; liberavel?: boolean;
  /** rc.50 (item 13): o modelo fixo do cartão, montado no servidor (server/src/services/cartao-modelo.ts) */
  modelo?: import('./cartao-tipo.ts').ModeloCartao;
  /** rc.50 (item 14): o fluxo de aprovação com outras pessoas, quando o cartão tem um */
  fluxo?: import('./cartao-tipo.ts').TrilhaFluxo }
export interface ModelEntry { id: string; label: string; vendor: string; input: number | null; output: number | null; tier: 'grátis' | 'econômico' | 'intermediário' | 'ponta' | null; /** curta, do World (os modelos do Ergon AI) */ description?: string }
export interface ModelCatalog { default: { provider: string | null; model: string | null; label: string }; providers: Array<{ id: string; name: string; billing: Billing; models: ModelEntry[] }> }
export interface AiStatus {
  executor: 'real' | 'simulated'; available: boolean;
  /** o motor não respondeu a tempo (sem memória, ocupado): mostra o que se sabe e confere de novo */
  ocupado?: boolean;
  /** motor de IA da pessoa: conta nova fica "ligando" por até ~1 min */
  motor?: { state: 'desligado' | 'ligando' | 'renovando' | 'aberto' | 'erro'; error: string | null } | null;
  /** chave própria (BYOK): provedores que aceitam a chave de API da pessoa; o valor nunca volta */
  byok?: Array<{ id: string; name: string; url: string | null; connected: boolean }>;
  /** endpoints próprios (OpenAI-compatível, LM Studio, Ollama) ligados */
  byokCustom?: Array<{ id: string; name: string; baseUrl: string; model: string }>;
  ergonAi?: boolean;
  accounts: Array<{ id: string; name: string; billing: Billing; about: string; site: string; connected: boolean; detail: string }>;
  default: { provider: string | null; model: string | null; label: string; billing: Billing };
}
export interface Skill { name: string; description: string; category: string; enabled: boolean; origem?: 'equipe' | 'loja' | 'enviada' | 'criada' }
export interface Integration {
  kind: string; name: string; /** nome do workspace de onde vem a conta, quando emprestada */ sharedFrom?: string | null;
  /** os outros workspaces que usam a conta que mora aqui (desconectar aqui não corta o acesso deles) */
  usadaEm?: string[];
  /** a mesma conta já conectada noutro workspace seu, para usar aqui sem conectar de novo (só o dono vê) */
  reutilizaveis?: Array<{ workspaceId: string; workspace: string; conta: string | null; /** qual das contas de lá ('' = a principal) */ origemConta?: string }>;
  /** oauth: login com a conta · qr: WhatsApp · token: credencial colada · soon: ainda não (motivo em "soon") */
  auth: 'oauth' | 'qr' | 'token' | 'soon'; group: 'contas' | 'tarefas' | 'conversas' | 'vendas' | 'suporte' | 'documentos' | 'financeiro'; about: string; tasks: boolean; site: string; soon: string | null;
  /** extras: links com rótulo e textos com botão de copiar, fora dos passos */
  help: { url: string; steps: string; /** no alto da tela de conectar, à vista, antes dos passos */ antes?: string; extras?: Array<{ rotulo: string; url: string } | { rotulo: string; copiar: string }> } | null;
  fields: Array<{ name: string; label: string; secret: boolean; placeholder: string; opcional?: boolean }>;
  state: 'off' | 'pending' | 'connected' | 'error'; account: string | null;
  connectedAt: string | null; lastSyncAt: string | null; error: string | null; ready: boolean;
  /** conectada do jeito que o serviço deixou de recomendar (ex.: token pessoal do Pipefy): funciona, e a tela pede para reconectar */
  aviso?: string | null;
  /** Google com o app em modo de teste: até quando a autorização vale (depois, entrar de novo) */
  renewBy?: string | null;
  /** login com a conta: o que falta registrar e onde está o guia */
  setup: { needs: string; doc: string; place: string } | null;
  live: { status: string; qr: string | null; me: string | null; error: string | null; read: number; seen: number } | null;
  /** Microsoft sem conta conectada: o primeiro login voltou dizendo que a empresa exige o administrador (o pedido pronto) */
  adminBase?: { link: string; erro: string | null } | null;
  /** todas as contas deste aplicativo (rc.29), a principal primeiro; com uma só, a tela é a de sempre */
  contas?: ContaDaTela[];
}
/** Uma das contas de um aplicativo (GET /api/integrations, server/src/services/integrations.ts). conta '' = a principal. */
export interface ContaDaTela {
  conta: string; id: string; principal: boolean; /** o apelido ou, sem ele, o e-mail, o número ou o nome da conta */ nome: string; apelido: string | null; account: string | null;
  state: Integration['state']; /** a equipe e as rotinas usam esta conta (a pessoa pode desligar) */ ativa: boolean; error: string | null; connectedAt: string | null; lastSyncAt: string | null;
  sharedFrom: string | null; live: Integration['live']; renewBy: string | null; aviso: string | null;
}
/**
 * Uma etapa do consentimento da Microsoft (GET /api/conexoes): base (enviar e-mail e criar arquivos), trabalho (Teams), leitura
 * (na empresa, costuma pedir o administrador) e canais (opcional, sempre o administrador). `link`: o pedido ao administrador,
 * pronto para a pessoa copiar e enviar.
 */
export interface EtapaConsentimento {
  id: 'base' | 'trabalho' | 'leitura' | 'canais';
  estado: 'ok' | 'falta' | 'pedido' | 'bloqueado' | 'aprovado';
  opcional: boolean; administrador: boolean; link: string | null; erro: string | null;
}
export type View = 'ambiente' | 'agentes' | 'tarefas' | 'equipe' | 'rotinas' | 'documentos' | 'conexoes' | 'configuracao' | 'atividade' | 'ajuda' | 'world' | 'governanca' | 'loja';

// i18n-ok: nomes de produto (marcas), não se traduzem
export const SOURCE_LABEL: Record<string, string> = {
  microsoft: 'Microsoft', google: 'Google Tasks', asana: 'Asana', todoist: 'Todoist', trello: 'Trello', jira: 'Jira', clickup: 'ClickUp', monday: 'monday.com', // i18n-ok: nomes de produto
  notion: 'Notion', linear: 'Linear', airtable: 'Airtable', smartsheet: 'Smartsheet', pipefy: 'Pipefy', github: 'GitHub Projects', // i18n-ok: nomes de produto
};

/**
 * Remove as linhas de controle ([[...]]) que os agentes escrevem para o Ergon aplicar — as conhecidas e qualquer outra
 * no mesmo formato (nome e atributos="…"): uma linha que o modelo inventou nunca aparece crua na conversa.
 */
/** O texto do agente para a tela: sem as linhas de controle e sem caminho do motor (rc.33, shared/caminhos.ts). */
export const stripControl = (s: string): string => limparCaminhos(s)
  .replace(/\[\[\s*(pedir-ajuda|pedir-permissao|liberar-ferramenta|mover|novo-agente|ferramenta|propor-rotina|sugerir-rotina|ajustar-rotina|reapresentar-rotina|configurar-rotina|perguntar|editar-agente|desativar-agente|reativar-agente|editar-setor|novo-setor|propor-tarefa|categoria|plano|etapa|apagar-card|cancelar-card|prioridade|pasta|mover-arquivo|renomear-arquivo|renomear-pasta|lixeira|treinar|assumir|copiar-arquivo|salvar-documento|apagar|esvaziar-lixeira|card|tarefa|titulo|título|renomear-card)\b(?:[^\]]|\](?!\]))*\]\]\s*/gi, '')
  .replace(/\[\[\s*[a-zà-ú][\wà-ú-]*(?:\s+[\wà-ú-]+\s*=\s*"[^"]*")+\s*\]\]\s*/gi, '')
  .trim();

// Rotinas -------------------------------------------------------------------------------------------------
export type RoutineTrigger = { kind: 'manual' } | { kind: 'schedule'; days: number[]; time: string; tz?: string };
/** arquivo escolhido para uma rotina: de Documentos ou do OneDrive/Google Drive */
/** conta: de qual das contas Microsoft ou Google ('' ou ausente = a principal) */
export interface FileRef { kind: 'ergon' | 'microsoft' | 'google'; id: string; name: string; conta?: string }
export type ParamValues = Record<string, Array<string | FileRef>>;
/** o que a rotina acompanha (configurado uma vez) */
export interface ParamSpec { key: string; label: string; kind: 'lista' | 'urls' | 'arquivos'; placeholder?: string; hint?: string; required?: boolean; max?: number }
/** o que a rotina pede na hora de executar */
export interface InputSpec { text?: { label: string; placeholder: string; required?: boolean }; files?: { label: string; required?: boolean; max?: number; accept?: string }; oneOf?: boolean }
export interface RoutineTemplate {
  key: string; name: string; category: string; benefit: string; produces: string; examines: string;
  needs: Array<{ id: string; label: string; ok: boolean }>; agents: string[]; agentNames: string[];
  modes: Array<'manual' | 'schedule' | 'event' | 'condition'>; approvals: string; privateData: boolean; phase: number;
  sample?: string; schedule: string | null; defaultTrigger: RoutineTrigger | null; sources: string[]; installed: Array<{ id: string; status: string }>;
  input?: InputSpec; params?: ParamSpec[]; proposes?: 'tarefas' | 'lancamentos'; outputs?: string[];
}
export interface RoutineLibrary { categories: Record<string, string>; routines: RoutineTemplate[] }
export type RoutineRunStatus = 'queued' | 'gathering' | 'running' | 'succeeded' | 'skipped' | 'failed' | 'cancelled' | 'missed';
export interface Routine {
  id: string; name: string; template: string | null; templateName: string | null; category: string; categoryLabel: string;
  status: 'setup' | 'active' | 'paused'; version: number; conversationId: string | null; agentId: string | null; agentName: string | null; hasSetup: boolean;
  trigger: RoutineTrigger; schedule: string; nextRunAt: string | null; lastRunAt: string | null; running: boolean;
  /** na nuvem (Ergon World): este computador não roda a rotina até ela voltar */ remote?: boolean;
  last: { id: string; status: RoutineRunStatus; summary: string | null; finished_at: string | null; created_at: string; error: string | null } | null;
  config: { sources: string[]; sourceLabels: string[]; condition: 'sempre' | 'novidades' | 'sinal'; instruction: string; extra: string; ajustes?: Array<{ id: string; texto: string; em: string }>; deliver: string[]; staleDays: number; params: ParamValues;
    /** as contas que a rotina lê, quando há mais de uma do mesmo aplicativo (vazio = todas) */ contas?: string[] };
  /** o que pede ao executar, o que acompanha e o que falta configurar */
  input: InputSpec | null; paramSpecs: ParamSpec[]; missing: string[]; outputs: string[]; proposes: 'tarefas' | 'lancamentos' | null;
}
export interface CloudFile { provider: 'microsoft' | 'google'; conta?: string; id: string; name: string; size: number; modified: string | null; mime: string; folder: string }
export interface ArtifactRow { id: string; filename: string; mime: string; size: number; task_id: string | null; created_at: string }
export type RoutineDeliverable = { type: 'conversa'; id: string } | { type: 'arquivo'; id: string; name: string };
export interface RoutineRun {
  id: string; routine_id: string; name: string; version: number; trigger: 'manual' | 'schedule' | 'chat'; slot: string | null; status: RoutineRunStatus;
  mode: 'real' | 'simulated' | 'local' | null; run_id: string | null; summary: string | null; deliverables: RoutineDeliverable[]; error: string | null;
  created_at: string; started_at: string | null; finished_at: string | null; tokens: number | null; cost: number | null; agent: string | null;
  /** conferência da entrega (contrato de evidência) */
  verdict: 'validado' | 'parcial' | 'reprovado' | null;
}
/** o que a conferência prova, nível a nível (nenhum é "a análise está certa") */
export interface EvidenceLevels {
  coleta: 'completa' | 'parcial' | 'sem_fontes'; citacoes: 'conferidas' | 'com_erro' | 'sem_modelo'; numeros: 'conferidos' | 'com_erro' | 'nao_conferidos';
  cobertura: 'completa' | 'completada_pelo_ergon' | 'nao_se_aplica'; analise: 'nao_verificada'; humano: 'revisao_necessaria' | 'opcional';
}
export interface RoutineSourceRead { account: 'microsoft' | 'google'; what: 'agenda' | 'email' | 'tarefas' | 'arquivos'; status: 'ok' | 'nao_conectada' | 'sem_permissao' | 'expirada' | 'erro'; label: string | null; count: number; ms: number; detail?: string; truncated?: boolean }
export interface RoutineRunDetail extends RoutineRun {
  facts: string | null; output: string | null;
  checks: { verdict: RoutineRun['verdict']; criteria: Array<{ id: string; label: string; ok: boolean; detail?: string }>; reads: RoutineSourceRead[]; warnings: string[]; panel: string; levels: EvidenceLevels | null } | null;
  /** o pedido desta execução (texto e arquivos) */
  params: string | null;
  /** rc.51 (Livre ampliado): o que esta execução fez sozinha, sem cartão; Desfazer onde houver volta */
  sozinha?: Array<{ em: string; texto: string; tipo: 'gestao' | 'conta'; desfazer: { id: string; estado: 'feito' | 'desfeito'; podeDesfazer: boolean } | null }>;
}
export interface RoutineSetupState {
  routine: Routine;
  template: { name: string; benefit: string; produces: string; approvals: string; sample: string | null; sources: string[] } | null;
  setup: {
    status: 'studying' | 'asking' | 'adapting' | 'ready' | 'failed'; conversationId: string; agentId: string | null; pendingQuestions: number; error: string | null;
    adapted: { source: 'ia' | 'ergon'; summary: string; noted: string; changes: string[]; schedule: string } | null;
  } | null;
  firstRun: { id: string; status: RoutineRunStatus; mode: string | null; summary: string | null; output: string | null; error: string | null; deliverables: RoutineDeliverable[] } | null;
}
export interface RecommendState { enabled: boolean; next: string | null; last: string | null; needsAi: boolean }
/** O que um card que espera você pede: informação, aprovação (ou confirmação), uma decisão ou nova tentativa. */
export type Need = 'info' | 'approval' | 'review' | 'retry';
/** Pedido de um card repassado na conversa pelo agente dela (cartão para responder ali mesmo). */
export interface RequestPayload { taskId: string; number: number; title: string; need: Need; agent: string; question: string | null; excerpt: string | null; review?: boolean; round?: number }
export interface Decisions {
  /** task_id e task_number: ação numa conta pedida num card da equipe (o item leva ao card) */
  proposals: Array<{ id: string; kind: Proposal['kind']; summary: string; payload?: string | null; detalhe?: string | null; risco?: string | null; liberavel?: boolean; modelo?: import('./cartao-tipo.ts').ModeloCartao; fluxo?: import('./cartao-tipo.ts').TrilhaFluxo; created_at: string; conversation_id: string | null; agent_id: string | null; agent_name: string | null; purpose: string | null; task_id?: string | null; task_number?: number | null }>;
  waiting: Array<{ id: string; conversation_id: string | null; agent_id: string; agent_name: string; created_at: string }>;
  /** cards da equipe parados à espera de você */
  cards: Array<{ id: string; number: number; title: string; work_state: string; agent_id: string | null; agent_name: string | null; updated_at: string; need: Need; question: string | null; external: boolean; justification: string | null;
    /** a entrega no modelo (o tipo e os itens curtos do cartão) */
    modelo?: { tipo: 'decisao' | 'entrega' | 'relatorio' | 'pergunta' | 'bloqueio'; lead: string | null; itens: string[] } | null }>;
  linkList: Array<{ id: string; task_id: string; number: number; title: string; related_number: number; related_title: string; reason: string }>;
  ruleList: Array<{ id: string; text: string; created_at: string }>;
  total: number;
  links: number; rules: number; refusedRoutines: Array<{ id: string; summary: string; decided_at: string }>;
}

/** Saúde do Ergon (Configurações › Saúde): os quatro estados, do melhor para o pior. */
export type Saude = 'operacional' | 'limitado' | 'atencao' | 'indisponivel';
export interface PainelSaude { estado: Saude; rotulo: string; resumo: string; componentes: Array<{ id: string; nome: string; estado: Saude; detalhe: string }>; geradoEm: string }
// Treinar: competências que a pessoa ensina a um agente (revisadas e aprovadas antes de valer; só do agente)
export interface TrainingSources {
  files: Array<{ id: string; name: string; status: 'lido' | 'sem_texto' | 'nao_suportado' | 'erro'; chars: number; detail?: string }>;
  links: Array<{ url: string; status: 'pendente' | 'lido' | 'falhou'; chars: number; detail?: string }>;
}
export interface Training {
  id: string; agentId: string; skillName: string; skillId: string | null; status: 'executando' | 'em_revisao' | 'falhou' | 'aprovado' | 'descartado';
  title: string; request: string; sources: TrainingSources; draft: Record<string, string> | null; summary: string | null; problems: string[];
  error: string | null; createdAt: string; decidedAt: string | null;
}
export interface AgentSkill {
  id: string; agentId: string; name: string; title: string; description: string; status: 'ativa' | 'desativada' | 'removida'; version: number;
  createdAt: string; updatedAt: string; uses: number; lastUsedAt: string | null; files: Record<string, string>;
  versions: Array<{ version: number; createdAt: string; trainingId: string | null; sources: TrainingSources }>;
}
export interface TrainingList { skills: AgentSkill[]; trainings: Training[] }
/** A memória longa de um agente (rc.27): pronta = o agente já trabalha no próprio perfil */
export interface MemoriaDoAgente {
  pronta: boolean; notas: string; pessoa: string;
  pendentes: Array<{ id: string; criado: number | null; alvo: 'pessoa' | 'notas'; itens: Array<{ acao: string; texto: string; antes: string }> }>;
}
