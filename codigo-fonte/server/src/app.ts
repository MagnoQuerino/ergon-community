import fastifyCookie from '@fastify/cookie';
import { gravarNivel, lerNivel, NIVEIS, PROPOSTAS_LIVRES, type Nivel } from './services/nivel-aprovacoes.ts';
import { antesDaRota, feitoSozinho, historico as historicoDesfazer, marcar as marcarDesfazer, porId as passoPorId, proximo as proximoDesfazer, registrar as registrarDesfazer, type Passo, type Pendente } from './services/desfazer.ts';
import { FluxosAprovacao, type Escopo, type Fluxo } from './services/fluxos-aprovacao.ts';
import { ESCOPOS as ESCOPOS_PONTE, FACES as FACES_PONTE, Pontes, type EscopoPonte, type Face as FacePonte } from './services/ponte/nucleo.ts';
import { acordarNoCorpo, servidorDaPonte } from './services/ponte/servidor.ts';
import { Corpos } from './services/ponte/corpos.ts';
import { PinsDaPonte } from './services/ponte/pin.ts';
import { WebhooksDaPonte } from './services/ponte/webhooks.ts';
import { paraPortugues } from './services/ponte/ingles.ts';
import { bloquear, comandosDe, criarComando, desbloquear, estaBloqueado, freio, nomesDoFreio, removerComando } from './services/freio.ts';
import { checkPassword } from './security/password.ts';
import { tipoDaGestao } from './services/cartao-modelo.ts';
import { tipoDoGrau } from '../../shared/cartao-modelo.ts';
import { avisarNaConversa } from './services/aviso-conversa.ts';
import { andamentoDasRespostas, passosDaResposta } from './services/andamento.ts';
import { GRAUS } from '../../shared/grau.ts';
import { AJUSTE_MAX, AJUSTES_MAX, type MudancaAjustes } from './services/rotina-ajustes.ts';
import { explicarValidacao } from './lib/validacao-legivel.ts';
import fastifyStatic from '@fastify/static';
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify';
import { AsyncLocalStorage } from 'node:async_hooks';
import fs from 'node:fs';
import path from 'node:path';
import type { Config } from './config.ts';
import type { Db } from './db/db.ts';
import { PAGE_CSP } from './lib/protecao-pagina.ts';
import { HttpError, clip, fold, id as newId, notFound, now, redactUrl, safeEqual } from './lib/util.ts';
import { comTextoDoResultado, reconhecer, tx, type Texto } from './lib/textos.ts';
import { readDocument } from './services/doc-isolated.ts';
import { sheetText } from './services/doc-text.ts';
import { AUDIO_INLINE, INLINE_MIME, listArtifacts, openArtifact, saveArtifact } from './services/artifacts.ts';
import { createBackup } from './services/backup.ts';
import { diagnostics, healthPanel } from './services/health.ts';
import { activityReport, reportPeriod } from './services/activity-report.ts';
import { Conexoes, KIND_DEPOIS_DE_LER, KIND_REGRA } from './services/conexoes/servico.ts';
import { ConcessoesGit, registrarProxyGit } from './services/conexoes/codigo.ts';
import { Pastas } from './services/pastas.ts';
import { ALCANCES, PRAZOS_DEPOIS_DE_LER, sugestaoDoAgente, type Alcance, type PrazoDepoisDeLer } from './services/conexoes/regras.ts';
import type { Permissoes } from './services/conexoes/catalogo.ts';
import { EspelhoEscrita } from './services/conexoes/espelho.ts';
import { log, scrub, setLog } from './lib/log.ts';
import { paraTela } from './lib/texto-tela.ts';
import { S, idParams, strList } from './lib/schemas.ts';
import { Cartoes, type PedidoCartao } from './services/cartoes.ts';
import { Aprovacoes, KIND_APROVACAO, LIBERAR, type Liberar } from './services/aprovacoes.ts';
import { RotinasNoMotor } from './services/rotinas-motor.ts';
import { Comandos, parseComando, INTERVALO_MAX_S, INTERVALO_MIN_S, RODADAS_MAX, type Alvo, type TipoComando, CONTEXTOS, type OpcoesComando, type PapelPessoal } from './services/comandos.ts';
import { registerIntegrationRoutes } from './routes/integracoes.ts';
import {
  SESSION_COOKIE, checkCredentials, extendSession, logout, needsSetup, resolveSession, setupOwner, switchWorkspace, touchSession, userFactors, requireRecentAuth, type AuthContext,
} from './services/auth.ts';
import { PersonKeySource, Vault } from './security/keys.ts';
import { WorkspaceOwners, isAdmin, openPersonWithPassword, signupPolicy } from './services/people.ts';
import { registerPeopleRoutes } from './routes/pessoas.ts';
import { registerAjustesRoutes } from './routes/equipe-ajustes.ts';
import { registerQuadrosRoutes } from './routes/quadros.ts';
import { registerCartaoRoutes } from './routes/cartao.ts';
import { AJUSTES_RECONFERE_MS, ajustesDaEquipe, ajustesNoMotor, pausaDaEquipe } from './services/ajustes-motor.ts';
import { idiomaDaInstalacao, idiomaDoMotor, type IdiomaMotor } from './services/idioma-motor.ts';
import { registerRecursosRoutes } from './routes/recursos.ts';
import { registerEntregaveisRoutes } from './routes/entregaveis.ts';
import { RevisaoDocumento } from './services/revisao-documento.ts';
import { registerMcpProprioRoutes } from './routes/mcp-proprio.ts';
import { registerVisuaisRoutes } from './routes/visuais.ts';
import { coresDaEquipe } from './services/cores-agentes.ts';
import { avisosDevolvidos, marcarDevolvidoVisto } from './services/controle-devolvido.ts';
import { registerRelatosRoutes } from './services/relatos.ts';
import { McpProprios } from './services/mcp-proprio.ts';
import { Recursos } from './services/recursos.ts';
import { TETO_TEXTO, Transcricoes, ehAudio, foraDoTeto } from './services/transcricoes.ts';
import { throttle, verifyTotp } from './security/factors.ts';
import { selarCard } from './services/conexoes/marca.ts';
import crypto from 'node:crypto';
import { buildPackage } from './services/ergon-package.ts';
import { temaDaEmpresa, validarTemaPlataforma, type TemaPlataforma } from '../../shared/tema-plataforma.ts';
import { BUILD, UpdateCheck, VERSION, anterioresParaVoltar, newer } from './version.ts';
import { HermesVaultKeeper, type WorldRecoveryHooks, SESSION_DAYS_LOCKED, SESSION_DAYS_OPEN, applyLockChoice, canonicalHostHook, finishPasswordLogin, idleMinutes, protectInstance, registerSecurityRoutes, rpConfig, sessionDays } from './services/security.ts';
import { Bus, audit } from './services/bus.ts';
import { archiveAgent, capacityInfo, capacityTotals, createAgent, ensureCoordinator, limitsFor, moveAgent, reactivateAgent, restoreDefaultTheme, themedCharacters, themedSectors, updateAgent } from './services/capacity.ts';
import {
  agentsLite, coordinatorFor, decodeCursor, encodeCursor, lastOutcomeOf, listTeamAgents, listTeamSectors, listTeamStructures, pageLimit, reviewerFor, runStatusOf, searchAgents,
  teamAgent, teamInfo, teamSummary, toolHolders,
} from './services/team-query.ts';
import { CITY_LIMITS, cityAgents, cityOverview, idList } from './services/city.ts';
import { cityActivity } from './services/city-activity.ts';
import { getSetting } from './services/sectors.ts';
import { executavel, sha256 } from './lib/executavel.ts';
import { consentir, estadoDpdp, gravarConfigDpdp, lerConfigDpdp, lerRepresentante, nomearRepresentante, removerRepresentante, retirarConsentimento, type ConfigDpdp } from './services/dpdp.ts';
import { TERMOS_VERSAO, aceitarTermos, codigoPorPadrao, estadoDosTermos, sincronizarCodigoDaEquipe } from './services/termos.ts';
import { applyDistribution, suggestDistribution, undoDistribution } from './services/team-distribution.ts';
import { agentFxChoice, fxOptions, setAgentFx, type FxChoice } from './services/agent-fx.ts';
import { activeCardsOf, channelNoteFor, chatHooks, createConversation, ehSala, registrarSalas, editQueued, getConversation, listConversations, listMessages, markRead, recentConversations, removeQueued, registrarRespostaDigitada, retryLast, sendMessage, sendQueued, setPinned } from './services/chat.ts';
import { attachmentContext, attachmentsOfRun } from './services/attachments.ts';
import { Initiative } from './services/initiative.ts';
import { forkFrom, marksOf, mediaOf, searchAll, setMark, updateConversation, type SearchKind } from './services/conversation-tools.ts';
import { applyDocCommands, createFolder, emptyTrash, purgeFiles, purgeRequest, folderForConversation, folderForTask, listFolder, parseDocCommands, preview, restore, searchFiles, trash, tree, undo, updateFile, updateFolder } from './services/documents.ts';
import { personalityOf, setPersonality } from './services/voices.ts';
import { routeTeamTask } from './services/actions.ts';
import { HermesError, HttpHermesClient, HttpHermesControl, type HermesClient, type HermesControlClient } from './services/hermes.ts';
import { CONEXOES, migrarAgentesErgonAi, type AiService } from './services/ai.ts';
import { equipeNaSaude, Motors } from './services/motors.ts';
import { INTEGRATIONS, Integrations, contasDe, integrationRow, nomeDaConta, setIntegration, type IntegrationKind } from './services/integrations.ts';
import { contaDoPedido, contaSchema } from './routes/integracoes.ts';
import { WhatsAppReader } from './services/whatsapp.ts';
import { vistaDaAprovacao } from './services/aprovacao-cartao.ts';
import { answerQuestion, decideProposal, grantPermission, listProposals, parsePermissionRequests, parseProposals, parseTaskProposals, parseToolRelease, pendingCount, pendingDecisions, reconsiderProposal, recordProposals, type Proposal } from './services/proposals.ts';
import { stepsOf, type RequestPayload } from './services/purpose.ts';
import { etapaCurta, modeloDaTarefa, resumoDaTarefa, semLinhaParaVoce } from './services/resumo-tarefa.ts';
import { MAX_RECUSAS, TIPOS, cardDaExecucao, ajustarModelo, lerAjustes, marcarDecisao, modelosAtivos, registrar, registrarRecusa, restaurarModelos, ultimaEntrega, validarEntrega, type PedidoAjuste, type TipoEntrega } from './services/modelos-entrega.ts';
import { Routines, upgradeBriefingSources } from './services/routines.ts';
import { parseDue } from './services/due.ts';
import { workspaceTz } from './services/routine-proposals.ts';
import { cardDocuments, inboxForChat } from './services/routine-sources.ts';
import { TRAINING_KEY, Trainings } from './services/trainings.ts';
import { NICHES, PRESETS, USES, applyOnboarding, onboardingChoice, onboardingOptions, onboardingState, skipOnboarding } from './services/team-presets.ts';
import { createOwnWorkspace, deleteWorkspace, listWorkspaces, renameWorkspace } from './services/workspaces.ts';
import { IDIOMAS, readPrefs, writePrefs, type Idioma, type Atalhos } from './services/prefs.ts';
import { isSource } from './services/routine-catalog.ts';
import { Teamwork, parseHelpRequests, parseProcessRequests, parseTrainRequests } from './services/teamwork.ts';
import { CATEGORIES as AMBIENT_CATEGORIES, readAmbient, type Category as AmbientCategory } from './services/ambient.ts';
import { MAX_CHOICE, PROCESS_SQL, SETTING as PROCESS_SETTING } from './services/concurrency.ts';
import { AccountReader } from './services/account-reader.ts';
import { Operations, taskFiles, linkFile } from './services/operations.ts';
import { KIND_LABEL, Results, WORK_LABEL, type WorkState } from './services/results.ts';
import { autoSector, createSector, ensureSectors, listSectors, sectorByKey, setSetting } from './services/sectors.ts';
import { importBoards } from './services/mirror.ts';
import { RunExecutor, almaDoAgente, draftPrompt, instructionsFor, isCoordinator, parseDraft, type RunRow } from './services/runs.ts';
import { Navegador } from './services/navegador.ts';
import { Computador, MODOS, type Escolha, type Modo } from './services/computador.ts';
import { AJUDANTES_MAX, AJUDANTES_MIN, PERFIL_ESPERA_MS, Perfis, ajudantesDo, extrasDoPerfil, gravarAjudantes } from './services/perfis.ts';
import { ReviewService } from './services/review.ts';
import { DESLIGA_NO_MODO_LIMPO, definirModoLimpo, modoLimpo, modoLimpoPelaPartida } from './services/modo-limpo.ts';
import { estadoDaBuild, seloDaBuild } from './services/build.ts';
import { informarCliente } from './world/link.ts';
import { COMPETENCIAS_PRONTAS, COM_CUSTO, GUARDED_TOOLSETS, PRAZOS_ACESSO, PROTEGIDAS, TOOLS, type PrazoAcesso, abrirFerramentas, acessoTotalDaEquipe, ferramentasDesligadas, ferramentasEfetivas, grantBenefitTools, grantConnectionsTool, grantDataTool, motorScope, motorSemConjunto, platformToolsets, setContasConectadas, setDiscordLigado, toolStatus, toolsetsFor, upgradeDemoTeam } from './services/characters.ts';
import { addStructureFloor, createStructure, createStructureAuto, ensureCity, listStructures, moveStructure, removeStructure, renameStructure } from './services/structures.ts';
import { usageSummary } from './services/usage.ts';
import { COMPACTACAO_RECONFERE_MS, COMPACTAR_SETTING, PASSOS_MAX, PASSOS_MIN, PASSOS_SETTING, compactacaoDaEquipe, medirExecucao, passosDaEquipe, resumoComposicao } from './services/custo.ts';
import { boardAudience, boardView, createTask, decideLinkProposal, defaultBoard, ensureBoards, getTask, taskLog, updateTask, userBoard } from './services/tasks.ts';
import { chaveDaColuna } from './services/colunas.ts';
import { USER_COLUMNS } from './services/seed.ts';
import { loadWorld, type CloudTasksHost } from './world-hook.ts';
import { Salas } from './services/salas/servico.ts';
import { registerSalasRoutes } from './services/salas/rotas.ts';
import { Compartilhar, registerCompartilharRoutes } from './services/salas/compartilhar.ts';
import { providerKeyOf, saveProviderKey } from './services/provider-keys.ts';
import { exportBlueprint, guardadasPendentes, limparGuardadas, setAoMudarFerramentasDaEquipe } from './services/blueprint.ts';
import { Packages } from './services/packages.ts';
import { competenciasDeTerceiros } from './services/competencias.ts';
import { Catalog, OFFICIAL_KEYS } from './services/catalog.ts';
import { TeamsApp, registerTeamsAppRoutes } from './services/teams-app/index.ts';
import { Canais, WhatsAppEquipe, registerCanaisRoutes, registerWhatsAppEquipeRoutes } from './services/canais/index.ts';
import { Bilhetes, Gestao, KIND_GESTAO, TOOLSET_GESTAO, type AcaoGestao } from './services/gestao.ts';
import { gestaoServicos } from './services/gestao-servicos.ts';
import { resumirEsquema } from './services/gestao-esquema.ts';
import type { Tokens } from './services/sso.ts';

declare module 'fastify' {
  interface FastifyRequest { auth: AuthContext | null }
}

export interface AppDeps {
  cfg: Config;
  db: Db;
  hermes?: HermesClient | null;
  /** ponte de controle do plugin (contas, modelo padrão, skills); testes passam um falso */
  control?: HermesControlClient | null;
  /** cofre de chaves da instância (aberto pelo index.ts ou pelo portão de destrancar) */
  vault?: Vault;
  bus?: Bus;
  /** testes: clientes do motor de cada pessoa e o fetch do gerente (um motor por pessoa, sem rede) */
  motorClients?: (userId: string) => { hermes: HermesClient | null; control: HermesControlClient | null };
  motorFetch?: typeof fetch;
}

export interface ErgonApp {
  app: FastifyInstance;
  /** rc.51 (simbiose): a Ponte (o núcleo e o servidor da porta própria) */
  ponte: { pontes: Pontes; app: FastifyInstance; webhooks: WebhooksDaPonte; corpos: Corpos };
  executor: RunExecutor;
  /** Salas (rc.42): conversa em grupo com pessoas e agentes */
  salas: Salas;
  /** rc.55: compartilhar conteúdo em salas, particulares e conversas */
  compartilhar: Compartilhar;
  cartoes: Cartoes;
  aprovacoes: Aprovacoes;
  /** aplicativos conectados pela pessoa (servidor MCP próprio), uma conta por conexão */
  appsProprios: McpProprios;
  rotinasMotor: RotinasNoMotor;
  comandos: Comandos;
  reviews: ReviewService;
  teamwork: Teamwork;
  operations: Operations;
  results: Results;
  routines: Routines;
  trainings: Trainings;
  ai: AiService;
  integrations: Integrations;
  conexoes: Conexoes;
  espelhoEscrita: EspelhoEscrita;
  /** a equipe nativa (rc.27): o perfil de cada agente no motor */
  perfis: Perfis;
  whatsapp: WhatsAppReader;
  initiative: Initiative;
  bus: Bus;
  db: Db;
  vault: Vault;
  hermesVault: HermesVaultKeeper;
  motors: Motors;
  /** conversar com a equipe pelo Teams (app público, pelo serviço do Teams) */
  teamsApp: TeamsApp;
  canais: Canais;
  /** liga os trabalhos em segundo plano (ferramentas, espelhos, fila da equipe, WhatsApp, cofre do motor) */
  startBackground(): void;
  stopBackground(): Promise<void>;
  /** navegador ao vivo (rc.41) */
  navegador: Navegador;
  /** controle do computador (rc.42) */
  computador: Computador;
}

// volta do login com a conta (Microsoft, Google): o navegador chega sem o cookie (SameSite=Strict); o "state" de uso único autentica
/** id de um ajuste de rotina: aj_ + hex (id()) ou o item que veio do texto de antes (aj_inicial) */
const AJUSTE_ID = { type: 'string', pattern: '^aj_[a-z0-9]{1,40}$' };
const PUBLIC_API = new Set(['/api/health', '/api/distribution', '/api/auth/state', '/api/auth/setup', '/api/auth/login', '/api/auth/register', '/api/integrations/microsoft/callback', '/api/integrations/google/callback',
  '/api/auth/login/totp', '/api/auth/passkey/options', '/api/auth/passkey', '/api/auth/recover', '/api/auth/recover/world', '/api/agent/hello', '/api/agent/auto-unlock/claim', '/api/agent/open']);
// com a tela trancada por inatividade, só isto responde (o resto devolve 423 até destrancar)
const LOCKED_OK = new Set(['/api/me', '/api/session/unlock', '/api/session/reauth/options', '/api/session/activity', '/api/auth/logout', '/api/events']);
// nuvem: quem ainda não tem 2º fator só cadastra autenticador ou passkey (428 enroll_2fa). A interface abre por trás
// (a Cidade é a tela inicial): ela vinha toda do /api/state e agora vem do /api/city/* (docs/CIDADE_REGIOES.md)
const ENROLL_OK = new Set([...LOCKED_OK, '/api/security/status', '/api/security/totp/start', '/api/security/totp/confirm', '/api/security/passkeys/options', '/api/security/passkeys', '/api/state',
  '/api/city/overview', '/api/city/agents', '/api/city/activity', '/api/city/settings']);
// instalação antiga ainda sem criptografia: depois do login, só a proteção e o básico respondem (428)
const UNPROTECTED_OK = new Set([...LOCKED_OK, '/api/security/protect', '/api/security/status', '/api/security/recovery/confirm', '/api/state']);

/** arquivo escolhido para uma rotina (do Ergon ou da nuvem) */
const fileRefSchema = { type: 'object', additionalProperties: false, required: ['kind', 'id'], properties: { kind: { enum: ['ergon', 'microsoft', 'google'] }, id: { type: 'string', minLength: 4, maxLength: 200 }, name: { type: 'string', maxLength: 200 }, conta: { type: 'string', pattern: '^(|c[0-9a-f]{8})$' } } };
/** o que a rotina acompanha: listas de texto/endereços ou arquivos escolhidos */
const paramsSchema = { type: 'object', maxProperties: 10, additionalProperties: { type: 'array', maxItems: 30, items: { anyOf: [{ type: 'string', maxLength: 400 }, fileRefSchema] } } };
/** prazo da tarefa: AAAA-MM-DD ou null (tira o prazo) */
const dueSchema = { anyOf: [{ type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' }, { type: 'null' }] };
/**
 * A conversa da execução `r`, só quando é de quem pergunta (o parâmetro): num workspace com mais pessoas, a execução
 * da conversa de outra pessoa sai sem ela (a tela não oferece abrir o que getConversation não deixa abrir).
 */
const OWN_CONVERSATION = '(SELECT c.id FROM conversations c WHERE c.id = r.conversation_id AND c.owner_user_id = ?)';

export async function buildApp(deps: AppDeps): Promise<ErgonApp> {
  const { cfg, db } = deps;
  const bus = deps.bus ?? new Bus();
  const hermes = deps.hermes !== undefined ? deps.hermes : (cfg.hermesApiKey ? new HttpHermesClient(cfg.hermesUrl, cfg.hermesApiKey) : null);
  const vault = deps.vault ?? new Vault(cfg.dataDir, cfg.kdf);
  // local: a chave de cada workspace é da pessoa dona dele (várias pessoas no mesmo computador)
  const owners = new WorkspaceOwners(db);
  const world = await loadWorld(cfg);
  if (vault.state() === 'open' && !db.fieldCipher) db.setCipher(cfg.mode === 'local' ? vault.personKeySource(owners.of) : vault.keySource());
  const personKeys = (): PersonKeySource | null => (db.fieldCipher?.source instanceof PersonKeySource ? db.fieldCipher.source : null);
  // parte fechada (a pessoa ainda não entrou depois de reiniciar): as tarefas de fundo pulam os workspaces dela
  db.workspaceOpen = (ws) => !ws || !db.fieldCipher || db.fieldCipher.canOpen(ws);
  /** A pessoa tem chave e ela ainda não foi aberta nesta execução (ou ainda nem existe: instalação de antes desta versão). */
  const personSealed = (a: { userId: string }) => !!personKeys() && vault.state() === 'open' && !vault.personOpen(a.userId);
  // trancamento: a escolha do usuário; instalação que já chega protegida mantém o que tinha (trancada)
  applyLockChoice(db, vault, cfg, bus, { upgrade: true });
  const hermesVault = new HermesVaultKeeper(cfg, vault);
  const control = deps.control !== undefined ? deps.control : (cfg.hermesControlUrl && cfg.bridgeToken ? new HttpHermesControl(cfg.hermesControlUrl, cfg.bridgeToken) : null);
  // um motor de IA por pessoa (com o gerente de motores) ou um motor só para todos
  const motors = new Motors({ cfg, db, vault, owners, legacy: { hermes, control }, clients: deps.motorClients, fetch: deps.motorFetch });
  const executor = new RunExecutor(db, bus, cfg, motors.perPerson ? (ws) => motors.hermes(ws) : hermes);
  if (motors.perPerson) {
    executor.motorReady = (ws) => motors.ready(ws);
    // motor ligando ou renovando: o pedido novo espera na fila sem contar tempo (motors.accepting não liga nada)
    executor.motorAccepting = (ws) => motors.accepting(ws);
    executor.motorWaitText = (ws) => motors.waitText(ws);
    executor.motorTrouble = (ws) => motors.trouble(ws);
    // equipe fora do ar (erro, ligando, troca travada) por mais de cfg.motorWaitMinutes: o pedido na fila desiste
    executor.motorUnavailableSince = (ws) => motors.semRespostaDesde(ws);
    executor.motorGiveUpText = () => motors.semRespostaTexto();
  }
  /** o serviço das rotinas no motor nasce depois deste ponto (o barramento já avisa) */
  const rotinasMotorRef: { atual: RotinasNoMotor | null } = { atual: null };
  // Equipe nativa (rc.27, services/perfis.ts): cada agente é um perfil do motor, criado na criação do agente e, para os
  // que já existiam, pela volta de 60 s (a migração de quem vem da rc.26). As execuções do agente vão para o perfil dele.
  const perfis = new Perfis(db, bus);
  perfis.control = (ws) => motors.control(ws);
  perfis.scope = (ws) => motors.scope(ws);
  if (motors.perPerson) perfis.pronto = (ws) => motors.accepting(ws);
  executor.perfilDe = (ws, ag) => perfis.perfilPronto(ws, ag);
  executor.almaDe = (ws, ag) => { try { return almaDoAgente(db, ws, ag); } catch { return null; } };
  executor.perfilSumiu = (ag) => perfis.sumiu(ag);
  // o pedido do agente espera a última mudança dele chegar ao perfil (com limite curto: PERFIL_ESPERA_MS)
  executor.perfilEmDia = (ws, ag) => perfis.emDiaCom(ws, ag);
  executor.perfilApressar = (ws, ag) => perfis.apressar(ws, ag);
  executor.perfilEsperaMs = PERFIL_ESPERA_MS;
  // o agente mudou (criado, editado, ferramentas, competências, modelo): o perfil dele recebe logo, sem esperar a volta
  {
    const publicar = bus.publish.bind(bus);
    bus.publish = (ws, type, data) => {
      publicar(ws, type, data);
      if (type === 'agents.changed') { perfis.agendar(ws); rotinasMotorRef.atual?.agendar(ws); }
      // a rotina mudou (criada, editada, pausada, arquivada): o job dela no agendador do motor acompanha
      else if (type === 'routines.changed' && !(data as { run?: string } | undefined)?.run) rotinasMotorRef.atual?.agendar(ws);
    };
  }
  // as Conexões de um agente ficam "atualizando" (não "desligadas") quando há conta ligada e o motor ainda não as tem
  setContasConectadas((ws) => !!db.get("SELECT 1 AS x FROM integrations WHERE workspace_id = ? AND state = 'connected' LIMIT 1", ws));
  // administrar o Discord (rc.42) usa o bot da conversa pelo Discord, guardado no motor de quem é deste workspace
  setDiscordLigado((ws) => !!db.get("SELECT 1 AS x FROM canais_bots b JOIN memberships m ON m.user_id = b.user_id WHERE m.workspace_id = ? AND b.canal = 'discord' LIMIT 1", ws));
  const reviews = new ReviewService(db, bus, executor, cfg);
  // núcleo operacional: análise determinística de arquivos e conclusão de cards só com evidência
  const opsCfg = { filesDir: cfg.filesDir, maxUploadBytes: cfg.maxUploadBytes, storageQuota: cfg.mode === 'cloud' ? cfg.maxStorageBytes : 0 };
  const operations = new Operations(db, bus, opsCfg);
  const results = new Results(db, bus, operations, opsCfg);
  const teamwork = new Teamwork(db, bus, executor, results, operations, cfg.filesDir);
  // "Revisar com o coordenador" (rc.42): frentes por trecho, cada uma um card com prioridade, o texto chegando ao vivo
  const revisaoDoc = new RevisaoDocumento(db, bus, cfg.filesDir, executor, teamwork);
  // a equipe puxa conversa quando a pessoa chega; o colega que puxou recebe o que precisa explicar quando ela responde
  const initiative = new Initiative(db, bus, executor);
  chatHooks.replyContext = (ws, userId, agentId, convId, messageId) => initiative.replyContext(ws, userId, agentId, convId, messageId);
  // imagens anexadas na conversa vão para a visão do modelo
  executor.imagesFor = async (r) => (await attachmentContext(db, cfg, r.workspace_id, attachmentsOfRun(db, r.workspace_id, r.id).filter((f) => f.mime.startsWith('image/')), 0)).images;
  const routines = new Routines(db, bus, executor, cfg);
  // rotinas no agendador do motor (rc.27, services/rotinas-motor.ts): cada rotina com horário é um job no perfil do agente
  // que a executa; a volta de 60 s passa as de quem vem da rc.26. O Ergon só dispara se o aviso do motor não chegar.
  const rotinasMotor = new RotinasNoMotor(db, bus);
  rotinasMotor.control = (ws) => motors.control(ws);
  rotinasMotor.scope = (ws) => motors.scope(ws);
  if (motors.perPerson) rotinasMotor.pronto = (ws) => motors.accepting(ws);
  rotinasMotor.perfilDe = (ws, ag) => perfis.perfilPronto(ws, ag)?.nome ?? null;
  rotinasMotor.agenteDe = (r) => routines.agenteDe(r);
  routines.doMotor = (rid) => rotinasMotor.noMotor(rid);
  routines.proximaDoMotor = (rid) => rotinasMotor.proxima(rid);
  routines.aoDisparar = (rid) => rotinasMotor.disparou(rid);
  rotinasMotorRef.atual = rotinasMotor;
  // Treinar: o /learn do motor escreve a competência em espera; o Ergon mostra, a pessoa aprova (ver trainings.ts)
  const trainings = new Trainings(db, bus, executor, cfg);
  // as competências moram no perfil do agente (rc.27); sem perfil pronto, no perfil padrão, como antes
  trainings.control = (ws, perfil) => { const c = motors.control(ws); return perfil && c?.skillsDe ? c.skillsDe(perfil) : c?.skills_ ?? null; };
  trainings.perfilDe = (ws, ag) => perfis.perfilPronto(ws, ag)?.nome ?? null;
  executor.onFinish((r, status, output) => {
    if (r.idempotency_key.startsWith(TRAINING_KEY)) void trainings.finished(r, status, output).catch(() => undefined);
  });
  // custo: do que foi feita cada chamada ao modelo desta execução (medido no motor; a tela de Consumo mostra por agente)
  executor.onFinish((r) => {
    if (r.mode !== 'real') return;
    void medirExecucao(db, motors.control(r.workspace_id), r.id)
      .then((c) => { if (c) bus.publish(r.workspace_id, 'usage.changed', {}); })
      .catch(() => undefined);
  });
  // sugestões da análise semanal viram decisões em "Aguardando você"
  routines.onRecommendations = (ws, conversationId, runId, items) => { recordProposals(db, bus, ws, { conversationId, runId }, items); };
  /** configuração de IA (contas, modelo, ferramentas) do motor de quem é dono do workspace */
  const aiOf = (ws: string): AiService => motors.ai(ws);
  const ai = aiOf(''); // um motor só: o mesmo para todos (testes e instalações sem gerente)
  const integrations = new Integrations(db, bus, cfg);
  // rotinas leem a agenda, os e-mails e as tarefas das contas conectadas (só leitura)
  routines.accounts = new AccountReader(db, integrations.sso, { googleTesting: cfg.googleTesting });
  executor.defaultModel = (ws) => aiOf(ws).cachedDefault();
  // cartões pedidos pelo agente por uma ferramenta do motor: perguntar de volta, pedido seguro de chave, senha de administrador
  const cartoes = new Cartoes(db, bus);
  cartoes.control = (ws) => motors.control(ws);
  // aprovações nativas (rc.27): o motor para o turno pedindo aprovação (approval.request); o cartão é do Ergon e a resposta
  // vai pela API do motor. O tempo parado esperando a pessoa (cartão ou aprovação) não conta no limite da execução.
  const aprovacoes = new Aprovacoes(db, bus);
  aprovacoes.hermesOf = (ws) => motors.hermes(ws);
  aprovacoes.continuar = (r, userId, texto) => cartoes.continuar(r, userId, texto);
  executor.esperaHumana = (runId) => cartoes.esperaMs(runId) + aprovacoes.esperaMs(runId);
  executor.aoPedirAprovacao = (r, e) => aprovacoes.pedido(r, e);
  executor.aoResolverAprovacao = (r, e) => aprovacoes.respondido(r, e);
  executor.onFinish((r) => aprovacoes.execucaoTerminou(r));
  // rc.50 (item 1): a decisão de um cartão que o turno não chegou a buscar vira uma continuação, uma só
  executor.onFinish((r) => conexoes.execucaoTerminou(r));
  /** a pessoa por trás de uma execução: quem é dono da conversa; num card, quem é dono do workspace */
  const pessoaDe = (r: RunRow): string | null => (r.conversation_id ? db.get<{ u: string }>('SELECT owner_user_id AS u FROM conversations WHERE id = ?', r.conversation_id)?.u : null)
    ?? db.get<{ u: string }>("SELECT user_id AS u FROM memberships WHERE workspace_id = ? AND role = 'owner' ORDER BY created_at LIMIT 1", r.workspace_id)?.u ?? null;
  // a resposta chegou depois de a ferramenta parar de esperar: segue como continuação imediata, na conversa ou no card
  cartoes.continuar = (r, userId, texto) => {
    try {
      if (r.conversation_id) {
        const note = routines.channelFor(r.conversation_id);
        sendMessage(db, bus, executor, r.workspace_id, userId, r.conversation_id, texto, `cartao-${newId('x').replace(/[^A-Za-z0-9]/g, '').slice(-30)}`, cfg.maxConversationMessages, cfg.maxInputChars, { note, plain: true, queue: true });
      } else if (r.task_id) teamwork.respond(r.workspace_id, userId, r.task_id, 'answer', texto);
    } catch { /* a conversa encheu ou o card já saiu: a resposta fica registrada no cartão */ }
  };
  executor.onFinish((r) => cartoes.execucaoTerminou(r, pessoaDe));
  // trabalho contínuo: meta com juiz, repetir até cumprir, checagem periódica, comentar sem interromper, revisão independente
  const comandos = new Comandos(db, bus, executor, {
    enviar: (ws, userId, conversationId, texto, chave, nota) => {
      const canal = routines.channelFor(conversationId);
      const r = sendMessage(db, bus, executor, ws, userId, conversationId, texto, chave, cfg.maxConversationMessages, cfg.maxInputChars, { note: [canal, nota].filter(Boolean).join('\n\n') || null, plain: true });
      return { runId: r.runId };
    },
    devolver: (ws, userId, taskId, texto) => ({ runId: teamwork.respond(ws, userId, taskId, 'return', texto).runId }),
    control: (ws) => motors.control(ws), hermes: (ws) => motors.hermes(ws),
    // rc.50 (item 7): a rodada vai ao agente da conversa sem virar balão da pessoa; a resposta dele volta normal
    naConversa: (ws, userId, conversationId, input, chave, nota) => {
      const conv = getConversation(db, ws, userId, conversationId);
      if (db.get("SELECT 1 AS x FROM runs WHERE conversation_id = ? AND status IN ('queued', 'running', 'waiting_user') LIMIT 1", conversationId)) throw new HttpError(409, 'busy', 'Ainda há uma resposta em andamento nesta conversa.');
      const run = executor.enqueue({ workspaceId: ws, agentId: conv.agent_id, conversationId, kind: 'chat', input, maxInput: cfg.maxDocumentChars,
        instructions: instructionsFor(db, ws, conv.agent_id, [channelNoteFor(conversationId), routines.channelFor(conversationId), nota].filter(Boolean).join('\n\n'), { userId, foco: { conversationId } }),
        idempotencyKey: chave });
      bus.publish(ws, 'messages.changed', { conversationId });
      return { runId: run.id };
    },
    // o texto de verdade de um arquivo, para o revisor (o leitor isolado de documentos, com teto)
    textoDoArquivo: async (ws, artifactId) => {
      const f = openArtifact(db, cfg.filesDir, ws, artifactId);
      const d = await readDocument(f.filename, f.mime, f.data);
      if (d.status !== 'ok') return null;
      return { nome: f.filename, texto: [d.text, ...(d.sheets ?? []).slice(0, 6).map((x) => `[${x.name}]\n${sheetText(x, 200)}`)].filter(Boolean).join('\n\n') };
    },
  });
  // imagens geradas pelos agentes chegam ao Ergon pela ponte de controle (ver RunExecutor.withMedia)
  executor.media = motors.perPerson || control?.media ? async (p, ws, perfil) => {
    const c = motors.control(ws);
    if (!c?.media) throw new Error('sem ponte');
    return c.media(p, perfil);
  } : null;
  // quem tem Mensagens dos canais, perguntado sobre e-mail ou mensagens numa conversa ou num card, recebe o que chegou
  // (lido agora). No card também: o pedido escrito na conversa vira card e a fila o executa — sem isso, ali a Aspásia
  // não via nada e pedia ajuda a um colega
  // E quem tem Arquivos, num card com documentos anexados, recebe o texto deles (antes: só nome, tipo e tamanho).
  executor.contextFor = async (r) => {
    if (r.kind !== 'chat' && r.kind !== 'subtask') return null;
    if (r.idempotency_key.startsWith(TRAINING_KEY)) return null; // o treinamento recebe só as fontes que a pessoa deu
    let tools: unknown = [];
    try { tools = JSON.parse(db.get<{ tools: string | null }>('SELECT tools FROM agents WHERE id = ?', r.agent_id)?.tools ?? '[]'); } catch { /* sem ferramentas legíveis */ }
    if (!Array.isArray(tools)) return null;
    const tz = workspaceTz(db, r.workspace_id);
    const parts: string[] = [];
    // anexos da mensagem: a pessoa entregou o arquivo, o colega lê (não depende da ferramenta Arquivos); e o documento
    // de Documentos que ela citou pelo nome ("usa a proposta da ACME")
    if (r.kind === 'chat') {
      const files = attachmentsOfRun(db, r.workspace_id, r.id);
      const said = fold(r.input);
      // só no que a pessoa escreveu (rotina e boas-vindas não puxam documentos pelo nome)
      if (said.length >= 6 && db.get("SELECT 1 AS x FROM messages WHERE run_id = ? AND role = 'user' LIMIT 1", r.id)) {
        const named = db.all<{ id: string; filename: string; mime: string; size: number }>('SELECT id, filename, mime, size FROM artifacts WHERE workspace_id = ? AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 1500', r.workspace_id)
          .filter((a) => { const base = fold(a.filename.replace(/\.[^.]+$/, '')); return base.length >= 5 && said.includes(base) && !files.some((x) => x.id === a.id); }).slice(0, 3);
        files.push(...named);
      }
      if (files.length) {
        const got = await attachmentContext(db, cfg, r.workspace_id, files, Math.max(4000, cfg.maxDocumentChars - 8000));
        parts.push(got.text);
        conexoes.marcar(r, { privado: true, motivo: 'anexos' });
        audit(db, null, { workspaceId: r.workspace_id, actorType: 'system', actorId: 'ergon', action: 'agent.context.anexos', targetType: 'run', targetId: r.id,
          evidence: { reads: got.reads }, result: 'anexos da mensagem lidos para o agente' });
      }
    }
    if (r.kind === 'subtask' && r.task_id) {
      const fromPerson = (artId: string) => !!db.get('SELECT 1 AS x FROM message_attachments WHERE artifact_id = ? LIMIT 1', artId);
      const files = taskFiles(db, r.workspace_id, r.task_id).filter((f) => f.role === 'entrada' && (tools.includes('arquivos') || fromPerson(f.id)));
      const docs = await cardDocuments(db, cfg.filesDir, r.workspace_id, files, Math.max(2000, cfg.maxContextChars - 4000), tz);
      if (docs) {
        parts.push(docs.text);
        conexoes.marcar(r, { privado: true, motivo: 'documentos do card' });
        audit(db, null, { workspaceId: r.workspace_id, actorType: 'system', actorId: 'ergon', action: 'agent.context.documentos', targetType: 'run', targetId: r.id,
          evidence: { reads: docs.reads.map((x) => `${x.name}/${x.status}/${x.chars}`) }, result: 'documentos do card lidos para o agente' });
      }
    }
    // quem usa as Conexões consulta quando precisa, do período que precisa: esta pré-leitura (48 h, só por palavras no
    // pedido) fica para quem tem apenas Mensagens dos canais. Rotina já leu as fontes dela
    if (tools.includes('conexoes') && !tools.includes('contas') && !r.idempotency_key.startsWith('routine-')) {
      const got = await inboxForChat(db, cfg.filesDir, routines.accounts, r.workspace_id, r.input, tz);
      if (got) {
        parts.push(got.text);
        conexoes.marcar(r, { privado: true, motivo: 'mensagens recebidas' });
        audit(db, null, { workspaceId: r.workspace_id, actorType: 'system', actorId: 'ergon', action: 'agent.context.mensagens', targetType: 'run', targetId: r.id,
          evidence: { reads: got.reads.map((x) => `${x.account}/${x.what}/${x.status}/${x.count}`) }, result: 'mensagens recebidas lidas para a conversa' });
      }
    }
    return parts.length ? parts.join('\n\n') : null;
  };
  db.run("UPDATE runs SET model = NULL WHERE model IS NOT NULL AND model NOT LIKE '%/%'"); // nome do motor, não do modelo
  const whatsapp = new WhatsAppReader(db, bus, integrations);
  /**
   * Execução de código vale pelo AGENTE, não pelo motor inteiro: o pedido da pessoa a um agente sem Terminal nem Executar
   * código lê e organiza direto. Quem roda programas no motor alcança a ponte com o token dele e poderia se passar por outra
   * sessão; por isso também confirma quando, no mesmo motor, outro trabalho em andamento é de um agente que executa
   * programas, ou quando já rodou programa neste motor desde que ele ligou (processo em segundo plano sobrevive à execução).
   */
  const CODIGO = new Set(['terminal', 'code_execution']);
  const FERRAMENTAS_DE_CODIGO = ['terminal', 'execute_code', 'process', 'process_manage'];
  const runAtual = new AsyncLocalStorage<Pick<RunRow, 'id' | 'agent_id' | 'workspace_id'>>();
  /** os workspaces de um motor: os da pessoa (um motor por pessoa) ou todos (um motor só, escopo "_") */
  const workspacesDoEscopo = (u: string): string[] => (u === '_' ? db.all<{ id: string }>('SELECT id FROM workspaces').map((w) => w.id) : owners.owned(u));
  const workspacesDoMotor = (ws: string): string[] => workspacesDoEscopo(motors.scope(ws));
  // rc.27 — pausar a equipe: em pausa, a fila não começa trabalho novo (o motor é um só para estes workspaces)
  executor.pausada = (ws) => pausaDaEquipe(db, workspacesDoMotor(ws)).pausada;
  // rc.27 — modelos reserva: a cadeia que o motor confirmou e o modelo principal, para registrar quando o reserva atendeu
  executor.reservaDe = (ws) => {
    const m = ajustesNoMotor(db, workspacesDoMotor(ws));
    return { cadeia: m && m !== 'sem' ? m.reserva : [], padrao: { provider: motors.ai(ws).cachedDefaultProvider(), model: motors.ai(ws).cachedDefault() } };
  };
  /** o idioma das mensagens do motor de um escopo (a pessoa dona dele; num motor só, quem é dono do primeiro workspace) */
  const idiomaDoEscopo = (escopo: string): IdiomaMotor | undefined => (escopo === '_' ? idiomaDaInstalacao(db) : idiomaDoMotor(db, escopo));
  const agenteExecutaCodigo = (ws: string, agentId: string): boolean => {
    let list: string[] = [];
    try { const x = JSON.parse(db.get<{ tools: string | null }>('SELECT tools FROM agents WHERE id = ?', agentId)?.tools ?? '[]'); if (Array.isArray(x)) list = x.map(String); } catch { /* sem ferramentas legíveis */ }
    const on = platformToolsets(motorScope(ws)).enabled;
    return toolsetsFor(ferramentasEfetivas(list, { acessoTotal: acessoTotalDaEquipe(db, ws) }), { workspaceId: ws }).some((t) => CODIGO.has(t) && on.includes(t));
  };
  const codigoLigado = (ws: string, run?: Pick<RunRow, 'id' | 'agent_id' | 'workspace_id'>): boolean => {
    const p = platformToolsets(motorScope(ws));
    // ainda sem a leitura das ferramentas do motor (o servidor acabou de ligar): conta como ligado até ler (a ponte lê antes de agir)
    if (!p.at && executor.mode === 'real') return true;
    if (!p.enabled.some((t) => CODIGO.has(t))) return false;
    const r = run ?? runAtual.getStore();
    if (!r) return true; // sem saber de qual agente: o motor inteiro, como antes
    if (agenteExecutaCodigo(ws, r.agent_id)) return true;
    const wss = workspacesDoMotor(ws);
    if (!wss.length) return true;
    const marks = wss.map(() => '?').join(', ');
    const outros = db.all<{ agent_id: string; workspace_id: string }>(
      `SELECT DISTINCT agent_id, workspace_id FROM runs WHERE status IN ('running', 'waiting_user') AND mode = 'real' AND id <> ? AND workspace_id IN (${marks})`, r.id, ...wss);
    if (outros.some((o) => agenteExecutaCodigo(o.workspace_id, o.agent_id))) return true;
    const desde = new Date(motors.codigoDesde(ws)).toISOString();
    return !!db.get(`SELECT 1 AS x FROM run_tools WHERE workspace_id IN (${marks}) AND tool IN (${FERRAMENTAS_DE_CODIGO.map(() => '?').join(', ')}) AND started_at >= ? LIMIT 1`,
      ...wss, ...FERRAMENTAS_DE_CODIGO, desde);
  };
  // rc.42: as pastas do computador concedidas (montadas pelo gerente de motores) e o "acesso total" que outras peças seguem
  const pastas = new Pastas({ db, bus, nuvem: cfg.mode === 'cloud', aplicar: (u) => motors.aplicarPastas(u), montadas: (u) => motors.pastasMontadas(u) });
  motors.pastasDe = (u) => (cfg.mode === 'cloud' ? null : pastas.paraOMotor(u));
  const aoAtivarAcessoTotal: Array<(a: AuthContext) => void> = [];
  // rc.42: o acesso de git de curta duração (conexoes/codigo.ts): o agente clona e envia ramos sem ver o token
  const concessoesGit = new ConcessoesGit(db, bus);
  const conexoes = new Conexoes({ db, bus, integrations, whatsapp, codigoLigado, git: concessoesGit, documentos: { filesDir: cfg.filesDir, maxBytes: cfg.maxUploadBytes },
    // aprovações nativas (rc.27): o turno de quem pediu espera no portão do motor; a decisão volta à ferramenta
    nativa: { aoVivo: (ws, pid) => aprovacoes.aoVivo(ws, pid), responder: (ws, pid, ok) => aprovacoes.responder(ws, pid, ok) },
    // confirmou no cartão: o agente recebe o resultado e continua o pedido na mesma conversa
    continuar: (x) => { executor.enqueue({
      workspaceId: x.workspaceId, agentId: x.agentId, conversationId: x.conversationId, kind: 'chat', input: x.texto, maxInput: cfg.maxDocumentChars,
      instructions: instructionsFor(db, x.workspaceId, x.agentId, channelNoteFor(x.conversationId), { userId: x.userId, foco: { conversationId: x.conversationId } }),
      idempotencyKey: x.chave }); },
    // card da equipe: a decisão fica no histórico e vai na próxima execução dele (teamwork.ts); parado, o card volta a andar
    devolverAoCard: (x) => {
      audit(db, bus, { workspaceId: x.workspaceId, actorType: 'user', actorId: x.userId, action: 'task.conexao', targetType: 'task', targetId: x.taskId, evidence: { paraAgente: x.texto }, result: x.resumo });
      bus.publish(x.workspaceId, 'tasks.changed', { id: x.taskId });
      // "Aprovar" de vários cartões do mesmo card de uma vez: o card volta a andar uma vez só, com todas as decisões
      if (segurando.has(x.taskId)) return;
      retomarCard(x.workspaceId, x.taskId);
    } });
  // Gestão pelo coordenador (rc.29): as rotas da tela, rodadas por dentro com a sessão da pessoa (gestao.ts)
  const bilhetes = new Bilhetes();
  const rotasDaTela = new Map<string, { schema?: Record<string, unknown>; gestao?: Omit<AcaoGestao, 'metodo' | 'rota'> }>();
  const gestao = new Gestao({ db, bus,
    rodar: async (ctx, metodo, url, corpo, o) => {
      const t = bilhetes.emitir(ctx, { soValidar: o?.soValidar });
      try {
        const r = await app.inject({ method: metodo, url, headers: { 'x-ergon-gestao': t, ...(corpo !== undefined ? { 'content-type': 'application/json' } : {}) },
          payload: corpo === undefined ? undefined : JSON.stringify(corpo) });
        let json: unknown = null;
        try { json = r.body ? JSON.parse(r.body) : null; } catch { json = r.body.slice(0, 4000); }
        return { status: r.statusCode, json };
      } finally { bilhetes.fechar(t); }
    },
    temRota: (metodo, rota) => rotasDaTela.has(`${metodo} ${rota}`),
    extras: () => [...rotasDaTela.entries()].flatMap(([k, v]) => {
      if (!v.gestao) return [];
      const [metodo, rota] = k.split(' ') as [AcaoGestao['metodo'], string];
      return [{ ...v.gestao, metodo, rota }];
    }),
    esquema: (metodo, rota) => resumirEsquema(rotasDaTela.get(`${metodo} ${rota}`)?.schema, metodo),
    nativa: { aoVivo: (ws, pid) => aprovacoes.aoVivo(ws, pid), responder: (ws, pid, ok) => aprovacoes.responder(ws, pid, ok) },
    continuar: (x) => { executor.enqueue({
      workspaceId: x.workspaceId, agentId: x.agentId, conversationId: x.conversationId, kind: 'chat', input: x.texto, maxInput: cfg.maxDocumentChars,
      instructions: instructionsFor(db, x.workspaceId, x.agentId, channelNoteFor(x.conversationId), { userId: x.userId, foco: { conversationId: x.conversationId } }),
      idempotencyKey: x.chave }); },
    devolverAoCard: (x) => {
      audit(db, bus, { workspaceId: x.workspaceId, actorType: 'user', actorId: x.userId, action: 'task.conexao', targetType: 'task', targetId: x.taskId, evidence: { paraAgente: x.texto }, result: x.resumo });
      bus.publish(x.workspaceId, 'tasks.changed', { id: x.taskId });
      if (!segurando.has(x.taskId)) retomarCard(x.workspaceId, x.taskId);
    },
    marcar: (run, motivo) => conexoes.marcar(run, { privado: true, motivo }),
    podeAfrouxar: (run) => conexoes.podeSugerirRegra(run),
    exigeFluxo: (run, acao) => fluxos.exige(run.workspace_id, tipoDaGestao(acao), fluxos.pedidoPor(run.workspace_id, run.conversation_id ?? null)),
    herdar: (run, taskId) => {
      const ok = db.run('UPDATE tasks SET origin_run_id = ? WHERE id = ? AND workspace_id = ? AND origin_run_id IS NULL', run.id, taskId, run.workspace_id).changes > 0;
      if (ok) selarCard(db, run, taskId);
      // o card já vinha de outra execução: o que esta leu passa para ele (a próxima execução do card herda a marca)
      const l = ok ? null : conexoes.leu(run);
      if (l?.deFora) conexoes.marcar({ ...run, task_id: taskId }, { privado: l.privado, motivo: 'gestao/card' });
    },
    // links do Treinar abertos sem clique: como o [[treinar]] (o pedido partiu da pessoa e nada de fora, nem privado, foi lido)
    linksLivres: (run) => { if (conexoes.liberarTudo(run.workspace_id, conexoes.quemPediu(run))) return true; const l = conexoes.leu(run); return conexoes.origem(run) === 'pessoa' && !l.deFora && !l.privado; },
    // ligada aos serviços das outras frentes (contas por apelido, conexão própria, competência enviada): gestao-servicos.ts
    ...gestaoServicos({ db, filesDir: cfg.filesDir, apps: () => appsProprios, recursos: () => recursos,
      memoria: async (ws, agentId) => { const { perfil, c } = memoriaDo(ws, agentId); return perfil && c ? await c.memoria!(perfil) : null; } }),
  });
  /** O card volta a andar depois do clique num cartão (o de agora, ou o último de "Aprovar" vários de uma vez). */
  function retomarCard(ws: string, taskId: string): void {
    const t = db.get<{ completed: number; archived: number; audience: string }>('SELECT t.completed, t.archived, b.audience FROM tasks t JOIN boards b ON b.id = t.board_id WHERE t.id = ?', taskId);
    if (!t || t.audience !== 'team' || Number(t.completed) || Number(t.archived)) return;
    // a execução do card ainda roda: quando ela terminar, o card volta a andar com a decisão (teamwork.ts, settle)
    if (db.get("SELECT 1 AS x FROM runs WHERE task_id = ? AND status IN ('queued', 'running', 'waiting_user')", taskId)) return;
    results.setWorkState(ws, taskId, 'solicitada', 'você decidiu no cartão de confirmação');
    try { teamwork.work(ws, taskId, null); } catch { /* esperando um colega, limite do dia: a fila retoma */ }
  }
  const segurando = new Set<string>();
  executor.aoLerInternet = (r) => conexoes.marcar(r, { privado: false, motivo: 'internet' });
  const espelhoEscrita = new EspelhoEscrita(db, bus, conexoes.escritor);
  // conversar com a equipe pelo Teams: sem endereço do serviço, nada liga (e nada depende do módulo opcional da nuvem)
  const teamsApp = new TeamsApp({ db, bus, cfg, vault, executor, owners, edition: cfg.distribution === 'community' ? 'community' : 'private', appVersion: VERSION,
    // a conta Microsoft 365 ligada ao workspace: confere de quem é a conta do Teams na ligação por código (só locatário e conta)
    contaMicrosoft: (ws) => { const t = integrations.secrets.read<Tokens>(ws, 'microsoft'); return t ? { tid: t.tid, oid: t.oid, account: t.account } : null; },
    // o clique no cartão do Teams decide pela mesma função da tela (POST /api/proposals/:id)
    decidir: (ws, userId, pid, decisao, canal) => decidirProposta(ws, userId, pid, decisao, { canal }) });
  // conversar com a equipe pelo Telegram e pelo Discord: o bot da pessoa, no motor dela (gateway do Hermes, conexão de saída)
  const capsCache = new Map<string, { at: number; caps: string[] | null }>();
  const canais = new Canais({ db, bus, cfg, executor, owners, control: (ws) => motors.control(ws), permite: (m, ws) => motors.allows(m, ws),
    capacidades: async (ws) => {
      const c = capsCache.get(ws);
      if (c && Date.now() - c.at < 60_000) return c.caps;
      const info = await motors.control(ws)?.info?.().catch(() => null);
      const caps = info?.ok ? info.capacidades ?? [] : null;
      capsCache.set(ws, { at: Date.now(), caps });
      return caps;
    },
    decidir: (ws, userId, pid, decisao, canal) => decidirProposta(ws, userId, pid, decisao, { canal }),
    // rc.47: o WhatsApp oficial usa o serviço de canais (o mesmo relé do Teams) como endereço público do webhook da Meta
    rele: {
      disponivel: () => (!teamsApp.disponivel() ? false : teamsApp.conectadoAoServico() ? teamsApp.whatsappNoServico() : null),
      rota: (vt, renovar) => teamsApp.rotaWhatsApp(vt, renovar),
      apagar: () => teamsApp.apagarRotaWhatsApp(),
    } });
  teamsApp.aoWhatsApp = (w) => canais.receberWebhookWhatsApp(w);
  // o número da equipe no WhatsApp: um número pareado por QR vira canal, pelo mesmo caminho (entregue pela sessão do app)
  const whatsappEquipe = new WhatsAppEquipe({ db, bus, canais, whatsapp });
  // pedido por canal externo (canais/externo.ts): escrita numa conta sempre confirma; papel de leitura não escreve
  // o Teams e os bots oficiais (Telegram, Discord) pelo relé usam a mesma camada: cada conta ligada age como o membro dela
  teamsApp.usarCamadaComum(canais.externos);
  // rc.50 (item 14): aprovação colaborativa (fluxos por regra ou só para um pedido); o papel de cada pessoa é o dos canais externos (World)
  const fluxos = new FluxosAprovacao({ db, bus, papel: (ws, u) => canais.externos.papelParaAprovar(ws, u) });
  // quem está na etapa do fluxo decide pelo canal (menos apagar de vez, que é grau máximo e só no app)
  canais.externos.fluxoPermite = (ws, u, pid) => {
    const e = fluxos.doCartao(ws, pid);
    if (!e) return null;
    return db.get<{ kind: string }>('SELECT kind FROM agent_proposals WHERE id = ?', pid)?.kind !== 'purge' && fluxos.podeDecidir(ws, u, e);
  };
  // rc.51 (simbiose, frente A): a Ponte. Usar pela ponte é usar o app: cada ação é a rota do app, com a sessão de quem pareou
  const pendentesDaPonte = (ws: string) => pendingDecisions(db, ws).proposals.map((p) => {
    const m = (p as { modelo?: { tipo: string; titulo: string; topicos: string[]; grau?: string | null } }).modelo;
    return { id: p.id, tipo: m?.tipo ?? p.kind, titulo: m?.titulo ?? String(p.summary ?? '').split('\n')[0], topicos: m?.topicos ?? [], grau: m?.grau ?? null, criado_em: p.created_at };
  });
  const pontes = new Pontes({ db, bus, pendentes: pendentesDaPonte });
  const IDP = '[a-z]{3}_[A-Za-z0-9]{8,64}';
  const ROTAS_DA_PONTE: Array<[string, RegExp]> = [
    ['POST', /^\/api\/conversations$/], ['POST', new RegExp(`^/api/conversations/${IDP}/messages$`)], ['GET', new RegExp(`^/api/conversations/${IDP}/messages$`)],
    ['POST', /^\/api\/tasks$/], ['POST', new RegExp(`^/api/tasks/${IDP}/comments$`)],
    ['POST', new RegExp(`^/api/proposals/${IDP}$`)], ['POST', new RegExp(`^/api/proposals/${IDP}/answer$`)],
    ['POST', new RegExp(`^/api/routines/${IDP}/run$`)], ['POST', /^\/api\/desfazer$/], ['POST', /^\/api\/refazer$/],
  ];
  const pinsDaPonte = new PinsDaPonte(db, bus);
  const webhooksDaPonte = new WebhooksDaPonte({ db, bus, limpo: () => modoLimpo(db), nuvem: cfg.mode === 'cloud',
    eventos: (ws, userId, desde, limite) => pontes.eventos(ws, userId, desde, limite), ultimo: (ws, userId) => pontes.eventos(ws, userId, null).proximo });
  // o nível da ponte vale para as ações pedidas na conversa dela (nivel-aprovacoes.ts, a tabela da ponte)
  conexoes.ponteDaConversa = (conv) => { const p = pontes.daConversa(conv); return p ? { nivel: p.nivel, grau_maximo: p.grau_maximo === 'sem_pin' && p.sem_pin_confirmado_em ? 'sem_pin' : 'pin' } : null; };
  // corpos (rc.51, frente D): o evento relevante do corpo acorda o agente encarnado pela conversa da ponte
  let ponteDosCorpos: FastifyInstance | null = null;
  const corpos = new Corpos({ db, bus, pontes, acordar: (p, ag, texto) => (ponteDosCorpos ? acordarNoCorpo(ponteDosCorpos, p, ag, texto) : Promise.resolve()) });
  const ponteApp = servidorDaPonte({
    corpos,
    conferir: (usuario, senha) => checkCredentials(db, usuario, senha, cfg.kdf),
    segundoFator: {
      fatores: (userId) => userFactors(db, userId), nuvem: cfg.mode === 'cloud',
      codigo: (userId, codigo) => { const u = db.get<{ totp_secret: string | null; totp_enabled: number }>('SELECT totp_secret, totp_enabled FROM users WHERE id = ?', userId); return !!u?.totp_enabled && !!u.totp_secret && verifyTotp(userId, u.totp_secret, codigo); },
    },
    db, pontes, pendentes: pendentesDaPonte,
    hosts: [`127.0.0.1:${cfg.pontePort}`, `localhost:${cfg.pontePort}`, ...cfg.ponteHosts],
    pessoa: (ws, userId) => gestao.pessoa({ workspace_id: ws, conversation_id: null }, userId),
    executar: async (ctx, metodo, url, corpo) => {
      // a lista fechada do que a ponte roda no app (revisão de segurança, onda 4): método + rota exatos, ids só de letras
      // e números; qualquer outra coisa (inclusive ".." ou "?" disfarçados) não roda com a sessão da pessoa
      if (!ROTAS_DA_PONTE.some(([m, re]) => m === metodo && re.test(url))) throw new HttpError(400, 'rota', 'A Ponte não faz isso.');
      const t = bilhetes.emitir(ctx);
      try {
        const r = await app.inject({ method: metodo, url, headers: { 'x-ergon-gestao': t, 'x-ergon-ponte': '1', ...(corpo !== undefined ? { 'content-type': 'application/json' } : {}) }, payload: corpo === undefined ? undefined : JSON.stringify(corpo) });
        let json: unknown = null;
        try { json = r.body ? JSON.parse(r.body) : null; } catch { json = null; }
        return { status: r.statusCode, json };
      } finally { bilhetes.fechar(t); }
    },
    limpo: () => modoLimpo(db),
    pins: pinsDaPonte,
    esperaMs: cfg.ponteEsperaMs,
    versao: VERSION,
    freio: (ws, userId, texto, detalhe) => freio(db, bus, ws, userId, texto, 'ponte', detalhe),
    marcarTerceiro: (runId) => { const r = db.get<{ id: string; workspace_id: string; agent_id: string; conversation_id: string | null; task_id: string | null }>('SELECT id, workspace_id, agent_id, conversation_id, task_id FROM runs WHERE id = ?', runId); if (r) conexoes.marcar(r, { privado: false, motivo: 'ponte/terceiro' }); },
  });
  // o cabeçalho informativo Ergon-Client nas chamadas ao World (só estatística e suporte; o World não muda por ele)
  informarCliente(() => {
    const livre = db.all<{ id: string }>('SELECT id FROM workspaces').some((w) => acessoTotalDaEquipe(db, w.id));
    return `community/${VERSION}; build=${estadoDaBuild()}; pontes=${pontes.ativas()}; liberdade_total=${livre ? 1 : 0}; modo_limpo=${modoLimpo(db) ? 1 : 0}`;
  });
  ponteDosCorpos = ponteApp;
  let ponteOuvindo = false;
  const ligarPonte = async () => {
    if (ponteOuvindo || modoLimpo(db)) return;
    ponteOuvindo = true;
    try { await ponteApp.listen({ host: cfg.ponteHost, port: cfg.pontePort }); app.log.info({ porta: cfg.pontePort }, 'ponte: ouvindo'); }
    catch (err) { ponteOuvindo = false; app.log.warn({ erro: err instanceof Error ? err.message.slice(0, 120) : 'erro', porta: cfg.pontePort }, 'ponte: a porta não abriu'); }
  };
  conexoes.exigeFluxo = (ws, risco, conv, grau) => fluxos.exige(ws, grau ? tipoDoGrau(grau) : risco === 'enviar' ? 'envio' : risco === 'apagar' ? 'apagar' : 'conta', fluxos.pedidoPor(ws, conv), null, grau);
  conexoes.canalExterno = (conv, risco, nivel) => { const x = canais.externos.daConversa(conv) ?? teamsApp.daConversa(conv); return x ? canais.externos.decisaoDaAcao(x.papel, risco, nivel) : null; };
  // Salas (rc.42, services/salas): conversa em grupo; quem vê é quem está nela, e o agente usa as conexões de quem pediu
  const salas = new Salas({ db, bus, executor, maxChars: cfg.maxInputChars, filesDir: cfg.filesDir, maxUploadBytes: cfg.maxUploadBytes });
  salas.nuvem = cfg.mode === 'cloud';
  salas.papelDaConta = (ws, conta) => { try { return db.get<{ p: string }>('SELECT papel AS p FROM canais_externo_papeis WHERE workspace_id = ? AND account_id = ?', ws, conta)?.p ?? null; } catch { return null; } };
  registrarSalas(db, (ws, userId, conv) => salas.ehMembro(ws, userId, conv));
  // rc.55 (capilaridade): compartilhar qualquer conteúdo do órgão como cartão (salas, tópicos, particulares, agentes)
  const compartilhar = new Compartilhar({ db, bus, salas, executor, maxMessages: cfg.maxConversationMessages, maxChars: cfg.maxInputChars });
  conexoes.salaGuarda = (run, risco, conexao, acao) => salas.guardaConexao(run, risco, conexao, acao);
  executor.onFinish((r, status, output) => { try { salas.aoTerminar(r, status, output); } catch (e) { log.warn({ err: { message: (e as Error).message } }, 'sala: fim da execução não tratado'); } });
  chatHooks.channelNote = (conv, msg) => {
    try { return teamsApp.notaDoCanal(conv, msg) ?? canais.notaDoCanal(conv, msg); } catch { return null; }
  };
  // workspaces antigos: setores, quadros (equipe × seus) e a equipe de personagens (uma vez; preserva conversas e tarefas)
  const limits = limitsFor(cfg);
  const storageQuota = cfg.mode === 'cloud' ? cfg.maxStorageBytes : 0;
  const bootIssues: Array<{ workspace: string; error: string }> = [];
  const upkept = new Set<string>();
  // uma vez por workspace e por execução; parte fechada fica para quando a pessoa entrar (personOpened)
  const upkeep = (ws: string) => {
    if (upkept.has(ws) || !db.workspaceOpen(ws)) return;
    upkept.add(ws);
    ensureSectors(db, bus, ws); ensureBoards(db, bus, ws, USER_COLUMNS); upgradeDemoTeam(db, bus, ws, cfg.slotsPerFloor); ensureCity(db, bus, ws);
    // o cargo fixo: sempre um Coordenador ativo (uma falha aqui não impede o Ergon de abrir)
    try { ensureCoordinator(db, bus, ws, limits); } catch (err) { bootIssues.push({ workspace: ws, error: (err as Error).message }); }
    grantDataTool(db, bus, ws); // instalações antigas: quem cuida de números recebe a Análise de dados (uma vez)
    grantConnectionsTool(db, bus, ws); // instalações antigas: a equipe passa a usar as Conexões (uma vez)
    grantBenefitTools(db, bus, ws); // rc.27: cada agente recebe os benefícios que faltam (uma vez; regra do dono, 12/11)
    abrirFerramentas(db, bus, ws); // rc.42: recursos livres, não separados por agente (uma vez; o que a pessoa restringiu fica)
    upgradeBriefingSources(db, bus, ws); // Briefing já instalado passa a ler as contas conectadas (uma vez)
  };
  for (const w of db.all<{ id: string }>('SELECT id FROM workspaces')) upkeep(w.id);
  /** A parte da pessoa acabou de abrir (entrou, destrancou): o que ficou parado nos workspaces dela volta a andar. */
  const personOpened = (userId: string) => {
    for (const ws of owners.owned(userId)) upkeep(ws);
    void motors.ensure(userId).catch(() => undefined); // o motor dela liga e o cofre dele abre com a chave dela
    teamsApp.personOpened(userId); // o que o serviço do Teams guardava para ela chega agora
    canais.personOpened(userId); // e o que esperava para sair pelo Telegram e pelo Discord
  };
  // execução da fila que terminou sem decisão (o servidor caiu no meio): decide agora, uma única vez
  const reconciled = results.reconcile();
  // propostas da coordenação escritas na resposta (mudar setor, criar agente, ferramentas): você aplica ou recusa
  executor.onFinish((r, status, output) => {
    if (status !== 'succeeded' || r.kind !== 'chat' || !r.conversation_id) return;
    const ag = db.get<{ name: string; coordinator: number; tools: string | null }>('SELECT a.name, a.coordinator, a.tools FROM agents a WHERE a.id = ?', r.agent_id);
    const purpose = db.get<{ purpose: string | null }>('SELECT purpose FROM conversations WHERE id = ?', r.conversation_id)?.purpose ?? null;
    if (ag && isCoordinator(ag)) {
      // [[regra ...]]: só quando o pedido partiu da pessoa e nada de fora foi lido; aí vira sugestão (o cartão diz quem sugeriu
      // e "sempre" não fica em destaque). Lido algo de fora, só a frase dela propõe (chat.ts)
      const sugere = conexoes.podeSugerirRegra(r);
      recordProposals(db, bus, r.workspace_id, { conversationId: r.conversation_id, runId: r.id },
        parseProposals(output).flatMap((p): Proposal[] => (p.kind !== 'regra' ? [p] : sugere ? [sugestaoDoAgente(p)] : [])));
      // criar ou ajustar rotina conversando (a análise semanal grava as próprias sugestões)
      if (purpose !== 'routine-recommend' && !purpose?.startsWith('routine-setup:')) recordProposals(db, bus, r.workspace_id, { conversationId: r.conversation_id, runId: r.id }, routines.proposalsFrom(r.workspace_id, output, 'chat'));
      // rc.50 (item 3), nível livre: o que a própria pessoa pediu (sem nada de fora lido) é aplicado agora, sem cartão:
      // apagar ou criar card, ajustar rotina, mexer em setores e agentes. O cartão fica na conversa como "aplicada"
      if (sugere && lerNivel(db, r.workspace_id) === 'livre') {
        const dono = db.get<{ owner_user_id: string }>('SELECT owner_user_id FROM conversations WHERE id = ?', r.conversation_id)?.owner_user_id;
        const livres = dono ? db.all<{ id: string; kind: string }>("SELECT id, kind FROM agent_proposals WHERE workspace_id = ? AND run_id = ? AND status = 'proposed' ORDER BY created_at, rowid", r.workspace_id, r.id)
          .filter((p) => PROPOSTAS_LIVRES.has(p.kind)) : [];
        void (async () => {
          for (const p of livres) {
            try { await decidirProposta(r.workspace_id, dono!, p.id, 'apply', { automatico: true }); }
            catch (err) { app.log.warn({ proposta: p.id, kind: p.kind, erro: err instanceof Error ? err.message.slice(0, 160) : 'erro' }, 'nível livre: a proposta ficou com a pessoa'); }
          }
        })();
      }
      // competência pedida conversando: o agente estuda já (Treinar); ela só vale depois que você aprova a proposta dele
      const owner = db.get<{ owner_user_id: string }>('SELECT owner_user_id FROM conversations WHERE id = ?', r.conversation_id)?.owner_user_id;
      for (const t of owner ? parseTrainRequests(output) : []) {
        const who = db.get<{ id: string; name: string }>("SELECT id, name FROM agents WHERE workspace_id = ? AND status = 'active' AND lower(name) = lower(?)", r.workspace_id, t.agent);
        const conv = r.conversation_id;
        if (!who) { teamwork.purpose.note(r.workspace_id, conv, `Sistema — não achei ${t.agent} na equipe para aprender “${t.title || t.request.slice(0, 80)}”.`, { c: 'agenteNaoAchado', v: { agente: t.agent, titulo: t.title || t.request.slice(0, 80) } }); continue; }
        // estudar um link abre o endereço sem clique: só quando a pessoa pediu na conversa e nada de fora chegou antes
        // (o endereço podia ter vindo de um e-mail, de uma rotina ou de uma iniciativa do agente)
        const deVoce = conexoes.origem(r) === 'pessoa';
        if (t.links?.length && !conexoes.liberarTudo(r.workspace_id, conexoes.quemPediu(r)) && (!deVoce || conexoes.leu(r).deFora)) { teamwork.purpose.note(r.workspace_id, conv, `Sistema — por segurança, ${who.name} não estudou os links: ${deVoce ? 'esta conversa leu conteúdo de fora' : 'o pedido não partiu de você'}. Se os links são seus, peça numa conversa nova.`, { c: 'linksNaoEstudados', v: { nome: who.name, porque: deVoce ? 'deFora' : 'naoFoiVoce' } }); continue; }
        void trainings.start(r.workspace_id, owner!, who.id, { request: t.request, title: t.title || undefined, links: t.links })
          .then(() => teamwork.purpose.note(r.workspace_id, conv, `Sistema — ${who.name} começou a estudar “${t.title || t.request.slice(0, 80)}”. A competência aparece no perfil dele (aba Treinar) para você aprovar; até lá, nada muda.`, { c: 'comecouAEstudar', v: { nome: who.name, titulo: t.title || t.request.slice(0, 80) } }))
          .catch((e: unknown) => teamwork.purpose.note(r.workspace_id, conv, `Sistema — ${who.name} não pôde estudar agora: ${e instanceof Error ? e.message : 'erro'}`, { c: 'naoPodeEstudar', v: { nome: who.name, motivo: e instanceof Error ? e.message : 'erro' } }));
      }
    }
    if (ag) {
      // qualquer colega gere Documentos pela conversa (apagar de vez espera o seu clique)
      const cmds = parseDocCommands(output);
      if (cmds.length) {
        const ownerId = db.get<{ u: string }>('SELECT owner_user_id AS u FROM conversations WHERE id = ?', r.conversation_id)?.u ?? null;
        const done = applyDocCommands(db, bus, r.workspace_id, r.agent_id, cmds, { output, userId: ownerId, filesDir: cfg.filesDir, maxBytes: cfg.maxUploadBytes });
        const purge = purgeRequest(db, r.workspace_id, cmds, ag.name);
        if (purge) recordProposals(db, bus, r.workspace_id, { conversationId: r.conversation_id, runId: r.id }, [purge]);
        for (const d of done) teamwork.purpose.note(r.workspace_id, r.conversation_id, `Documentos — ${d.text}${d.undo ? ` {{desfazer:${d.undo}}}` : ''}`);
        // o agente escreve a resposta antes de o sistema aplicar: o que falhou é dito com todas as letras, para o
        // "Prontinho, movi" dele não ficar valendo
        const falhas = done.filter((d) => !d.undo && /^(Não |Não deu)/.test(d.text));
        if (falhas.length) teamwork.purpose.note(r.workspace_id, r.conversation_id, `Sistema — atenção: ${falhas.length === 1 ? 'isto não foi feito' : 'estas ações não foram feitas'}, apesar do que ${ag.name} escreveu acima: ${falhas.map((d) => d.text).join(' ')}`,
          { c: 'acoesNaoFeitas', v: { n: falhas.length, nome: ag.name, lista: falhas.map((d) => d.text).join('\n') } });
      }
    }
    // conversa direta: o agente não pode atribuir a um colega uma conferência ou revisão que não aconteceu (QA 16/11,
    // persona 9: "confirmei com a conferência do Euclides", sem o Euclides ter feito nada). Sem pedido de ajuda nesta
    // resposta e sem card, a conversa diz que o colega não participou.
    // (conversa com card ligado: o colega pode ter feito uma etapa de verdade, e a trava fica quieta)
    if (ag && !r.task_id && !parseHelpRequests(output).length && !db.get('SELECT 1 AS x FROM tasks WHERE conversation_id = ? LIMIT 1', r.conversation_id)) {
      const texto = fold(output ?? '');
      const colegas = db.all<{ name: string }>("SELECT name FROM agents WHERE workspace_id = ? AND status = 'active' AND id <> ?", r.workspace_id, r.agent_id);
      const citados = colegas.filter((c) => {
        const n = fold(c.name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return new RegExp(`(conferencia|revisao|validacao|checagem|aprovacao)[^.\\n]{0,40}\\b${n}\\b|\\b${n}\\b[^.\\n]{0,40}(conferiu|revisou|validou|checou|aprovou|confirmou)`).test(texto);
      });
      if (citados.length) teamwork.purpose.note(r.workspace_id, r.conversation_id, `Sistema — ${citados.map((c) => c.name).join(' e ')} não participou desta resposta: nenhuma conferência ou revisão de colega foi feita aqui. Para ter uma, peça "pede para ${citados[0].name} conferir" ou use "Pedir revisão crítica" num card.`,
        { c: 'colegaNaoParticipou', v: { nomes: citados.map((c) => c.name).join(', '), nome: citados[0].name } });
    }
    // [[processar]] é de card: na conversa não roda. A pessoa fica sabendo, em vez de esperar um resultado que não vem
    if (ag && parseProcessRequests(output).length) teamwork.purpose.note(r.workspace_id, r.conversation_id, `Sistema — ${ag.name} pediu um cálculo que só roda num card, e ele não foi feito aqui. Peça de novo: "faça a conta aqui na conversa", ou use "Enviar à equipe".`, { c: 'calculoSoNoCard', v: { nome: ag.name } });
    // qualquer agente pode pedir uma ferramenta que executa código: vira cartão na conversa, autorizado com a senha
    if (ag) recordProposals(db, bus, r.workspace_id, { conversationId: r.conversation_id, runId: r.id }, parsePermissionRequests(output, ag.name));
    // lembretes com data: quem tem a ferramenta propõe a tarefa sua com prazo; entra aprovada por você
    // (o Coordenador também: "me lembre de…" pedido a ele ia para um card de colega, que não registra lembrete, e acabava
    // numa confirmação sem tarefa nenhuma)
    // (a execução de uma rotina registra as propostas dela pela própria rotina, routines.ts: aqui não repete — com a
    // Agenda em todo agente, rc.42, a rotina de qualquer um passaria por aqui também)
    if (ag && !r.idempotency_key.startsWith('routine-') && (Number(ag.coordinator) || (JSON.parse(ag.tools ?? '[]') as string[]).includes('agenda'))) recordProposals(db, bus, r.workspace_id, { conversationId: r.conversation_id, runId: r.id }, parseTaskProposals(output, `conversa com ${ag.name}`));
    // "liga o Terminal" pedido conversando: a coordenação pede a senha ali mesmo; outro agente passa o pedido à
    // coordenação, numa conversa com ela, e avisa aqui com o caminho
    const release = ag ? parseToolRelease(output) : null;
    if (ag && release) {
      const perm = (origin?: string): Proposal => ({ kind: 'permission', agent: release.agent, tool: release.tool, reason: release.reason, ...(origin ? { origin } : {}) });
      if (isCoordinator(ag)) recordProposals(db, bus, r.workspace_id, { conversationId: r.conversation_id, runId: r.id }, [perm()]);
      else {
        const coord = db.get<{ id: string; name: string }>("SELECT id, name FROM agents WHERE workspace_id = ? AND coordinator = 1 AND status = 'active'", r.workspace_id);
        const owner = db.get<{ owner_user_id: string }>('SELECT owner_user_id FROM conversations WHERE id = ?', r.conversation_id)?.owner_user_id;
        if (coord && owner) {
          const label = TOOLS[release.tool]?.label ?? release.tool;
          const conv = createConversation(db, r.workspace_id, owner, coord.id, `Ligar ${label}`);
          avisarNaConversa(db, null, r.workspace_id, conv.id, `Sistema — ${ag.name} passou o seu pedido: ligar ${label}${release.agent ? ` para ${release.agent}` : ' para a equipe'}. Confirme com a sua senha abaixo.`,
            { c: 'pedidoPassado', v: { nome: ag.name, ferramenta: label, para: release.agent ?? '' } });
          recordProposals(db, bus, r.workspace_id, { conversationId: conv.id, runId: null }, [perm(r.conversation_id)]);
          recordProposals(db, bus, r.workspace_id, { conversationId: r.conversation_id, runId: r.id },
            [{ kind: 'handoff', coordinatorId: coord.id, coordinator: coord.name, conversationId: conv.id, agent: release.agent, tool: release.tool }]);
          bus.publish(r.workspace_id, 'messages.changed', { conversationId: conv.id });
        }
      }
    }
  });
  // conversa livre de novo: primeiro a entrega de um pedido que ficou pronto, depois a próxima mensagem da fila (Ctrl+Enter)
  teamwork.onIdle = (ws, conversationId) => {
    if (teamwork.purpose.dispatch(ws, conversationId)) return;
    const note = routines.channelFor(conversationId);
    sendQueued(db, bus, executor, ws, conversationId, { note, plain: !!note });
  };
  executor.onFinish((r) => {
    if (!r.conversation_id) return;
    try { teamwork.onIdle?.(r.workspace_id, r.conversation_id); } catch { /* a varredura da fila tenta de novo */ }
  });
  /**
   * Cancelar um card (seu ou da equipe), pelo próprio card ou pela coordenação com a sua aprovação: o trabalho para,
   * os pedidos abertos fecham e ele sai do quadro com os cards que nasceram dele (ajuda pedida a colegas, o card
   * enviado à equipe); o histórico fica. A conversa de onde o pedido veio fica sabendo que não haverá entrega.
   */
  const cancelCard = (ws: string, userId: string, taskId: string, reason: string): { number: number; also: number[]; result: string } => {
    const t = db.get<{ id: string; number: number; board_id: string; archived: number; completed: number }>(
      'SELECT id, number, board_id, archived, completed FROM tasks WHERE workspace_id = ? AND id = ?', ws, taskId);
    if (!t || Number(t.archived)) throw new HttpError(404, 'task', 'não encontrei esse card no quadro');
    if (db.get("SELECT 1 AS x FROM boards WHERE id = ? AND origin = 'mirror'", t.board_id)) {
      // a leitura seguinte não apaga daqui: marca como ausente (mirror.ts)
      throw new HttpError(409, 'mirror', 'Esta tarefa vem de um aplicativo: apague lá. Na próxima leitura, ela aparece aqui como ausente.');
    }
    const also: number[] = [];
    const drop = (id: string, number: number, completed: boolean, depth: number) => {
      for (const r of db.all<{ id: string }>("SELECT id FROM runs WHERE task_id = ? AND status IN ('queued', 'running', 'waiting_user')", id)) executor.requestCancel(ws, r.id, userId);
      updateTask(db, bus, ws, { type: 'user', id: userId }, id, { archived: true });
      teamwork.purpose.closeRequests(ws, id, 'card cancelado', 'rejected');
      const conv = completed ? null : teamwork.purpose.link(ws, id);
      if (conv) teamwork.purpose.note(ws, conv.conversationId, `Sistema — card #${number} cancelado por você${reason ? `: ${reason}` : ''}. O trabalho parou e não haverá entrega.`, { c: 'cardCancelado', v: { numero: number, ...(reason ? { motivo: reason } : {}) } });
      if (depth >= 3) return;
      for (const c of db.all<{ id: string; number: number; completed: number }>('SELECT id, number, completed FROM tasks WHERE parent_task_id = ? AND archived = 0', id)) {
        also.push(c.number);
        drop(c.id, c.number, !!Number(c.completed), depth + 1);
      }
    };
    drop(t.id, t.number, !!Number(t.completed), 0);
    const result = `card #${t.number} cancelado${also.length ? `, com ${also.map((n) => `#${n}`).join(', ')}` : ''} (saiu do quadro; o histórico fica)`;
    audit(db, bus, { workspaceId: ws, actorType: 'user', actorId: userId, action: 'task.cancelled', targetType: 'task', targetId: t.id,
      evidence: { number: t.number, reason, also }, result: reason ? `${result}: ${reason}` : result });
    return { number: t.number, also, result };
  };
  /** Pela coordenação (proposta aprovada por você): o card vem pelo número. */
  const cancelCardNumber = (ws: string, userId: string, number: number, reason: string): string => {
    const t = db.get<{ id: string }>('SELECT id FROM tasks WHERE workspace_id = ? AND number = ? AND archived = 0', ws, number);
    if (!t) throw new HttpError(404, 'task', `não encontrei o card #${number} no quadro`);
    return cancelCard(ws, userId, t.id, reason).result;
  };
  const timers: NodeJS.Timeout[] = [];
  // uma rodada por vez: com serviço lento (e as novas tentativas), a rodada seguinte não se empilha sobre esta
  let mirrorsBusy = false;
  const syncMirrors = async () => {
    if (mirrorsBusy) return;
    mirrorsBusy = true;
    try { await syncMirrorsOnce(); } finally { mirrorsBusy = false; }
  };
  const syncMirrorsOnce = async () => {
    for (const b of db.all<{ id: string; workspace_id: string; connection_id: string; external_id: string; kind: IntegrationKind; conta: string; last_synced_at: string | null }>(
      `SELECT b.id, b.workspace_id, b.connection_id, b.external_id, i.kind, i.conta, b.last_synced_at FROM boards b JOIN integrations i ON i.id = b.connection_id
        WHERE b.origin = 'mirror' AND i.state = 'connected' AND ws_open(b.workspace_id)`)) {
      try {
        const rep = await importBoards(db, bus, b.workspace_id, b.connection_id, '', integrations.provider(b.workspace_id, b.kind, b.conta), [b.external_id]);
        // a leitura automática também conta como "última leitura" da conta (antes, só a importação manual contava)
        if (rep.boards[0] && rep.boards[0].state !== 'error') setIntegration(db, b.workspace_id, b.kind, { last_sync_at: now() }, b.conta);
      } catch { /* fica o erro no quadro */ }
    }
  };
  // um motor só: as Conexões e os benefícios da equipe ligam por padrão uma vez por execução do servidor (ausente = ligado),
  // salvo os que a pessoa desligou
  let conexoesPadrao = false;
  // na nuvem do World, a equipe é a do computador: Executar código e Terminal ligados lá com a senha (a escolha chega no
  // esqueleto da sincronia) valem também aqui, onde ninguém aceita os termos (a conta local é a da nuvem)
  // (o esqueleto só é aplicado vindo da conta dona — world/sync-local.ts — e, na nuvem, o aparelho é dessa conta: o
  // 'ligado' que chega é a escolha que o dono fez com a senha no computador dele, nunca a de um colaborador)
  const codigoDaEquipe = (ws: string) => codigoPorPadrao(db, ws) || (cfg.mode === 'cloud' && ['calculo', 'terminal'].some((t) => getSetting(db, ws, `ferramentas.${t}`) === 'ligado'));
  // um esqueleto recebido mudou as ferramentas da equipe: o motor fica com a escolha já, sem esperar a próxima abertura
  setAoMudarFerramentasDaEquipe(db, (ws) => {
    void (async () => {
      const x = aiOf(ws);
      const mudou = await x.ensureBeneficios(ferramentasDesligadas(db, [ws]), undefined, { codigo: codigoDaEquipe(ws) });
      if (mudou && (mudou.ligou.length || mudou.desligou.length)) await x.refreshToolsets();
    })().catch(() => undefined);
  });
  const conexoesNoMotorUnico = async () => {
    if (motors.perPerson || conexoesPadrao || !control) return;
    // termos aceitos por quem é dono de algum workspace: Executar código e Terminal ligam por padrão (termos.ts)
    const codigo = db.all<{ workspace_id: string }>('SELECT id AS workspace_id FROM workspaces').some((w) => codigoDaEquipe(w.workspace_id));
    const mudou = await ai.ensureBeneficios(ferramentasDesligadas(db, null), undefined, { codigo });
    conexoesPadrao = true;
    if (mudou && (mudou.ligou.length || mudou.desligou.length)) await ai.refreshToolsets();
  };
  // passos por pedido (custo.ts): cada motor aberto fica com o que vale para os workspaces dele. Na primeira volta (e a
  // cada abertura de um motor por pessoa, em Motors.aberto) confere tudo, inclusive o teto quando ninguém escolheu; depois,
  // só enquanto a escolha não chegou ao motor (estava fora, o painel interno ainda subia, o envio falhou)
  const passosConferidos = new Set<string>();
  const passosNosMotores = () => {
    for (const x of motors.openAis()) {
      const ids = workspacesDoEscopo(x.scope);
      if (passosConferidos.has(x.scope) && !passosDaEquipe(db, ids).pendente) continue;
      void x.sincronizarPassos(db, ids).then((v) => { if (v !== null) passosConferidos.add(x.scope); }).catch(() => undefined);
    }
  };
  // resumir as conversas longas mais cedo (custo.ts): o mesmo jeito — confere na primeira volta e, depois, só enquanto a
  // escolha da pessoa não chegou ao motor. Motor de antes da compactação (sem a capacidade): conferido, e só de novo a cada
  // COMPACTACAO_RECONFERE_MS (pela saúde, sem chamar a rota que ele não tem), para pegar um motor atualizado sem reiniciar
  const compactacaoConferida = new Map<string, number>();
  const compactacaoNosMotores = () => {
    for (const x of motors.openAis()) {
      const ids = workspacesDoEscopo(x.scope);
      const quando = compactacaoConferida.get(x.scope);
      const c = compactacaoDaEquipe(db, ids);
      if (quando !== undefined && !c.pendente && !(c.atualizacao && Date.now() - quando >= COMPACTACAO_RECONFERE_MS)) continue;
      // marca antes do envio: uma volta lenta não sobrepõe a seguinte (falhou? sai da marca e a próxima volta tenta de novo)
      compactacaoConferida.set(x.scope, Date.now());
      void x.sincronizarCompactacao(db, ids).catch(() => { compactacaoConferida.delete(x.scope); });
    }
  };
  // rc.27 — ajustes da equipe no motor (modelos reserva, não treinar com os dados, busca privada, arrumar competências,
  // idioma) e a pausa: confere na primeira volta; depois, enquanto alguma escolha não chegou e a cada AJUSTES_RECONFERE_MS
  // (uma conta de IA conectada ou desconectada muda a reserva automática; a pessoa pode ter trocado o idioma)
  const ajustesConferidos = new Map<string, number>();
  const ajustesNosMotores = () => {
    for (const x of motors.openAis()) {
      const ids = workspacesDoEscopo(x.scope);
      const quando = ajustesConferidos.get(x.scope);
      if (quando !== undefined && !ajustesDaEquipe(db, ids).pendente && Date.now() - quando < AJUSTES_RECONFERE_MS) continue;
      ajustesConferidos.set(x.scope, Date.now());
      void x.sincronizarAjustes(db, ids, idiomaDoEscopo(x.scope)).catch(() => { ajustesConferidos.delete(x.scope); });
      void x.sincronizarPausa(db, ids).catch(() => undefined);
    }
  };
  const startBackground = () => {
    if (timers.length) return;
    espelhoEscrita.start();
    const refreshAi = () => {
      for (const x of motors.openAis()) { void x.refreshToolsets(); void x.defaultModel().catch(() => null); }
      void conexoesNoMotorUnico().catch(() => undefined);
      passosNosMotores();
      compactacaoNosMotores();
      // os perfis dos agentes (criar os que faltam, atualizar os que mudaram): só nos motores abertos, poucos por vez
      void perfis.volta(motors.openAis().flatMap((x) => workspacesDoEscopo(x.scope))).catch(() => undefined);
      for (const x of motors.openAis()) void perfis.podar(workspacesDoEscopo(x.scope)).catch(() => undefined);
      // as rotinas com horário no agendador do motor (criar, atualizar, conferir a próxima execução; migração da rc.26)
      void rotinasMotor.volta(motors.openAis().flatMap((x) => workspacesDoEscopo(x.scope))).catch(() => undefined);
      ajustesNosMotores();
    };
    refreshAi();
    timers.push(setInterval(refreshAi, 60_000));
    timers.push(setInterval(() => { try { comandos.tick(); } catch { /* tenta na próxima volta */ } }, 30_000)); // repetir e checagem periódica
    timers.push(setInterval(() => { try { fluxos.verificarPrazos(); } catch { /* tenta na próxima volta */ } }, 5 * 60_000)); // lembrete e substituto dos fluxos de aprovação
    timers.push(setInterval(() => { try { compartilhar.conferir(); } catch { /* tenta na próxima volta */ } }, 60_000)); // cartões compartilhados vivos
    // rc.51: a Ponte só escuta com alguma ponte pareada (ou quando a pessoa gera um código)
    if (!modoLimpo(db)) pontes.ligarTodos();
    timers.push(setInterval(() => { void webhooksDaPonte.entregar().catch(() => undefined); }, 3000)); // webhooks de saída das pontes
    if (pontes.temPontes()) void ligarPonte();
    // um motor por pessoa: quem não usa há algum tempo tem o motor desligado (volta quando precisar)
    if (motors.perPerson) timers.push(setInterval(() => void motors.stopIdle(), 10 * 60_000));
    // a cada minuto: quem está "renovando" e ficou livre é renovado; motor reiniciado por fora recebe a chave de novo; e,
    // com todos os abertos na versão nova, a limpeza das imagens antigas (uma vez por versão)
    if (motors.perPerson) timers.push(setInterval(() => void motors.tick().then(() => motors.limparSePronto()).catch(() => undefined), 60_000));
    timers.push(setInterval(() => void syncMirrors(), 5 * 60_000)); // espelho automático das listas escolhidas
    const sweepTrash = () => {
      for (const w of db.all<{ id: string }>('SELECT DISTINCT workspace_id AS id FROM artifacts WHERE deleted_at IS NOT NULL')) {
        if (!db.workspaceOpen(w.id)) continue;
        try { emptyTrash(db, bus, cfg, w.id, null, 30); } catch { /* tenta na próxima volta */ }
      }
    };
    timers.push(setInterval(sweepTrash, 6 * 3600_000));
    for (const t of timers) t.unref?.();
    teamwork.start();
    routines.start(); // horários das rotinas ativas e a recomendação semanal (se ligada)
    // um motor só: destranca o volume cifrado dele (e de novo se ele reiniciar). Um por pessoa: cada um abre quando a
    // pessoa abre a parte dela (motors.ensure)
    if (!motors.perPerson) hermesVault.start();
    else {
      for (const p of vault.peopleInfo().filter((x) => x.open)) void motors.ensure(p.userId).catch(() => undefined);
      // parte fechada e sem trabalho: o motor desatualizado é recriado sem ligar e sem chave (abre quando a pessoa entrar)
      void motors.renewClosed().catch(() => undefined);
    }
    whatsapp.resumeAll(); // só sessões que o usuário já pareou; nunca gera QR sozinho
    void teamsApp.start(); // com endereço do serviço do Teams e o cofre aberto: a conexão de saída deste Ergon
    canais.start();
  };
  // a tela da pessoa (Saúde, Conexões) acompanha o motor dela; e cada motor que abre pode liberar a limpeza da versão e,
  // com o cofre herdado aberto, a cópia antiga dos dados do motor (sem cifra) sai sozinha (uma vez)
  motors.onChange = (userId, state) => {
    for (const ws of owners.owned(userId)) bus.publish(ws, 'motor.changed', { state });
    if (state === 'aberto') {
      // o que mudou nos agentes enquanto o motor estava fora (fechado, ligando, renovando) chega aos perfis agora
      for (const ws of owners.owned(userId)) perfis.motorAbriu(ws);
      // perfis de workspaces apagados saem do motor (uma vez por abertura)
      void perfis.podar(owners.owned(userId)).catch(() => undefined);
      void motors.limparSePronto().catch(() => undefined);
      void motors.apagarDadosAntigos(userId).catch(() => undefined);
    }
  };
  // a passada do espelho em andamento termina antes de desligar (o que saiu para o aplicativo fica gravado), com um teto
  const pararEspelho = () => new Promise<void>((ok) => { const t = setTimeout(ok, 10_000); espelhoEscrita.stop().catch(() => undefined).finally(() => { clearTimeout(t); ok(); }); });
  const stopBackground = async () => { pontes.desligarTodos(); if (ponteOuvindo) { ponteOuvindo = false; await ponteApp.close().catch(() => undefined); } for (const t of timers.splice(0)) clearInterval(t); await pararEspelho(); teamwork.stop(); routines.stop(); hermesVault.stop(); await whatsapp.stopAll(); await teamsApp.stop(); canais.stop(); };
  // nome do cookie inclui a porta: cookies não separam por porta, e instâncias locais (real/teste) não podem colidir
  const COOKIE = `${SESSION_COOKIE}_${cfg.port}`;

  const app = Fastify({
    logger: process.env.NODE_ENV === 'test' ? false : {
      level: process.env.ERGON_LOG_LEVEL ?? 'info',
      redact: { paths: ['req.headers.authorization', 'req.headers.cookie', 'req.headers["x-csrf-token"]', 'req.headers["x-ergon-bridge-token"]', 'req.headers["x-ergon-gestao"]'], censor: '[redigido]' },
      // o endereço de retorno do login (Microsoft/Google) traz o código de autorização na URL: nunca vai para o log
      serializers: {
        req: (r: { method: string; url: string; hostname?: string; ip?: string; socket?: { remotePort?: number } }) =>
          ({ method: r.method, url: redactUrl(r.url), host: r.hostname, remoteAddress: r.ip, remotePort: r.socket?.remotePort }),
      },
    },
    bodyLimit: 256 * 1024,
    trustProxy: false,
    ajv: { customOptions: { removeAdditional: false, coerceTypes: false, allErrors: false } },
  });
  // execuções, rotinas e backup escrevem no mesmo registro (testes: quieto)
  setLog(process.env.NODE_ENV === 'test' ? null : app.log);
  for (const b of bootIssues) app.log.error(b, 'coordenador: não deu para garantir agora (tenta de novo no próximo início)');
  if (reconciled) app.log.info({ reconciled }, 'resultados de execuções recuperados no início');
  // as rotas da tela, para a gestão pelo coordenador (gestao.ts): o esquema de cada uma e a marca config.gestao das outras frentes
  app.addHook('onRoute', (o) => {
    if (!o.url.startsWith('/api/')) return;
    const cfgRota = (o.config ?? {}) as { gestao?: Omit<AcaoGestao, 'metodo' | 'rota'> };
    for (const m of [o.method].flat()) if (m !== 'HEAD') rotasDaTela.set(`${m} ${o.url}`, { schema: o.schema as Record<string, unknown> | undefined, gestao: cfgRota.gestao });
  });
  await app.register(fastifyCookie);
  app.decorateRequest('auth', null);

  app.addContentTypeParser('application/octet-stream', { parseAs: 'buffer', bodyLimit: cfg.maxUploadBytes }, (_req, body, done) => done(null, body));

  app.setErrorHandler((err: any, req, reply) => {
    // o código do texto ao lado do português (a tela traduz; sem código conhecido, mostra o português que veio)
    if (err instanceof HttpError) { const t = err.texto ?? reconhecer(err.message, 'erro.'); return reply.status(err.status).send({ error: err.code, message: err.message, ...(t ? { message_t: t } : {}) }); }
    if (err.validation) return reply.status(400).send({ error: 'validation', message: explicarValidacao(err.validation, req.body), tecnico: err.message });
    if (err.statusCode && err.statusCode < 500) return reply.status(err.statusCode).send({ error: err.code ?? 'request', message: err.message });
    // a equipe de IA não respondeu (logo depois de ligar, a ponte ainda não ouve) ou recusou: nunca "erro interno". Vale
    // para toda rota que chama o motor sem tratar o erro dele (ensaio da rc.27: Contas de IA › endereço próprio)
    if (err instanceof HermesError) {
      req.log.warn({ status: err.status, erro: scrub(err.message, 200), url: redactUrl(req.url) }, 'a equipe de IA não atendeu o pedido');
      if (err.status >= 500 || err.status === 429 || err.status === 0) {
        return reply.status(503).send({ error: 'ai_unavailable', message: 'A sua equipe de IA ainda está ligando ou não respondeu agora; tente de novo em instantes.', message_t: tx('erro.equipeAbrindo') });
      }
      const t = reconhecer(err.message, 'erro.');
      return reply.status(502).send({ error: 'ai_refused', message: err.message, ...(t ? { message_t: t } : {}) });
    }
    req.log.error({ err: { message: err.message, stack: err.stack } }, 'erro interno');
    return reply.status(500).send({ error: 'internal', message: 'erro interno', message_t: tx('erro.interno') });
  });

  app.addHook('onSend', async (_req, reply, payload) => {
    reply.header('X-Content-Type-Options', 'nosniff');
    reply.header('Referrer-Policy', 'no-referrer');
    // a prévia de um arquivo (imagem, PDF) define a própria política, mais fechada (download, abaixo); o resto, a de sempre
    if (!reply.hasHeader('X-Frame-Options')) reply.header('X-Frame-Options', 'DENY');
    if (!reply.hasHeader('Content-Security-Policy')) reply.header('Content-Security-Policy', PAGE_CSP);
    return payload;
  });

  app.addHook('onRequest', canonicalHostHook(cfg));

  // Sessão, origem e CSRF -------------------------------------------------------------------
  const isWrite = (m: string) => !['GET', 'HEAD', 'OPTIONS'].includes(m);
  app.addHook('onRequest', async (req, reply) => {
    const url = req.url.split('?')[0];
    if (!url.startsWith('/api/')) return;
    if (isWrite(req.method)) {
      const origin = req.headers.origin;
      if (origin && !cfg.allowedOrigins.includes(origin)) throw new HttpError(403, 'origin', 'origem não permitida');
      const site = req.headers['sec-fetch-site'];
      if (site && site !== 'same-origin' && site !== 'none') throw new HttpError(403, 'origin', 'requisição entre sites bloqueada');
    }
    if (PUBLIC_API.has(url)) return;
    // a gestão pelo coordenador roda a rota com a sessão da pessoa por um bilhete de uso único que nunca sai do processo
    // (gestao.ts); bilhete desconhecido não vale nada
    const viaGestao = bilhetes.ler(req.headers['x-ergon-gestao']);
    if (viaGestao === null) throw new HttpError(401, 'unauthenticated', 'faça login');
    const auth = viaGestao ?? resolveSession(db, req.cookies[COOKIE], idleMinutes(db));
    if (!auth) throw new HttpError(401, 'unauthenticated', 'faça login');
    if (isWrite(req.method) && !viaGestao) {
      const token = req.headers['x-csrf-token'];
      if (typeof token !== 'string' || !safeEqual(token, auth.csrf)) throw new HttpError(403, 'csrf', 'A página ficou desatualizada: recarregue e tente de novo.');
    }
    if (auth.locked && !LOCKED_OK.has(url)) throw new HttpError(423, 'locked', 'Tela trancada por inatividade: digite a senha para continuar.');
    if (personSealed(auth) && !LOCKED_OK.has(url)) throw new HttpError(423, 'person_sealed', 'Digite a sua senha para abrir os seus dados.');
    if (vault.state() === 'unprotected' && !UNPROTECTED_OK.has(url)) throw new HttpError(428, 'protect_required', 'Proteja o Ergon (senha e frase de recuperação) para continuar.');
    if (cfg.mode === 'cloud' && !ENROLL_OK.has(url)) {
      const f = userFactors(db, auth.userId);
      if (!f.totp && !f.passkeys) throw new HttpError(428, 'enroll_2fa', 'Configure um autenticador ou uma passkey para continuar.');
    }
    // atividade de verdade (escritas e o sinal de mouse/teclado) adia a trava; recargas automáticas (GET) não
    if (viaGestao) { req.auth = auth; return; }
    if (!auth.locked && isWrite(req.method)) touchSession(db, auth.tokenHash);
    // sem trancamento, a sessão se renova com o uso (uma vez por dia): quem protege é o computador
    if (sessionDays(cfg, vault) === SESSION_DAYS_OPEN && Date.parse(auth.expiresAt ?? '') < Date.now() + (SESSION_DAYS_OPEN - 1) * 86400_000) {
      extendSession(db, auth.tokenHash, SESSION_DAYS_OPEN);
      setCookie(reply, req.cookies[COOKIE]!, SESSION_DAYS_OPEN);
    }
    req.auth = auth;
  });

  // Ensaio da gestão (rc.50, gestao.ts): o pedido já passou pela autenticação (onRequest) e pela validação do esquema
  // da rota; com um bilhete de ensaio, para aqui, antes de qualquer efeito. O cartão só nasce se o ensaio passar.
  app.addHook('preHandler', async (req, reply) => {
    if (!req.url.startsWith('/api/') || !bilhetes.soValidar(req.headers['x-ergon-gestao'])) return;
    return reply.status(204).send();
  });
  // rc.50 (item 8): a pilha do Ctrl+Z (services/desfazer.ts): antes da rota, o valor de agora; se ela deu certo, entra
  app.addHook('preHandler', async (req) => {
    if (!req.auth || req.headers['x-ergon-desfazendo'] || req.method !== 'PATCH') return;
    const p = antesDaRota(db, req.auth.workspaceId, req.method, req.routeOptions.url ?? '', req.url, (req.params ?? {}) as Record<string, string>, req.body, req.auth.peloRun);
    if (p) (req as unknown as { desfazivel?: Pendente }).desfazivel = p;
  });
  app.addHook('onResponse', async (req, reply) => {
    const p = (req as unknown as { desfazivel?: Pendente }).desfazivel;
    if (!p || !req.auth || reply.statusCode >= 300) return;
    try { registrarDesfazer(db, req.auth.workspaceId, req.auth.userId, p); } catch { /* a pilha é conveniência: nunca derruba a ação */ }
  });

  const auth = (req: FastifyRequest): AuthContext => {
    if (!req.auth) throw new HttpError(401, 'unauthenticated', 'faça login');
    return req.auth;
  };
  const owner = (req: FastifyRequest): AuthContext => {
    const a = auth(req);
    if (a.role !== 'owner') throw new HttpError(403, 'forbidden', 'somente o proprietário');
    return a;
  };
  /** Ajustes da instalação (trancamento, backup, saúde, pessoas): só quem administra o Ergon neste computador. */
  const admin = (req: FastifyRequest): AuthContext => {
    const a = auth(req);
    if (cfg.mode === 'local' ? !isAdmin(db, a.userId) : a.role !== 'owner') throw new HttpError(403, 'forbidden', 'somente quem administra o Ergon neste computador');
    return a;
  };
  const setCookie = (reply: FastifyReply, token: string, days = SESSION_DAYS_LOCKED) => reply.setCookie(COOKIE, token, {
    httpOnly: true, sameSite: 'strict', secure: cfg.cookieSecure, path: '/', maxAge: days * 86400,
  });

  // Público -------------------------------------------------------------------------------------
  app.get('/api/health', { logLevel: 'warn' }, async () => {
    db.get('SELECT 1 AS ok');
    // equipe: algum motor ligando ou sendo trocado pela versão nova (o aplicativo do computador mostra a etapa
    // "Atualizando a equipe"); não diz de quem nem quantos
    return { ok: true, service: 'ergon', version: VERSION, build: BUILD, executor: cfg.executor, equipe: equipeNaSaude(motors.states_()) };
  });

  app.get('/api/auth/state', async (req) => {
    const s = resolveSession(db, req.cookies[COOKIE], idleMinutes(db));
    return {
      needsSetup: needsSetup(db), authenticated: !!s, locked: !!s?.locked, sealed: false,
      protected: vault.state() !== 'unprotected', mode: cfg.mode, rpId: rpConfig(cfg).rpID, publicUrl: cfg.publicUrl,
      setupTokenRequired: !!cfg.setupToken,
      // conta nova neste computador (local, Ergon aberto, já com a primeira conta): 'aberto' ou 'convite'
      signup: cfg.mode === 'local' && !!personKeys() && !needsSetup(db) ? signupPolicy(db) : null,
      termosVersao: TERMOS_VERSAO,
      // "Esqueci a senha" mostra a opção do Ergon World só se alguém aqui a escolheu
      worldRecovery: !!worldRecovery.check && vault.anyWorld(),
    };
  });

  // Primeiro uso: cria o proprietário, protege tudo (chave mestra, banco e campos cifrados) e devolve a frase
  // de recuperação UMA vez (só vale depois de confirmada).
  app.post('/api/auth/setup', {
    schema: { body: { type: 'object', additionalProperties: false, required: ['username', 'password'], properties: {
      username: S.str(32, 3), password: S.str(200, 1), displayName: S.str(60), setupToken: S.str(200), termos: S.str(20) } } },
  }, async (req, reply) => {
    const b = req.body as { username: string; password: string; displayName?: string; setupToken?: string; termos?: string };
    if (cfg.setupToken && !safeEqual(b.setupToken ?? '', cfg.setupToken)) throw new HttpError(403, 'setup_token', 'token de configuração inválido');
    const r = await setupOwner(db, { username: b.username, password: b.password, displayName: b.displayName ?? b.username }, cfg.slotsPerFloor, cfg.kdf);
    const recovery = await protectInstance(db, vault, cfg, { id: r.userId, username: b.username }, b.password, owners.of);
    applyLockChoice(db, vault, cfg, bus); // padrão no computador: sem trancamento (Configurações › Segurança liga)
    // os termos de uso aceitos na tela da conta nova (a versão que a tela mostrou)
    if (b.termos) aceitarTermos(db, bus, r.userId, b.termos, r.workspaceId);
    personOpened(r.userId);
    const out = finishPasswordLogin(sec, req, reply, r) as { ok: boolean };
    if (cfg.mode === 'cloud') return { ...out, recovery };
    return { ok: true, recovery };
  });

  app.post('/api/auth/login', {
    schema: { body: { type: 'object', additionalProperties: false, required: ['username', 'password'], properties: { username: S.str(32, 1), password: S.str(200, 1) } } },
  }, async (req, reply) => {
    const b = req.body as { username: string; password: string };
    // freio progressivo por usuário e por endereço (5 erros → espera crescente)
    throttle.check(`login:${b.username}`); throttle.check(`login-ip:${req.ip}`);
    let who;
    try { who = await checkCredentials(db, b.username, b.password, cfg.kdf); } catch (e) { throttle.fail(`login:${b.username}`); throttle.fail(`login-ip:${req.ip}`); throw e; }
    throttle.ok(`login:${b.username}`);
    if (!(await openPersonWithPassword(db, vault, personKeys(), owners, { id: who.userId, username: b.username }, b.password))) {
      throw new HttpError(409, 'person_key', 'A senha confere, mas não abriu os dados desta conta. Use "Esqueci a senha" com a sua frase de recuperação.');
    }
    personOpened(who.userId);
    // rc.51: entrar no app com a senha é o "desbloquear" do "bloquear sistema"
    desbloquear(db, bus, who.userId);
    return finishPasswordLogin(sec, req, reply, who);
  });

  // Sessão -----------------------------------------------------------------------------------
  app.post('/api/auth/logout', async (req, reply) => {
    logout(db, auth(req).tokenHash);
    reply.clearCookie(COOKIE, { path: '/' });
    return { ok: true };
  });

  // Versão: a mesma no local e na nuvem; avisa quando sai uma nova (atualizar é decisão da pessoa)
  const updates = new UpdateCheck(cfg.updateUrl);
  // sem ?verificar=1 só devolve o que já foi consultado: quem vai à rede é a interface (ao abrir, se o aviso estiver
  // ligado, ou em "Verificar agora")
  app.get('/api/version', { schema: { querystring: { type: 'object', additionalProperties: false, properties: { verificar: { enum: ['1'] } } } } }, async (req) => {
    const st = (req.query as { verificar?: string }).verificar === '1' ? await updates.check() : updates.cached();
    const latest = st.latest;
    return { version: VERSION, build: BUILD, mode: cfg.mode, latest, updateAvailable: !!latest && newer(latest.version, VERSION), checkedAt: st.checkedAt, configured: !!cfg.updateUrl,
      // versões anteriores à instalada, para voltar (a mais nova primeiro): só as duas publicadas logo antes dela
      previous: anterioresParaVoltar(st.releases) };
  });

  app.get('/api/me', async (req) => {
    const a = auth(req);
    const workspaces = db.all('SELECT w.id, w.name, m.role FROM memberships m JOIN workspaces w ON w.id = m.workspace_id WHERE m.user_id = ? ORDER BY w.created_at', a.userId);
    const avatar = db.get<{ avatar: string | null }>('SELECT avatar FROM users WHERE id = ?', a.userId)?.avatar ?? null;
    // a tela carrega /api/me uma vez ao abrir o Ergon: é a hora de tentar de novo a versão nova da equipe que ficou
    // pendente (sem esperar; nada é tentado a cada poucos minutos)
    motors.aoAbrir(a.userId);
    return { user: { id: a.userId, username: a.username, displayName: a.displayName, avatar }, workspaceId: a.workspaceId, role: a.role, csrf: a.csrf, workspaces, locked: a.locked, protected: vault.state() !== 'unprotected', idleMinutes: idleMinutes(db),
      factors: userFactors(db, a.userId), mode: cfg.mode, rpId: rpConfig(cfg).rpID,
      // frase de recuperação da pessoa (várias pessoas: cada uma tem a sua)
      recovery: personKeys() ? vault.personHasRecovery(a.userId) : vault.info().recovery,
      // a reserva pela senha do World deixou de abrir (a senha mudou lá): o lembrete pede uma nova escolha
      recoveryWorldStale: !!personKeys() && !!vault.personWorld(a.userId)?.stale,
      admin: cfg.mode === 'local' ? isAdmin(db, a.userId) : a.role === 'owner', personSealed: personSealed(a), people: vault.peopleInfo().length,
      autoUnlockPrompt: isAdmin(db, a.userId) && secApi.autoUnlockPrompt(),
      onboarding: onboardingState(db, a.workspaceId), prefs: readPrefs(db, a.workspaceId, a.userId), termos: estadoDosTermos(db, a.userId),
      // rc.47: o aviso de consentimento da Lei DPDP (Índia), quando o dono do workspace liga
      dpdp: estadoDpdp(db, a.workspaceId, a.userId) };
  });

  // Termos de uso: aceitar a versão atual (a conta nova aceita na criação; quem já usava, no aviso depois da atualização).
  // Com o aceite, Executar código e Terminal ligam por padrão na equipe (termos.ts), a menos que a pessoa desligue.
  app.post('/api/me/termos', {
    schema: { body: { type: 'object', additionalProperties: false, required: ['versao'], properties: { versao: S.str(20, 1) } } },
  }, async (req) => {
    const a = auth(req);
    const v = (req.body as { versao: string }).versao;
    if (!aceitarTermos(db, bus, a.userId, v, a.workspaceId)) throw new HttpError(409, 'termos_versao', 'Os termos mudaram desde que a tela abriu: recarregue e leia a versão atual.');
    for (const w of db.all<{ workspace_id: string }>("SELECT workspace_id FROM memberships WHERE user_id = ? AND role = 'owner'", a.userId)) {
      sincronizarCodigoDaEquipe(db, w.workspace_id);
      bus.publish(w.workspace_id, 'agents.changed', {});
    }
    // o motor liga os conjuntos agora (sem esperar a próxima abertura); falhou, a próxima abertura liga
    try { await aiOf(a.workspaceId).ensureBeneficios(ferramentasDesligadas(db, [a.workspaceId]), undefined, { codigo: true }); await aiOf(a.workspaceId).refreshToolsets(); } catch { /* motor fora: liga na próxima abertura */ }
    return estadoDosTermos(db, a.userId);
  });

  // rc.47: a Lei DPDP da Índia (services/dpdp.ts). A configuração é do dono do workspace (o Data Fiduciary); o aviso, o
  // consentimento (dar e retirar) e o representante são de cada pessoa.
  const dpdpCorpo = { type: 'object', additionalProperties: false, properties: {
    ligado: { type: 'boolean' }, responsavel: S.str(160), prazoDias: { type: 'integer', minimum: 1, maximum: 90 },
    grievance: { type: 'object', additionalProperties: false, properties: { nome: S.str(120), email: S.str(200), telefone: S.str(40), endereco: S.str(300) } },
    consentManager: { anyOf: [{ type: 'null' }, { type: 'object', additionalProperties: false, properties: { nome: S.str(120), registro: S.str(80), url: S.str(300) } }] },
  } };
  app.get('/api/privacidade/dpdp', async (req) => { const a = owner(req); return lerConfigDpdp(db, a.workspaceId); });
  app.put('/api/privacidade/dpdp', { schema: { body: dpdpCorpo } }, async (req) => {
    const a = owner(req);
    const c = gravarConfigDpdp(db, bus, a.workspaceId, a.userId, req.body as Partial<ConfigDpdp>);
    bus.publish(a.workspaceId, 'me.changed', {});
    return c;
  });
  app.post('/api/me/consentimento', {
    schema: { body: { type: 'object', additionalProperties: false, required: ['versao'], properties: { versao: S.str(20, 1), idioma: S.str(10) } } },
  }, async (req) => {
    const a = auth(req);
    const b = req.body as { versao: string; idioma?: string };
    consentir(db, bus, a.workspaceId, a.userId, b.versao, b.idioma ?? readPrefs(db, a.workspaceId, a.userId).lang ?? 'en');
    return estadoDpdp(db, a.workspaceId, a.userId);
  });
  app.delete('/api/me/consentimento', async (req) => { const a = auth(req); retirarConsentimento(db, bus, a.workspaceId, a.userId); return estadoDpdp(db, a.workspaceId, a.userId); });
  app.get('/api/me/representante', async (req) => { const a = auth(req); return { representante: lerRepresentante(db, a.userId) }; });
  app.put('/api/me/representante', {
    schema: { body: { type: 'object', additionalProperties: false, required: ['nome', 'contato'], properties: { nome: S.str(120, 2), contato: S.str(200, 5), relacao: S.str(80) } } },
  }, async (req) => { const a = auth(req); return { representante: nomearRepresentante(db, bus, a.workspaceId, a.userId, req.body as { nome: string; contato: string; relacao?: string }) }; });
  app.delete('/api/me/representante', async (req) => { const a = auth(req); removerRepresentante(db, bus, a.workspaceId, a.userId); return { representante: null }; });

  // Minha conta: nome de exibição e foto de perfil (imagem pequena, só PNG/JPEG/WebP)
  app.patch('/api/me', {
    schema: { body: { type: 'object', additionalProperties: false, required: ['displayName'], properties: { displayName: S.str(60, 1) } } },
  }, async (req) => {
    const a = auth(req);
    const nome = (req.body as { displayName: string }).displayName.trim().replace(/\s+/g, ' ');
    if (!nome) throw new HttpError(400, 'displayName', 'o nome não pode ficar vazio');
    db.run('UPDATE users SET display_name = ? WHERE id = ?', nome, a.userId);
    return { displayName: nome };
  });
  app.put('/api/me/avatar', {
    bodyLimit: 400_000,
    schema: { body: { type: 'object', additionalProperties: false, required: ['image'], properties: {
      image: { type: 'string', maxLength: 300_000, pattern: '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$' } } } },
  }, async (req) => {
    db.run('UPDATE users SET avatar = ? WHERE id = ?', (req.body as { image: string }).image, auth(req).userId);
    return { ok: true };
  });
  app.delete('/api/me/avatar', async (req) => {
    db.run('UPDATE users SET avatar = NULL WHERE id = ?', auth(req).userId);
    return { ok: true };
  });

  // Preferências da pessoa: dicas (ligar, dispensar, trazer de volta) e tour inicial
  app.put('/api/me/prefs', {
    schema: { body: { type: 'object', additionalProperties: false, properties: {
      tips: { type: 'boolean' }, tourDone: { type: 'boolean' }, resetTips: { type: 'boolean' }, updateNotice: { type: 'boolean' },
      cityCalm: { type: 'boolean' }, musicVolume: { type: 'number', minimum: 0, maximum: 1 }, musicShuffle: { type: 'boolean' }, cityBarCollapsed: { type: 'boolean' },
      lang: { type: 'string', enum: [...IDIOMAS] },
      // rc.50 (item 8): os atalhos da pessoa (o conjunto, desligar todos e os trocados)
      atalhos: { type: 'object', additionalProperties: false, properties: { conjunto: { enum: ['padrao', 'minimo', 'lista'] }, desligados: { type: 'boolean' },
        meus: { type: 'object', maxProperties: 300, additionalProperties: { anyOf: [S.str(40, 1), { type: 'null' }] } } } },
      dismiss: { type: 'array', maxItems: 20, items: S.str(60, 1) } } } },
  }, async (req) => {
    const a = auth(req);
    return writePrefs(db, a.workspaceId, a.userId, req.body as { tips?: boolean; tourDone?: boolean; resetTips?: boolean; updateNotice?: boolean; cityCalm?: boolean; musicVolume?: number; musicShuffle?: boolean; cityBarCollapsed?: boolean; lang?: Idioma; dismiss?: string[]; atalhos?: Atalhos });
  });

  // Boas-vindas: como a pessoa vai usar e em que área trabalha definem a equipe de partida (tudo editável depois)
  app.get('/api/onboarding', async (req) => {
    const a = auth(req);
    return { state: onboardingState(db, a.workspaceId), choice: onboardingChoice(db, a.workspaceId), ...onboardingOptions(),
      presets: PRESETS.map((p) => ({ key: p.key, title: p.title, summary: p.summary, size: p.agents.length, sectors: Object.values(p.sectors).map(([n]) => n) })) };
  });
  app.post('/api/onboarding', {
    schema: { body: { type: 'object', additionalProperties: false, required: ['use', 'niche'], properties: {
      use: { enum: USES.map((u) => u.key) }, niche: { enum: NICHES.map((n) => n.key) },
      nicheOther: S.str(60), company: S.str(60), goal: S.str(300), aiConnected: { type: 'boolean' } } } },
  }, async (req) => {
    const a = owner(req);
    return applyOnboarding(db, bus, a.workspaceId, a.userId, req.body as { use: string; niche: string; nicheOther?: string; company?: string; goal?: string; aiConnected?: boolean });
  });
  app.post('/api/onboarding/skip', async (req) => {
    const a = owner(req);
    skipOnboarding(db, bus, a.workspaceId, a.userId);
    return { ok: true };
  });

  // a recuperação pela senha do Ergon World: o módulo do World preenche (ele registra depois destas rotas)
  const worldRecovery: WorldRecoveryHooks = {};
  const sec = { cfg, db, bus, vault, setCookie, auth, owner, admin, world: worldRecovery, people: { keys: personKeys, owners, opened: personOpened, sealed: personSealed } };
  const secApi = registerSecurityRoutes(app, sec);
  registerTeamsAppRoutes(app, { teamsApp, owner, admin, member: auth, verify: secApi.verify });
  registerPeopleRoutes(app, { ...sec, upkeep: personOpened, routines, removeMotor: async (u) => { await teamsApp.pessoaRemovida(u).catch(() => undefined); canais.pessoaRemovida(u); await motors.remove(u); } });

  app.post('/api/session/workspace', {
    schema: { body: { type: 'object', additionalProperties: false, required: ['workspaceId'], properties: { workspaceId: S.id('ws') } } },
  }, async (req) => {
    switchWorkspace(db, auth(req), (req.body as { workspaceId: string }).workspaceId);
    return { ok: true };
  });
  // Workspaces da pessoa: visão geral, criar (já entra nele) e renomear
  app.get('/api/workspaces', async (req) => { const a = auth(req); return listWorkspaces(db, a.userId, a.workspaceId); });
  app.post('/api/workspaces', {
    schema: { body: { type: 'object', additionalProperties: false, required: ['name'], properties: { name: S.str(60) } } },
  }, async (req, reply) => {
    const a = auth(req);
    const ws = createOwnWorkspace(db, personKeys(), a.userId, (req.body as { name: string }).name, cfg.slotsPerFloor);
    owners.forget();
    upkeep(ws);
    switchWorkspace(db, a, ws);
    audit(db, bus, { workspaceId: ws, actorType: 'user', actorId: a.userId, action: 'workspace.create', result: 'workspace criado' });
    return reply.code(201).send({ workspaceId: ws });
  });
  app.patch('/api/workspaces/:id', {
    schema: { params: { type: 'object', required: ['id'], properties: { id: S.id('ws') } },
      body: { type: 'object', additionalProperties: false, required: ['name'], properties: { name: S.str(60) } } },
  }, async (req) => {
    const a = auth(req);
    const id = (req.params as { id: string }).id;
    const name = renameWorkspace(db, a.userId, id, (req.body as { name: string }).name);
    audit(db, bus, { workspaceId: id, actorType: 'user', actorId: a.userId, action: 'workspace.rename', result: 'nome do workspace alterado' });
    return { name };
  });
  app.delete('/api/workspaces/:id', {
    schema: { params: { type: 'object', required: ['id'], properties: { id: S.id('ws') } },
      body: { type: 'object', additionalProperties: false, required: ['confirmName'], properties: { confirmName: S.str(60, 1) } } },
  }, async (req) => {
    const a = auth(req);
    const wsId = (req.params as { id: string }).id;
    // conta que outro workspace usa emprestada fica com ele: só depois das conferências da exclusão, logo antes de este sumir
    const r = deleteWorkspace(db, cfg, a.userId, wsId, (req.body as { confirmName: string }).confirmName, () => integrations.promoverTudo(wsId));
    owners.forget();
    // os perfis dos agentes dele saem do motor (antes ficavam, e o motor os carregava a cada reinício)
    void perfis.podar(workspacesDoMotor(r.next), true).catch(() => undefined);
    audit(db, bus, { workspaceId: r.next, actorType: 'user', actorId: a.userId, action: 'workspace.delete', evidence: { name: r.name }, result: 'workspace excluído (dados, arquivos e chave)' });
    return { ok: true, workspaceId: r.next };
  });

  // Estado geral (snapshot para a interface) -----------------------------------------------------
  // perfil completo (instruções, ferramentas, modelo, voz): só pelo id (GET /api/agents/:id) ou por páginas (GET
  // /api/agents). O /api/state não traz a equipe: a cidade vem de /api/city/*, as listas de /api/team/* e cada tela
  // recebe os nomes que cita dentro da própria resposta (docs/CIDADE_REGIOES.md).
  type AgentAfter = [status: string, building: string, level: number, createdAt: string, rowid: number];
  const fullAgents = (workspaceId: string, userId: string, o: { agentId?: string; after?: AgentAfter | null; limit?: number } = {}): Array<Record<string, unknown>> => {
    const where = ['a.workspace_id = ?']; const args: Array<string | number> = [workspaceId];
    if (o.agentId) { where.push('a.id = ?'); args.push(o.agentId); }
    if (o.after) { where.push('(a.status, f.building_id, f.level, a.created_at, a.rowid) > (?, ?, ?, ?, ?)'); args.push(...o.after); }
    const agents = db.all(
      `SELECT a.id, a.name, a.role, a.color, a.status, a.demo, a.floor_id, f.level AS floor_level, f.building_id, p.key AS profile, p.name AS sector_name,
              a.char_key, a.bio, a.skills, a.tools, a.model_hint, a.model, a.provider, a.hermes_skills, a.charter, a.deactivation_note, a.coordinator, a.look_seed,
              ${runStatusOf('a.id')} AS run_status, ${lastOutcomeOf('a.id')} AS last_outcome, a.created_at AS _created, a.rowid AS _rid
         FROM agents a JOIN floors f ON f.id = a.floor_id JOIN profiles p ON p.id = a.profile_id
        WHERE ${where.join(' AND ')} ORDER BY a.status, f.building_id, f.level, a.created_at, a.rowid ${o.limit ? 'LIMIT ?' : ''}`, ...args, ...(o.limit ? [o.limit] : []));
    const channels = integrations.connectedChannels(workspaceId);
    const parse = (v: unknown): string[] => { try { const x = JSON.parse(String(v ?? '[]')); return Array.isArray(x) ? x.map(String) : []; } catch { return []; } };
    for (const ag of agents as Array<Record<string, unknown>>) {
      // a voz do colega para esta pessoa (a escolha dela ou o padrão do agente)
      ag.personality = personalityOf(db, workspaceId, String(ag.id), userId);
      ag.skills = parse(ag.skills);
      ag.hermes_skills = parse(ag.hermes_skills);
      ag.tools = parse(ag.tools).map((t) => TOOLS[t]).filter(Boolean).map((t) => toolStatus(t, { channels, workspaceId }));
    }
    return agents as Array<Record<string, unknown>>;
  };
  /** a posição de um perfil na ordem de antes (cursor de GET /api/agents), tirada da resposta */
  const afterOf = (ag: Record<string, unknown>): AgentAfter => [String(ag.status), String(ag.building_id), Number(ag.floor_level), String(ag._created), Number(ag._rid)];
  const profileOut = ({ _created: _c, _rid: _r, ...ag }: Record<string, unknown>) => ag;

  app.get('/api/state', async (req) => {
    const a = auth(req);
    const ws = db.get<{ id: string; name: string; demo_data: number }>('SELECT id, name, demo_data FROM workspaces WHERE id = ?', a.workspaceId);
    const counts = db.get<{ running: number; queued: number; waiting: number; processes: number }>(
      `SELECT SUM(status = 'running') AS running, SUM(status = 'queued') AS queued, SUM(status = 'waiting_user') AS waiting,
              SUM(status = 'running' AND ${PROCESS_SQL}) AS processes
         FROM runs WHERE workspace_id = ? AND status IN ('running', 'queued', 'waiting_user')`, a.workspaceId);
    return {
      // a equipe sem a lista: totais, o Coordenador, quem revisa e os primeiros nomes (dicas e exemplos da Ajuda)
      workspace: ws, capacity: capacityTotals(db, a.workspaceId, cfg.maxFloors), team: teamInfo(db, a.workspaceId),
      // processos (cards, rotinas, revisões) seguem o limite; conversas não entram nele
      runs: { running: Number(counts?.running ?? 0), queued: Number(counts?.queued ?? 0), waiting: Number(counts?.waiting ?? 0),
        processes: Number(counts?.processes ?? 0), limit: executor.processLimit(a.workspaceId), daily: executor.dailyLimit(a.workspaceId), cardsWaiting: teamwork.queue(a.workspaceId).length },
      // o mesmo que a lista de "aguardando você" (propostas, cards esperando você, perguntas, vínculos e regras)
      decisionsPending: pendingCount(db, a.workspaceId) + salas.contarAvisos(a.workspaceId, a.userId),
      executor: { mode: executor.mode, label: executor.mode === 'real' ? 'modelo de IA real' : 'SIMULAÇÃO — sem modelo de IA' },
      sectors: listSectors(db, a.workspaceId).map(({ instructions: _i, ...s }) => s),
      teamAutorun: teamwork.autorun(a.workspaceId),
      teamInitiative: initiative.enabled(a.workspaceId),
      ...(() => {
        // o que vale de fato no motor deste workspace (a escolha mais recente entre os workspaces dele) e se já chegou lá
        const ids = workspacesDoMotor(a.workspaceId);
        const p = passosDaEquipe(db, ids);
        const c = compactacaoDaEquipe(db, ids);
        return { teamMaxTurns: p.valor, teamMaxTurnsPendente: p.pendente, teamMaxTurnsOutros: ids.filter((w) => w !== a.workspaceId).length,
          teamCompactacao: c.ligada, teamCompactacaoPendente: c.pendente, teamCompactacaoAtualizacao: c.atualizacao,
          // rc.27: a equipe em pausa (nenhum trabalho novo começa) — a barra de cima e a Cidade mostram
          teamPausa: pausaDaEquipe(db, ids) };
      })(),
      // ajudantes temporários (rc.27) e quantos agentes já trabalham no próprio perfil (memória, competências e conversas dele)
      teamAjudantes: ajudantesDo(db, a.workspaceId), teamPerfis: perfis.situacao(a.workspaceId),
      themed: themedCharacters(db, a.workspaceId).length + themedSectors(db, a.workspaceId).length,
      serverTime: now(),
    };
  });

  // Ambiente operacional: leitura do trabalho da equipe para a cidade (services/ambient.ts). Só lê; as ações seguem
  // pelas rotas de sempre (card, fila, resposta, parar/cancelar).
  app.get('/api/ambient/operations', {
    schema: { querystring: { type: 'object', additionalProperties: false, properties: {
      category: { enum: [...AMBIENT_CATEGORIES] }, offset: { type: 'string', pattern: '^[0-9]{1,6}$' }, limit: { type: 'string', pattern: '^([1-9][0-9]?|1[0-9]{2}|200)$' } } } },
  }, async (req) => {
    const a = auth(req);
    const q = req.query as { category?: AmbientCategory; offset?: string; limit?: string };
    return readAmbient(db, { workspaceId: a.workspaceId, viewer: a.userId, limit: executor.processLimit(a.workspaceId), autorun: teamwork.autorun(a.workspaceId),
      mode: executor.mode === 'real' ? 'real' : 'simulated', ...(q.category ? { page: { category: q.category, offset: Number(q.offset ?? 0), limit: Number(q.limit ?? 50) } } : {}) });
  });

  // Cidade por região (services/city.ts): a cidade inteira sem agentes e os moradores por partes, com vaga e casa
  const cityList = (n: number, prefix: string) => ({ type: 'string', pattern: `^${prefix}_[a-f0-9]{32}(,${prefix}_[a-f0-9]{32}){0,${n - 1}}$` });
  app.get('/api/city/overview', async (req) => cityOverview(db, auth(req).workspaceId));
  // Cidade Viva: o que cada agente está fazendo de verdade (etiquetas "#92"), só do workspace da sessão
  app.get('/api/city/activity', async (req) => ({ tags: cityActivity(db, auth(req).workspaceId) }));
  // Alexandre Magno na cidade deste workspace (ligado por padrão; desligar só o esconde aqui)
  app.get('/api/city/settings', async (req) => ({ npc: getSetting(db, auth(req).workspaceId, 'city.npc') !== '0' }));
  app.put('/api/city/settings', {
    schema: { body: { type: 'object', additionalProperties: false, required: ['npc'], properties: { npc: { type: 'boolean' } } } },
  }, async (req) => {
    const a = owner(req);
    const on = (req.body as { npc: boolean }).npc;
    setSetting(db, a.workspaceId, 'city.npc', on ? '1' : '0');
    audit(db, bus, { workspaceId: a.workspaceId, actorType: 'user', actorId: a.userId, action: 'city.npc', evidence: { npc: on }, result: on ? 'Alexandre Magno à mostra na cidade' : 'Alexandre Magno oculto na cidade' });
    bus.publish(a.workspaceId, 'city.changed', {});
    return { npc: on };
  });
  app.get('/api/city/agents', { schema: { querystring: { type: 'object', additionalProperties: false, properties: {
    all: { enum: ['1'] }, cursor: { type: 'string', pattern: '^[A-Za-z0-9_-]{1,400}$' },
    f: cityList(CITY_LIMITS.floors, 'flr'), b: cityList(CITY_LIMITS.buildings, 'bld'), per: { type: 'string', pattern: '^([1-9]|[1-4][0-9]|50)$' },
    ids: cityList(CITY_LIMITS.ids, 'agt') } } } }, async (req) => {
    const a = auth(req);
    const q = req.query as { all?: '1'; cursor?: string; f?: string; b?: string; per?: string; ids?: string };
    const modes = [q.all, q.f, q.b, q.ids].filter((x) => x !== undefined).length;
    if (modes !== 1) throw new HttpError(400, 'mode', 'escolha um modo: all=1, f (andares), b (construções) ou ids (agentes)');
    if (q.cursor && !q.all) throw new HttpError(400, 'cursor', 'cursor só com all=1');
    if (q.per && !q.b) throw new HttpError(400, 'per', 'per só com b (construções)');
    return cityAgents(db, a.workspaceId, q.f ? { mode: 'floors', floors: idList(q.f) } : q.b ? { mode: 'buildings', buildings: idList(q.b), ...(q.per ? { per: Number(q.per) } : {}) }
      : q.ids ? { mode: 'ids', ids: idList(q.ids) } : { mode: 'all', cursor: q.cursor });
  });

  // Agentes e capacidade -------------------------------------------------------------------------
  app.get('/api/capacity', async (req) => capacityInfo(db, auth(req).workspaceId, cfg.maxFloors));

  const sectorKey = { type: 'string', pattern: '^[a-z][a-z0-9_-]{1,30}$' };
  const modelId = { anyOf: [{ type: 'string', pattern: '^[\\w./:@+-]{1,160}$' }, { type: 'null' }] };
  const providerId = { type: 'string', pattern: '^[a-z0-9][a-z0-9_.-]{0,40}$' };

  app.get('/api/sectors', async (req) => listSectors(db, auth(req).workspaceId));
  // setor novo direto na Equipe (as instruções e ferramentas de partida são as da Central; dá para ajustar depois)
  app.post('/api/sectors', { schema: { body: { type: 'object', additionalProperties: false, required: ['name'], properties: { name: S.str(60, 1), description: S.str(300) } } } }, async (req, reply) => {
    const a = owner(req);
    const s = createSector(db, bus, a.workspaceId, { type: 'user', id: a.userId }, req.body as { name: string; description?: string });
    return reply.status(201).send({ key: s.key, name: s.name });
  });

  // Equipe por partes: totais no banco, páginas leves com cursor, perfil completo só ao abrir (services/team-query.ts)
  const cursorQ = { type: 'string', pattern: '^[A-Za-z0-9_-]{1,400}$' };
  const limitQ = { type: 'string', pattern: '^[0-9]{1,3}$' };
  const searchQ = { type: 'string', maxLength: 80 };
  app.get('/api/team/summary', async (req) => {
    const a = auth(req);
    return { ...teamSummary(db, a.workspaceId), themed: themedCharacters(db, a.workspaceId).length + themedSectors(db, a.workspaceId).length, autoGrow: limits.autoGrow };
  });
  app.get('/api/team/agents', { schema: { querystring: { type: 'object', additionalProperties: false, properties: {
    q: searchQ, sector: sectorKey, structure: S.id('bld'), status: { enum: ['active', 'archived', 'all'] }, cursor: cursorQ, limit: limitQ } } } }, async (req) => {
    const q = req.query as { q?: string; sector?: string; structure?: string; status?: 'active' | 'archived' | 'all'; cursor?: string; limit?: string };
    return listTeamAgents(db, auth(req).workspaceId, { ...q, limit: q.limit ? Number(q.limit) : undefined });
  });
  // a cor de cada agente (borda do avatar em todas as telas, realce na revisão): distinta dentro da equipe
  app.get('/api/team/cores', async (req) => {
    const ws = auth(req).workspaceId;
    const nomes = new Map(db.all<{ id: string; name: string }>('SELECT id, name FROM agents WHERE workspace_id = ?', ws).map((a) => [a.id, a.name]));
    return { cores: [...coresDaEquipe(db, ws)].map(([id, c]) => ({ id, nome: nomes.get(id) ?? '', claro: c.claro, escuro: c.escuro })) };
  });
  app.get('/api/team/agents/:id', { schema: { params: idParams('agt') } }, async (req) => {
    const r = teamAgent(db, auth(req).workspaceId, (req.params as { id: string }).id);
    if (!r) throw notFound('agente');
    return r;
  });
  app.get('/api/team/sectors', { schema: { querystring: { type: 'object', additionalProperties: false, properties: {
    q: searchQ, cursor: cursorQ, limit: limitQ, sample: { enum: ['0', '1'] } } } } }, async (req) => {
    const q = req.query as { q?: string; cursor?: string; limit?: string; sample?: string };
    return listTeamSectors(db, auth(req).workspaceId, { q: q.q, cursor: q.cursor, limit: q.limit ? Number(q.limit) : undefined, sample: q.sample !== '0' });
  });
  app.get('/api/team/structures', { schema: { querystring: { type: 'object', additionalProperties: false, properties: {
    q: searchQ, cursor: cursorQ, limit: limitQ, free: { enum: ['0', '1'] }, sample: { enum: ['0', '1'] } } } } }, async (req) => {
    const q = req.query as { q?: string; cursor?: string; limit?: string; free?: string; sample?: string };
    return listTeamStructures(db, auth(req).workspaceId, cfg.maxFloors, { q: q.q, cursor: q.cursor, limit: q.limit ? Number(q.limit) : undefined, free: q.free === '1', sample: q.sample !== '0' });
  });
  // organização assistida: sugestão por regra local (sem IA), aplicada só pela pessoa, numa transação só
  app.get('/api/team/distribution', async (req) => suggestDistribution(db, auth(req).workspaceId));
  app.post('/api/team/distribution/apply', { schema: { body: { type: 'object', additionalProperties: false, required: ['planId'], properties: { planId: { type: 'string', pattern: '^[a-f0-9]{32}$' } } } } }, async (req) => {
    const a = owner(req);
    return applyDistribution(db, bus, a.workspaceId, a.userId, (req.body as { planId: string }).planId);
  });
  app.post('/api/team/distribution/undo/:id', { schema: { params: idParams('aud') } }, async (req) => {
    const a = owner(req);
    return undoDistribution(db, bus, a.workspaceId, a.userId, (req.params as { id: string }).id);
  });
  // perfil completo pelo id (instruções, ferramentas, modelo, voz e o efeito escolhido)
  app.get('/api/agents/:id', { schema: { params: idParams('agt') } }, async (req) => {
    const a = auth(req); const agentId = (req.params as { id: string }).id;
    const r = fullAgents(a.workspaceId, a.userId, { agentId })[0];
    if (!r) throw notFound('agente');
    // hermesPerfil (rc.27): o perfil do agente no motor, quando já está pronto (os modelos por tarefa da janela do agente valem
    // nele); null = ainda sem perfil, as escolhas valem para a equipe da pessoa
    return { ...profileOut(r), fx: agentFxChoice(db, a.workspaceId, agentId), hermesPerfil: perfis.perfilPronto(a.workspaceId, agentId)?.nome ?? null };
  });
  // perfis completos por páginas (até 100), na ordem de antes (ativos e desativados): compatibilidade e testes
  app.get('/api/agents', { schema: { querystring: { type: 'object', additionalProperties: false, properties: { cursor: cursorQ, limit: limitQ } } } }, async (req) => {
    const a = auth(req); const q = req.query as { cursor?: string; limit?: string };
    const after = decodeCursor(q.cursor, 5);
    if (after && (typeof after[0] !== 'string' || typeof after[1] !== 'string' || !Number.isInteger(after[2]) || typeof after[3] !== 'string' || !Number.isInteger(after[4]))) {
      throw new HttpError(400, 'cursor', 'cursor inválido: recomece a lista');
    }
    const limit = pageLimit(q.limit ? Number(q.limit) : undefined);
    const rows = fullAgents(a.workspaceId, a.userId, { after: after as AgentAfter | null, limit: limit + 1 });
    const more = rows.length > limit; const items = rows.slice(0, limit); const last = items.at(-1);
    const total = Number(db.get<{ n: number }>('SELECT COUNT(*) AS n FROM agents a JOIN floors f ON f.id = a.floor_id JOIN profiles p ON p.id = a.profile_id WHERE a.workspace_id = ?', a.workspaceId)?.n ?? 0);
    return { items: items.map(profileOut), total, next: more && last ? encodeCursor(afterOf(last)) : null };
  });
  // mover: arrastar, "Mover para…" e Desfazer usam esta operação (o servidor confere capacidade, permissão e conflito)
  const placeQ = { type: 'object', additionalProperties: false, properties: { sectorKey, structureId: S.id('bld') } };
  app.post('/api/agents/:id/move', { schema: { params: idParams('agt'), body: { type: 'object', additionalProperties: false, properties: {
    sectorKey, structureId: S.id('bld'), addFloor: { type: 'boolean' }, expect: placeQ } } } }, async (req) => {
    const a = owner(req);
    return moveAgent(db, bus, a.workspaceId, a.userId, (req.params as { id: string }).id, req.body as Parameters<typeof moveAgent>[5], cfg.maxFloors);
  });
  const fxChoiceSchema = { type: 'object', additionalProperties: false, required: ['mode'], properties: {
    mode: { enum: ['inherit', 'off', 'custom'] }, option: { type: 'string', pattern: '^pkg_[a-f0-9]{32}:[0-9]{1,2}$' } } };
  // rc.50 (item 7): busca de agentes para escolher quem executa (nome, função ou setor); escala para equipes de mil agentes
  app.get('/api/agentes/busca', { schema: { querystring: { type: 'object', additionalProperties: false, required: ['q'], properties: { q: S.str(80, 1) } } } }, async (req) => {
    const a = auth(req); const q = `%${(req.query as { q: string }).q.trim().replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
    return db.all<{ id: string; name: string; role: string | null; sector_name: string | null }>(
      `SELECT g.id, g.name, g.role, s.name AS sector_name FROM agents g LEFT JOIN profiles s ON s.id = g.profile_id
        WHERE g.workspace_id = ? AND g.status = 'active' AND (g.name LIKE ? ESCAPE '\\' OR COALESCE(g.role, '') LIKE ? ESCAPE '\\' OR COALESCE(s.name, '') LIKE ? ESCAPE '\\')
        ORDER BY g.name LIMIT 20`, a.workspaceId, q, q, q);
  });
  app.get('/api/agents/:id/fx', { schema: { params: idParams('agt') } }, async (req) => agentFxChoice(db, auth(req).workspaceId, (req.params as { id: string }).id));
  app.put('/api/agents/:id/fx', { schema: { params: idParams('agt'), body: fxChoiceSchema } }, async (req) => {
    const a = owner(req); const agentId = (req.params as { id: string }).id; const b = req.body as { mode: 'inherit' | 'off' | 'custom'; option?: string };
    if (b.mode === 'custom' && !b.option) throw new HttpError(400, 'option', 'escolha um efeito');
    db.tx(() => {
      setAgentFx(db, a.workspaceId, agentId, (b.mode === 'custom' ? { mode: 'custom', option: b.option! } : { mode: b.mode }) as FxChoice);
      audit(db, null, { workspaceId: a.workspaceId, actorType: 'user', actorId: a.userId, action: 'agent.fx', targetType: 'agent', targetId: agentId, evidence: b, result: b.mode === 'inherit' ? 'efeito: padrão da cidade' : b.mode === 'off' ? 'efeito: nenhum' : 'efeito pessoal escolhido' });
    });
    bus.publish(a.workspaceId, 'agents.changed', { id: agentId });
    bus.publish(a.workspaceId, 'city.changed', {});
    return agentFxChoice(db, a.workspaceId, agentId);
  });

  app.post('/api/agents', {
    schema: { body: { type: 'object', additionalProperties: false, required: ['name', 'role'], properties: {
      name: S.str(40, 1), role: S.str(80, 1), sectorKey: { anyOf: [{ const: 'auto' }, sectorKey] }, profileKey: sectorKey,
      structureId: S.id('bld'), floorId: S.id('flr'), color: S.str(7), charter: S.str(4000), skills: strList(12, 80), tools: strList(60, 30),
      hermesSkills: strList(200, 80), model: modelId, provider: providerId,
      lookSeed: { type: 'integer', minimum: 1, maximum: 2147483647 }, fx: fxChoiceSchema } } },
  }, async (req, reply) => {
    const a = owner(req);
    const b = req.body as Parameters<typeof createAgent>[4];
    if (b.fx?.mode === 'custom' && !(b.fx as { option?: string }).option) throw new HttpError(400, 'option', 'escolha um efeito');
    if (b.model && b.provider) await aiOf(a.workspaceId).assertModel(b.provider, b.model);
    return reply.status(201).send(createAgent(db, bus, a.workspaceId, a.userId, b, limits));
  });

  app.patch('/api/agents/:id', {
    schema: { params: idParams('agt'), body: { type: 'object', additionalProperties: false, minProperties: 1, properties: {
      name: S.str(40, 1), role: S.str(80, 1), sectorKey, charter: S.str(4000), skills: strList(12, 80), tools: strList(60, 30), bio: S.str(600),
      hermesSkills: strList(200, 80), model: modelId, provider: providerId, color: S.str(7), structureId: S.id('bld'),
      lookSeed: { anyOf: [{ type: 'integer', minimum: 1, maximum: 2147483647 }, { type: 'null' }] } } } },
  }, async (req) => {
    const a = owner(req);
    const b = req.body as Parameters<typeof updateAgent>[5];
    // dar a um agente uma ferramenta que executa código pede a senha (confirmação de identidade recente). rc.51 (Livre
    // ampliado): o coordenador, no Livre, a pedido da pessoa e sem conteúdo de fora no trabalho, dá sem ela (gestao.ts:
    // aviso na conversa e Ctrl+Z); o controle do computador nunca passa por esse caminho (pede a senha e o prazo dela)
    if (b.tools?.length) {
      const held = JSON.parse(db.get<{ tools: string | null }>('SELECT tools FROM agents WHERE id = ? AND workspace_id = ?', (req.params as { id: string }).id, a.workspaceId)?.tools ?? '[]') as string[];
      if (a.ferramentasPeloCoordenador && b.tools.includes('computador') && !held.includes('computador')) throw new HttpError(403, 'computador', 'O controle do computador só se liga pela pessoa, com a senha.');
      if (b.tools.some((t) => TOOLS[t]?.guarded && !held.includes(t)) && !a.ferramentasPeloCoordenador) requireRecentAuth(a);
    }
    if (b.model && !b.provider) throw new HttpError(400, 'provider', 'informe a conta do modelo');
    if (b.model && b.provider) await aiOf(a.workspaceId).assertModel(b.provider, b.model);
    updateAgent(db, bus, a.workspaceId, a.userId, (req.params as { id: string }).id, b);
    return { ok: true };
  });

  // Desativar (antes "arquivar"): a coordenação redistribui tarefas abertas e ferramentas exclusivas
  app.post('/api/agents/:id/deactivate', { schema: { params: idParams('agt') } }, async (req) => {
    const a = owner(req);
    return { ok: true, ...archiveAgent(db, bus, a.workspaceId, a.userId, (req.params as { id: string }).id) };
  });

  // Janela do agente: o que ele fez (execuções com modelo e tokens) e com que tarefas está
  app.get('/api/agents/:id/activity', { schema: { params: idParams('agt') } }, async (req) => {
    const a = auth(req);
    const agentId = (req.params as { id: string }).id;
    if (!db.get('SELECT 1 AS x FROM agents WHERE id = ? AND workspace_id = ?', agentId, a.workspaceId)) throw notFound('agente');
    // o card e a conversa de cada execução: a linha abre o que ela fez (a conversa, só a de quem pergunta)
    const runs = db.all(`SELECT r.id, r.kind, r.status, r.mode, r.model, r.tokens_in, r.tokens_out, r.cost_usd, r.created_at, r.finished_at, r.error, r.task_id,
        ${OWN_CONVERSATION} AS conversation_id FROM runs r
      WHERE r.agent_id = ? AND r.workspace_id = ? ORDER BY r.created_at DESC LIMIT 20`, a.userId, agentId, a.workspaceId);
    const tasks = db.all(`SELECT t.id, t.number, t.title, t.completed, c.name AS column_name, c.system_key AS column_key FROM tasks t JOIN columns c ON c.id = t.column_id
      JOIN boards b ON b.id = t.board_id WHERE t.agent_id = ? AND t.workspace_id = ? AND t.archived = 0 AND b.audience = 'team' ORDER BY t.completed, t.number DESC LIMIT 30`, agentId, a.workspaceId);
    const totals = db.get(`SELECT COUNT(*) AS runs, SUM(tokens_in) AS tokens_in, SUM(tokens_out) AS tokens_out FROM runs WHERE agent_id = ? AND workspace_id = ? AND mode = 'real'`, agentId, a.workspaceId);
    return { runs, tasks, totals };
  });

  // Escrever com a coordenação: Aristóteles redige instruções, métodos e ferramentas de um agente novo
  app.post('/api/agents/draft', {
    schema: { body: { type: 'object', additionalProperties: false, required: ['name', 'role', 'requestId'], properties: {
      name: S.str(40, 1), role: S.str(80, 1), sectorKey: { anyOf: [{ const: 'auto' }, sectorKey] }, requestId: { type: 'string', pattern: '^[A-Za-z0-9-]{8,64}$' } } } },
  }, async (req, reply) => {
    const a = owner(req);
    const b = req.body as { name: string; role: string; sectorKey?: string; requestId: string };
    // quem coordena, no banco (sem carregar a equipe ativa inteira)
    const coordId = coordinatorFor(db, a.workspaceId);
    if (!coordId) throw new HttpError(409, 'no_coordinator', 'nenhum agente ativo para escrever as instruções');
    const key = !b.sectorKey || b.sectorKey === 'auto' ? autoSector(b.role).key : b.sectorKey;
    const s = sectorByKey(db, a.workspaceId, key);
    const run = executor.enqueue({
      workspaceId: a.workspaceId, agentId: coordId, kind: 'subtask',
      input: draftPrompt({ name: b.name, role: b.role, sector: s.name, sectorDescription: s.description ?? '', tools: Object.values(TOOLS).map((t) => ({ id: t.id, label: t.label })), methods: s.skills }),
      instructions: instructionsFor(db, a.workspaceId, coordId, 'Canal: configuração da equipe. Responda só com o JSON pedido.'),
      idempotencyKey: `draft-${b.requestId}`,
    });
    return reply.status(202).send({ runId: run.id, sectorKey: s.key, mode: run.mode });
  });

  app.get('/api/agents/draft/:id', { schema: { params: idParams('run') } }, async (req) => {
    const r = executor.get(auth(req).workspaceId, (req.params as { id: string }).id);
    if (!r.idempotency_key.startsWith('draft-')) throw notFound('rascunho');
    const done = ['succeeded', 'failed', 'cancelled'].includes(r.status);
    return { status: r.status, mode: r.mode, error: r.error, draft: r.status === 'succeeded' ? parseDraft(r.output) : null, done };
  });

  // tema padrão: os personagens da equipe de partida voltam aos nomes e histórias gregos (funções ficam)
  app.post('/api/team/restore-theme', async (req) => {
    const a = owner(req);
    return restoreDefaultTheme(db, bus, a.workspaceId, a.userId);
  });

  app.post('/api/agents/:id/reactivate', { schema: { params: idParams('agt') } }, async (req) => {
    const a = owner(req);
    reactivateAgent(db, bus, a.workspaceId, a.userId, (req.params as { id: string }).id, null, limits);
    return { ok: true };
  });

  // Configuração de IA (contas, modelo padrão, modelos, skills, ferramentas) -----------------------------------
  app.get('/api/ai/status', async (req) => {
    const a = auth(req);
    const st = await aiOf(a.workspaceId).status();
    // o motor da pessoa (conta nova: ligando por até ~1 min): a tela diz o que está acontecendo e confere de novo
    const dono = owners.of(a.workspaceId);
    // só com motor por pessoa (instalação local com gerente): sem ele, "indisponível" é definitivo, não "ligando"
    const motor = motors.perPerson && dono ? motors.state(dono) : null;
    if (!st.available && motor) motors.ready(a.workspaceId);
    return { ...st, motor };
  });
  app.get('/api/ai/models', {
    schema: { querystring: { type: 'object', additionalProperties: false, properties: { refresh: { enum: ['1', '0'] } } } },
  }, async (req) => aiOf(auth(req).workspaceId).catalog((req.query as { refresh?: string }).refresh === '1'));
  app.post('/api/ai/default-model', {
    schema: { body: { type: 'object', additionalProperties: false, required: ['provider', 'model'], properties: { provider: providerId, model: { type: 'string', pattern: '^[\\w./:@+-]{1,160}$' }, confirm: { type: 'boolean' } } } },
  }, async (req) => {
    const a = owner(req);
    const b = req.body as { provider: string; model: string; confirm?: boolean };
    const r = await aiOf(a.workspaceId).setDefault(b.provider, b.model, !!b.confirm);
    if (r.ok) audit(db, bus, { workspaceId: a.workspaceId, actorType: 'user', actorId: a.userId, action: 'ai.default_model', evidence: { provider: b.provider, model: b.model }, result: 'modelo padrão alterado' });
    return r;
  });
  // Modelos por tarefa: o modelo de cada tarefa de apoio (resumir a conversa, dar nome, ver imagens… todas as que a equipe
  // de IA tiver) e o dos ajudantes temporários. `perfil`: o perfil do agente; sem ele, vale para a equipe da pessoa.
  const perfilId = { type: 'string', pattern: '^[a-z0-9][a-z0-9_-]{0,63}$' };
  const soPerfil = { type: 'object', additionalProperties: false, properties: { perfil: perfilId } };
  // o perfil pedido tem de ser de um agente deste workspace (o motor da pessoa atende vários workspaces dela)
  const perfilDoWs = (ws: string, perfil: string | undefined): string | undefined => {
    if (!perfil) return undefined;
    if (!db.get('SELECT 1 AS x FROM agent_profiles WHERE profile = ? AND workspace_id = ?', perfil, ws)) throw notFound('agente');
    return perfil;
  };
  app.get('/api/ai/task-models', { schema: { querystring: soPerfil } }, async (req) => { const ws = auth(req).workspaceId; return aiOf(ws).taskModels(perfilDoWs(ws, (req.query as { perfil?: string }).perfil)); });
  app.get('/api/ai/task-models/economy', { schema: { querystring: soPerfil } }, async (req) => { const ws = auth(req).workspaceId; return aiOf(ws).economySuggestion(perfilDoWs(ws, (req.query as { perfil?: string }).perfil)); });
  app.put('/api/ai/task-models', {
    schema: { body: { type: 'object', additionalProperties: false, required: ['changes'], properties: {
      perfil: perfilId, confirm: { type: 'boolean' },
      changes: { type: 'array', minItems: 1, maxItems: 60, items: { type: 'object', additionalProperties: false, required: ['task', 'provider', 'model'], properties: {
        task: { type: 'string', pattern: '^[a-z0-9][a-z0-9_.-]{0,63}$' },
        provider: { anyOf: [providerId, { type: 'null' }] }, model: { anyOf: [{ type: 'string', pattern: '^[\\w./:@+-]{1,160}$' }, { type: 'null' }] },
      } } },
    } } },
  }, async (req) => {
    const a = owner(req);
    const b = req.body as { perfil?: string; confirm?: boolean; changes: Array<{ task: string; provider: string | null; model: string | null }> };
    const r = await aiOf(a.workspaceId).setTaskModels(b.changes, !!b.confirm, perfilDoWs(a.workspaceId, b.perfil));
    const feitas = b.changes.filter((c) => r.applied.includes(c.task));
    if (feitas.length) audit(db, bus, { workspaceId: a.workspaceId, actorType: 'user', actorId: a.userId, action: 'ai.task_models', evidence: { perfil: b.perfil ?? null, changes: feitas }, result: 'modelos por tarefa alterados' });
    return r;
  });
  app.post('/api/ai/accounts/:provider/login', {
    schema: { params: { type: 'object', required: ['provider'], properties: { provider: { enum: ['nous', 'openai-codex'] } } } },
  }, async (req) => {
    const a = owner(req);
    const r = await aiOf(a.workspaceId).startLogin(a.workspaceId, (req.params as { provider: string }).provider);
    audit(db, bus, { workspaceId: a.workspaceId, actorType: 'user', actorId: a.userId, action: 'ai.login_start', evidence: { provider: r.provider }, result: 'código de acesso gerado' });
    return r;
  });
  const sid = { type: 'object', required: ['sid'], properties: { sid: { type: 'string', pattern: '^[A-Za-z0-9_-]{1,128}$' } } };
  app.get('/api/ai/logins/:sid', { schema: { params: sid } }, async (req) => {
    const a = owner(req);
    const r = await aiOf(a.workspaceId).pollLogin(a.workspaceId, (req.params as { sid: string }).sid);
    if (r.status === 'approved') audit(db, bus, { workspaceId: a.workspaceId, actorType: 'user', actorId: a.userId, action: 'ai.login', result: 'conta de IA conectada' });
    return r;
  });
  app.delete('/api/ai/logins/:sid', { schema: { params: sid } }, async (req) => {
    const a = owner(req);
    await aiOf(a.workspaceId).cancelLogin(a.workspaceId, (req.params as { sid: string }).sid);
    return { ok: true };
  });
  app.delete('/api/ai/accounts/:provider', {
    schema: { params: { type: 'object', required: ['provider'], properties: { provider: { enum: ['nous', 'openai-codex'] } } } },
  }, async (req) => {
    const a = owner(req);
    const p = (req.params as { provider: string }).provider;
    await aiOf(a.workspaceId).disconnect(p);
    audit(db, bus, { workspaceId: a.workspaceId, actorType: 'user', actorId: a.userId, action: 'ai.disconnect', evidence: { provider: p }, result: 'conta de IA desconectada' });
    return { ok: true };
  });
  // Chave própria (BYOK): a chave vai direto para o motor (que confere no provedor); não fica no banco nem no registro
  const byokParams = { type: 'object', required: ['provider'], properties: { provider: { type: 'string', pattern: '^[a-z0-9][a-z0-9_.-]{1,40}$' } } };
  app.put('/api/ai/byok/:provider', {
    schema: { params: byokParams, body: { type: 'object', additionalProperties: false, required: ['key'], properties: { key: { type: 'string', minLength: 20, maxLength: 300, pattern: '^\\s*[A-Za-z0-9_.-]+\\s*$' } } } },
  }, async (req) => {
    const a = owner(req);
    const p = (req.params as { provider: string }).provider;
    const r = await aiOf(a.workspaceId).setByok(p, (req.body as { key: string }).key);
    // a chave dos provedores aceitos na nuvem também fica aqui, cifrada no cofre do workspace: o trabalho que vai para o
    // Ergon World continua com o modelo da pessoa (Termos de uso); nunca vai à tela nem ao registro
    saveProviderKey(integrations, a.workspaceId, p, (req.body as { key: string }).key);
    audit(db, bus, { workspaceId: a.workspaceId, actorType: 'user', actorId: a.userId, action: 'ai.byok', evidence: { provider: p, verified: r.verified }, result: 'chave própria conectada' });
    return r;
  });
  // endpoint próprio: "outro" (https na internet), LM Studio ou Ollama (rede local); o motor confere e lista os modelos
  app.post('/api/ai/byok-custom', {
    schema: { body: { type: 'object', additionalProperties: false, required: ['kind', 'baseUrl'], properties: {
      kind: { enum: ['outro', 'lmstudio', 'ollama'] }, name: S.str(40), baseUrl: { type: 'string', minLength: 8, maxLength: 300, pattern: '^https?://\\S+$' },
      key: { type: 'string', maxLength: 400, pattern: '^[A-Za-z0-9_.:+/=-]*$' } } } },
  }, async (req) => {
    const a = owner(req);
    const b = req.body as { kind: 'outro' | 'lmstudio' | 'ollama'; name?: string; baseUrl: string; key?: string };
    const r = await aiOf(a.workspaceId).addByokCustom({ kind: b.kind, name: b.name ?? '', baseUrl: b.baseUrl, ...(b.key ? { key: b.key } : {}) });
    audit(db, bus, { workspaceId: a.workspaceId, actorType: 'user', actorId: a.userId, action: 'ai.byok_custom', evidence: { kind: b.kind, id: r.id, models: r.models }, result: 'endereço próprio de IA conectado' });
    return r;
  });
  app.delete('/api/ai/byok-custom/:id', { schema: { params: { type: 'object', required: ['id'], properties: { id: { type: 'string', pattern: '^byok-[a-z0-9-]{1,40}$' } } } } }, async (req) => {
    const a = owner(req);
    const id = (req.params as { id: string }).id;
    await aiOf(a.workspaceId).removeByokCustom(id);
    audit(db, bus, { workspaceId: a.workspaceId, actorType: 'user', actorId: a.userId, action: 'ai.byok_custom_remove', evidence: { id }, result: 'endereço próprio de IA removido' });
    return { ok: true };
  });
  app.delete('/api/ai/byok/:provider', { schema: { params: byokParams } }, async (req) => {
    const a = owner(req);
    const p = (req.params as { provider: string }).provider;
    await aiOf(a.workspaceId).removeByok(p);
    saveProviderKey(integrations, a.workspaceId, p, null);
    audit(db, bus, { workspaceId: a.workspaceId, actorType: 'user', actorId: a.userId, action: 'ai.byok_remove', evidence: { provider: p }, result: 'chave própria removida' });
    return { ok: true };
  });
  // catálogo com o estado real e quem tem cada ferramenta (quantos e até 3 nomes: sem varrer a equipe na tela)
  app.get('/api/ai/tools', async (req) => {
    const a = auth(req);
    const holders = toolHolders(db, a.workspaceId);
    // escopo 'equipe': os recursos com custo (interruptor da equipe) e as protegidas (acesso total da equipe) não são
    // escolhidos por agente; acessoTotal: o estado do acesso total, que a tela mostra junto delas
    const acessoTotal = acessoTotalDaEquipe(db, a.workspaceId);
    return aiOf(a.workspaceId).tools({ channels: integrations.connectedChannels(a.workspaceId) }).map((t) => ({ ...t, holders: holders.get(t.id) ?? { count: 0, sample: [] },
      ...(COM_CUSTO.includes(t.id) || PROTEGIDAS.includes(t.id) ? { escopo: 'equipe' as const } : {}), ...(PROTEGIDAS.includes(t.id) ? { acessoTotal } : {}) }));
  });
  app.put('/api/ai/tools', {
    schema: { body: { type: 'object', additionalProperties: false, required: ['enabled'], properties: { enabled: strList(40, 30) } } },
  }, async (req) => {
    const a = owner(req);
    const wanted = (req.body as { enabled: string[] }).enabled;
    // ligar uma ferramenta que executa código pede a senha (confirmação de identidade recente)
    const on = new Set(platformToolsets(motorScope(a.workspaceId)).enabled);
    if (wanted.some((t) => TOOLS[t]?.guarded && !on.has(TOOLS[t].toolset ?? ''))) requireRecentAuth(a);
    const enabled = await aiOf(a.workspaceId).setPlatformTools(wanted);
    // a escolha da pessoa sobre cada ferramenta da equipe fica gravada: desligada por ela, o motor não liga de novo sozinho,
    // nem recriado (ausente = ligado; regra do dono, 12/11). Só o que mudou agora é gravado.
    for (const t of Object.values(TOOLS)) {
      if (!(t.safe || t.guarded) || !t.toolset) continue;
      if (on.has(t.toolset) && !wanted.includes(t.id)) setSetting(db, a.workspaceId, `ferramentas.${t.id}`, 'desligado');
      else if (wanted.includes(t.id) && (!on.has(t.toolset) || getSetting(db, a.workspaceId, `ferramentas.${t.id}`) === 'desligado')) setSetting(db, a.workspaceId, `ferramentas.${t.id}`, 'ligado');
    }
    audit(db, bus, { workspaceId: a.workspaceId, actorType: 'user', actorId: a.userId, action: 'ai.tools', evidence: { enabled }, result: 'ferramentas da equipe atualizadas' });
    bus.publish(a.workspaceId, 'agents.changed', {});
    return { enabled };
  });
  /**
   * As ferramentas que executam código (Terminal, Executar código) que vieram da sincronia e NÃO ligaram aqui (só ligam
   * sozinhas na nuvem do próprio dono: services/blueprint.ts). Ligar pede a senha, como ligar pela tela; deixar desligado
   * só esquece o pedido.
   */
  app.get('/api/sync/guardadas', async (req) => ({ itens: guardadasPendentes(db, owner(req).workspaceId).itens }));
  app.post('/api/sync/guardadas', { schema: { body: { type: 'object', additionalProperties: false, required: ['ligar'], properties: { ligar: { type: 'boolean' } } } } }, async (req) => {
    const a = owner(req); const { ligar } = req.body as { ligar: boolean };
    const p = guardadasPendentes(db, a.workspaceId);
    if (ligar && p.itens.length) {
      requireRecentAuth(a);
      if (p.equipe.length) {
        const on = new Set(platformToolsets(motorScope(a.workspaceId)).enabled);
        const wanted = [...new Set([...Object.values(TOOLS).filter((t) => (t.safe || t.guarded) && t.toolset && on.has(t.toolset)).map((t) => t.id), ...p.equipe])];
        // sem o motor agora (desligado, atualizando), a escolha fica gravada e vale na próxima abertura dele
        await aiOf(a.workspaceId).setPlatformTools(wanted).catch((e) => { if ((e as HttpError).status !== 503) throw e; });
        for (const t of p.equipe) setSetting(db, a.workspaceId, `ferramentas.${t}`, 'ligado');
      }
      for (const x of p.agentes) {
        const cur = JSON.parse(db.get<{ tools: string | null }>('SELECT tools FROM agents WHERE id = ? AND workspace_id = ?', x.agentId, a.workspaceId)?.tools ?? '[]') as string[];
        if (!cur.includes(x.tool)) updateAgent(db, bus, a.workspaceId, a.userId, x.agentId, { tools: [...cur, x.tool] });
      }
      audit(db, bus, { workspaceId: a.workspaceId, actorType: 'user', actorId: a.userId, action: 'ai.tools', evidence: { equipe: p.equipe, agentes: p.agentes.length }, result: 'ferramentas que executam código vindas da sincronia ligadas com a senha' });
      bus.publish(a.workspaceId, 'agents.changed', {});
    }
    limparGuardadas(db, a.workspaceId);
    bus.publish(a.workspaceId, 'sync.changed', {});
    return { itens: [] };
  });
  app.get('/api/ai/skills', async (req) => {
    const ws = auth(req).workspaceId; const terceiros = competenciasDeTerceiros(db, ws);
    const lista = await aiOf(ws).skills();
    // da Loja, de terceiros: "não verificada" (só neste computador)
    return Array.isArray(lista) && terceiros.size ? lista.map((x) => (terceiros.has(x.name) ? { ...x, terceiro: true } : x)) : lista;
  });

  // rc.51 (simbiose): Conexões › Pontes. Parear, ver, ajustar e remover pontes é gestão da segurança: só pela tela do app
  const soNoApp = (req: FastifyRequest) => {
    if (req.headers['x-ergon-gestao']) throw new HttpError(403, 'gestao_so_no_app', 'Pontes se gerenciam só no app do Ergon, pela pessoa.');
    return auth(req);
  };
  app.post('/api/pontes/codigo', async (req) => {
    const a = soNoApp(req);
    if (modoLimpo(db)) throw new HttpError(409, 'modo_limpo', 'Desligue o modo limpo (Ajuda) para parear uma ponte.');
    void ligarPonte();
    return { ...pontes.gerarCodigo(a.workspaceId, a.userId), endereco: `http://127.0.0.1:${cfg.pontePort}/bridge/v1` };
  });
  // Loja › Pontes (rc.51): o catálogo de pontes da comunidade (server/catalogo/pontes, conferido na CI). Não verificadas
  const PASTA_PONTES = path.resolve(import.meta.dirname, '..', 'catalogo', 'pontes');
  app.get('/api/loja/pontes', async (req) => {
    auth(req);
    let arqs: string[] = [];
    try { arqs = fs.readdirSync(PASTA_PONTES).filter((f) => /^[a-z0-9][a-z0-9-]{1,40}\.json$/.test(f)).sort(); } catch { arqs = []; }
    const pontesDaLoja = arqs.flatMap((f) => {
      try {
        // o catálogo é em inglês (o formato da comunidade); arquivo em português também vale
        const x = paraPortugues(JSON.parse(fs.readFileSync(path.join(PASTA_PONTES, f), 'utf8')), { tipoDaPonte: true }) as Record<string, unknown>;
        if (typeof x.repositorio !== 'string' || !/^https:\/\//.test(x.repositorio)) return [];
        const lista = (v: unknown) => (Array.isArray(v) ? v.filter((i): i is string => typeof i === 'string').slice(0, 20) : []);
        return [{ id: String(x.id), nome: String(x.nome).slice(0, 60), autor: String(x.autor).slice(0, 60), descricao: String(x.descricao).slice(0, 160), tipo: String(x.tipo),
          repositorio: x.repositorio, escopos: lista(x.escopos), faces: lista(x.faces), versao: String(x.versao ?? ''), verificada: false }];
      } catch { return []; }
    });
    return { pontes: pontesDaLoja };
  });
  // abrir a porta da ponte sem parear (um conector OAuth, como o do claude.ai, chega antes de existir a ponte)
  app.post('/api/pontes/ligar', async (req) => {
    soNoApp(req);
    if (modoLimpo(db)) throw new HttpError(409, 'modo_limpo', 'Desligue o modo limpo (Ajuda) para ligar as pontes.');
    await ligarPonte();
    return { ok: true, ouvindo: ponteOuvindo, endereco: `http://127.0.0.1:${cfg.pontePort}` };
  });
  app.get('/api/pontes', async (req) => {
    const a = soNoApp(req);
    const nomes = new Map(pontes.agentes(a.workspaceId).map((x) => [x.id, x.name]));
    return { pontes: pontes.listar(a.workspaceId, a.userId).map((p) => {
      const r = pontes.ponte(p.id)!;
      return { ...p, corpo: { agente: r.corpo_agente ? { id: r.corpo_agente, nome: nomes.get(r.corpo_agente) ?? '' } : null, ferramentas: corpos.ferramentas(p.id), orcamento: { hora: r.orcamento_hora, dia: r.orcamento_dia } } };
    }), porta: cfg.pontePort, ouvindo: ponteOuvindo };
  });
  // corpos: "sempre perguntar" por ferramenta (desligado por padrão), orçamento de despertares e tirar o agente do corpo
  app.patch('/api/pontes/:id/ferramentas/:nome', {
    schema: { params: { type: 'object', required: ['id', 'nome'], properties: { id: S.id('pnt'), nome: { type: 'string', pattern: '^[a-z][a-z0-9_]{0,47}$' } } },
      body: { type: 'object', additionalProperties: false, required: ['sempre_perguntar'], properties: { sempre_perguntar: { type: 'boolean' } } } },
  }, async (req) => {
    const a = soNoApp(req); const q = req.params as { id: string; nome: string };
    corpos.semprePerguntar(a.workspaceId, a.userId, pontes.dela(a.workspaceId, a.userId, q.id), q.nome, (req.body as { sempre_perguntar: boolean }).sempre_perguntar);
    return { ok: true };
  });
  app.put('/api/pontes/:id/orcamento', {
    schema: { params: idParams('pnt'), body: { type: 'object', additionalProperties: false, required: ['hora', 'dia'], properties: { hora: { type: 'integer', minimum: 0, maximum: 10000 }, dia: { type: 'integer', minimum: 0, maximum: 100000 } } } },
  }, async (req) => {
    const a = soNoApp(req); const b = req.body as { hora: number; dia: number };
    corpos.orcamento(a.workspaceId, a.userId, pontes.dela(a.workspaceId, a.userId, (req.params as { id: string }).id), b.hora, b.dia);
    return { ok: true };
  });
  app.post('/api/pontes/:id/desencarnar', { schema: { params: idParams('pnt') } }, async (req) => {
    const a = soNoApp(req); corpos.desencarnar(pontes.dela(a.workspaceId, a.userId, (req.params as { id: string }).id)); return { ok: true };
  });
  app.patch('/api/pontes/:id', {
    schema: { params: idParams('pnt'), body: { type: 'object', additionalProperties: false, properties: { nome: S.str(60, 1), escopos: { type: 'array', maxItems: 20, items: { enum: [...ESCOPOS_PONTE] } }, nivel: { enum: ['restrito', 'livre', 'total'] },
      faces: { type: 'array', maxItems: 10, items: { enum: [...FACES_PONTE] } } } } },
  }, async (req) => { const a = soNoApp(req); pontes.mudar(a.workspaceId, a.userId, (req.params as { id: string }).id, req.body as { nome?: string; escopos?: EscopoPonte[]; nivel?: 'restrito' | 'livre' | 'total'; faces?: FacePonte[] }); return { ok: true }; });
  app.delete('/api/pontes/:id', { schema: { params: idParams('pnt') } }, async (req) => { const a = soNoApp(req); pontes.revogar(a.workspaceId, a.userId, (req.params as { id: string }).id); return { ok: true }; });
  app.post('/api/pontes/:id/token', { schema: { params: idParams('pnt') } }, async (req) => { const a = soNoApp(req); return pontes.trocarToken(a.workspaceId, a.userId, (req.params as { id: string }).id); });
  /** A senha da pessoa, conferida de novo (gestão da segurança), com o freio de tentativas do login. */
  const confirmarSenha = async (userId: string, senha: string) => {
    throttle.check(`senha:${userId}`);
    const u = db.get<{ password_hash: string }>('SELECT password_hash FROM users WHERE id = ?', userId);
    if (!u || !(await checkPassword(senha, u.password_hash, cfg.kdf)).ok) { throttle.fail(`senha:${userId}`); throw new HttpError(403, 'senha', 'Senha incorreta.'); }
    throttle.ok(`senha:${userId}`);
  };
  // PIN digitado ou "Sem PIN" (pede a senha e a frase de consentimento: "SEM PIN" ou "NO PIN")
  app.post('/api/pontes/:id/grau', {
    schema: { params: idParams('pnt'), body: { type: 'object', additionalProperties: false, required: ['grau'], properties: { grau: { enum: ['pin', 'sem_pin'] }, senha: S.str(200), frase: S.str(40) } } },
  }, async (req) => {
    const a = soNoApp(req);
    const b = req.body as { grau: 'pin' | 'sem_pin'; senha?: string; frase?: string };
    const pid = (req.params as { id: string }).id;
    pontes.dela(a.workspaceId, a.userId, pid);
    if (b.grau === 'sem_pin') {
      if (!/^(sem pin|no pin)$/i.test(String(b.frase ?? '').trim().replace(/\s+/g, ' '))) throw new HttpError(400, 'frase', 'Digite SEM PIN para confirmar.');
      await confirmarSenha(a.userId, b.senha ?? '');
    }
    pontes.mudarGrau(a.workspaceId, a.userId, pid, b.grau);
    return { ok: true };
  });
  app.post('/api/pontes/:id/destrancar', { schema: { params: idParams('pnt') } }, async (req) => {
    const a = soNoApp(req);
    pinsDaPonte.destrancar(a.workspaceId, a.userId, pontes.dela(a.workspaceId, a.userId, (req.params as { id: string }).id));
    return { ok: true };
  });
  // Segurança › PIN das pontes e comandos de segurança (só no app; o PIN pede a senha)
  app.get('/api/seguranca/pontes', async (req) => {
    const a = soNoApp(req);
    return { pin: pinsDaPonte.tem(a.workspaceId, a.userId), comandos: comandosDe(db, a.userId), padrao: nomesDoFreio(db, a.workspaceId).map((n) => `${n}, bloquear sistema`) };
  });
  app.put('/api/seguranca/pin', { schema: { body: { type: 'object', additionalProperties: false, required: ['pin', 'senha'], properties: { pin: S.str(12, 4), senha: S.str(200) } } } }, async (req) => {
    const a = soNoApp(req);
    const b = req.body as { pin: string; senha: string };
    await confirmarSenha(a.userId, b.senha);
    pinsDaPonte.definir(a.workspaceId, a.userId, b.pin);
    bus.publish(a.workspaceId, 'pontes.changed', {});
    return { ok: true };
  });
  app.delete('/api/seguranca/pin', async (req) => { const a = soNoApp(req); pinsDaPonte.tirar(a.workspaceId, a.userId); bus.publish(a.workspaceId, 'pontes.changed', {}); return { ok: true }; });
  app.post('/api/seguranca/comandos', { schema: { body: { type: 'object', additionalProperties: false, required: ['frase'], properties: { frase: S.str(80, 2) } } } }, async (req) => {
    const a = soNoApp(req); return criarComando(db, bus, a.workspaceId, a.userId, (req.body as { frase: string }).frase);
  });
  app.delete('/api/seguranca/comandos/:id', { schema: { params: idParams('cmd') } }, async (req) => {
    const a = soNoApp(req); removerComando(db, bus, a.workspaceId, a.userId, (req.params as { id: string }).id); return { ok: true };
  });
  // "Bloquear sistema agora" (o botão do app): o mesmo freio da frase
  app.post('/api/seguranca/bloquear', async (req, reply) => {
    const a = soNoApp(req);
    bloquear(db, bus, a.workspaceId, a.userId, 'app: botão');
    reply.clearCookie(COOKIE, { path: '/' });
    return { ok: true, bloqueado: estaBloqueado(db, a.userId) };
  });

  // webhooks de saída (n8n, Node-RED, Home Assistant): o segredo da assinatura aparece uma vez, ao criar
  app.get('/api/pontes/:id/webhooks', { schema: { params: idParams('pnt') } }, async (req) => {
    const a = soNoApp(req); const p = pontes.dela(a.workspaceId, a.userId, (req.params as { id: string }).id);
    return { webhooks: webhooksDaPonte.listar(a.workspaceId, p.id) };
  });
  app.post('/api/pontes/:id/webhooks', {
    schema: { params: idParams('pnt'), body: { type: 'object', additionalProperties: false, required: ['url'], properties: { url: S.str(500, 8), eventos: { type: 'array', maxItems: 30, items: S.str(40, 1) } } } },
  }, async (req) => {
    const a = soNoApp(req); const p = pontes.dela(a.workspaceId, a.userId, (req.params as { id: string }).id);
    const b = req.body as { url: string; eventos?: string[] };
    return webhooksDaPonte.criar(a.workspaceId, a.userId, p, b.url, b.eventos ?? []);
  });
  app.delete('/api/pontes/:id/webhooks/:wid', { schema: { params: { type: 'object', required: ['id', 'wid'], properties: { id: S.id('pnt'), wid: S.id('pwh') } } } }, async (req) => {
    const a = soNoApp(req); const q = req.params as { id: string; wid: string };
    pontes.dela(a.workspaceId, a.userId, q.id); webhooksDaPonte.remover(a.workspaceId, a.userId, q.id, q.wid); return { ok: true };
  });
  app.post('/api/pontes/:id/webhooks/:wid/religar', { schema: { params: { type: 'object', required: ['id', 'wid'], properties: { id: S.id('pnt'), wid: S.id('pwh') } } } }, async (req) => {
    const a = soNoApp(req); const q = req.params as { id: string; wid: string };
    pontes.dela(a.workspaceId, a.userId, q.id); webhooksDaPonte.religar(a.workspaceId, a.userId, q.id, q.wid); return { ok: true };
  });

  app.get('/api/pontes/registro', { schema: { querystring: { type: 'object', additionalProperties: false, properties: { ponte: S.id('pnt') } } } }, async (req) => {
    const a = soNoApp(req); return { registro: pontes.registro(a.workspaceId, a.userId, (req.query as { ponte?: string }).ponte) };
  });

  // rc.51 (simbiose, frente E): o selo da build e o modo limpo (Ajuda). Ligar e desligar é da pessoa dona, só pela tela
  app.get('/api/suporte/integridade', async (req) => {
    auth(req);
    return { build: seloDaBuild(), modo_limpo: { ligado: modoLimpo(db), pela_partida: modoLimpoPelaPartida(), desliga: DESLIGA_NO_MODO_LIMPO }, pontes_ativas: pontes.ativas() };
  });
  app.post('/api/suporte/modo-limpo', { schema: { body: { type: 'object', additionalProperties: false, required: ['ligado'], properties: { ligado: { type: 'boolean' } } } } }, async (req) => {
    soNoApp(req);
    const a = owner(req);
    const ligado = (req.body as { ligado: boolean }).ligado;
    if (!ligado && modoLimpoPelaPartida()) throw new HttpError(409, 'pela_partida', 'O modo limpo foi ligado na partida (ERGON_MODO_LIMPO=1): tire a opção e reabra o Ergon.');
    definirModoLimpo(db, ligado);
    // a porta da Ponte, se já abriu, segue aberta e responde 503 (um servidor fechado não reabre); os eventos param
    if (ligado) pontes.desligarTodos();
    else { pontes.ligarTodos(); if (pontes.temPontes()) void ligarPonte(); }
    audit(db, bus, { workspaceId: a.workspaceId, actorType: 'user', actorId: a.userId, action: ligado ? 'suporte.modo_limpo.ligar' : 'suporte.modo_limpo.desligar', result: ligado ? 'modo limpo ligado' : 'modo limpo desligado' });
    for (const w of db.all<{ id: string }>('SELECT id FROM workspaces')) { bus.publish(w.id, 'packages.changed'); bus.publish(w.id, 'suporte.changed'); }
    return { ok: true, ligado: modoLimpo(db) };
  });

  // rc.50 (item 8): desfazer e refazer (Ctrl+Z e Ctrl+Shift+Z fora de um campo; Alt+Z mostra a lista)
  const passo = async (req: FastifyRequest, sentido: 'desfazer' | 'refazer', escolhido?: (a: AuthContext) => Passo | null) => {
    const a = auth(req);
    const x = escolhido ? escolhido(a) : proximoDesfazer(db, a.workspaceId, a.userId, sentido);
    if (!x) return { nada: true };
    const t = bilhetes.emitir(a);
    try {
      const r = await app.inject({ method: x.metodo as 'PATCH', url: x.rota, payload: JSON.stringify(x.corpo),
        headers: { 'x-ergon-gestao': t, 'x-ergon-desfazendo': '1', 'content-type': 'application/json' } });
      if (r.statusCode >= 300) {
        let msg = ''; try { msg = (JSON.parse(r.body) as { message?: string }).message ?? ''; } catch { /* sem corpo */ }
        throw new HttpError(409, 'nao_desfez', msg || 'Não deu para desfazer esta ação agora.');
      }
    } finally { bilhetes.fechar(t); }
    marcarDesfazer(db, x.id, sentido === 'desfazer' ? 'desfeito' : 'feito');
    bus.publish(a.workspaceId, x.tipo === 'tarefa' ? 'tasks.changed' : 'routines.changed', {});
    return { tipo: x.tipo, nome: x.nome, campos: x.campos };
  };
  app.post('/api/desfazer', async (req) => passo(req, 'desfazer'));
  app.post('/api/refazer', async (req) => passo(req, 'refazer'));
  app.get('/api/desfazer', async (req) => { const a = auth(req); return historicoDesfazer(db, a.workspaceId, a.userId); });
  // rc.51 (§1.2): o Desfazer de uma linha da execução da rotina (um passo escolhido, só da própria pessoa)
  app.post('/api/desfazer/:id', { schema: { params: idParams('dfz') } }, async (req) => {
    const pid = (req.params as { id: string }).id;
    const r = await passo(req, 'desfazer', (a) => passoPorId(db, a.workspaceId, a.userId, pid));
    if ('nada' in r) throw new HttpError(404, 'not_found', 'Esta ação não dá mais para desfazer.');
    return r;
  });

  // Propostas da coordenação ----------------------------------------------------------------------------------
  /**
   * Aplicar ou recusar uma proposta: a tela (POST /api/proposals/:id) e o cartão do Teams chamam esta mesma função
   * (as ações nas contas, a aprovação depois de ler e as demais, com os mesmos ganchos e o mesmo registro).
   */
  // a mesma decisão para o app e para o Teams (o cartão no Teams chama esta função; alcance e prazo só vêm da tela)
  /** A trilha do fluxo em cada cartão que tem um (e se quem olha pode decidir). */
  function comFluxo<T extends { id: string }>(ws: string, userId: string, lista: T[]): Array<T & { fluxo?: ReturnType<FluxosAprovacao['trilha']> }> {
    return lista.map((p) => { const t = fluxos.trilha(ws, p.id, userId); return t ? { ...p, fluxo: t } : p; });
  }
  type OpcoesDecisao = { alcance?: Alcance; prazo?: PrazoDepoisDeLer; liberar?: Liberar; canal?: string; comentario?: string; automatico?: boolean };
  /**
   * rc.50 (item 14): com fluxo de aprovação, o clique é um voto; o cartão só aplica quando a última etapa fecha (ou
   * recusa, quando uma recusa encerra), e quem executa é quem pediu (sendo dono) ou o dono do workspace. O nível Livre
   * (automatico) nunca vota por ninguém: o cartão fica esperando o fluxo.
   */
  const decidirProposta = async (ws: string, userId: string, pid: string, decision: 'apply' | 'reject', o: OpcoesDecisao = {}): Promise<{ status: string; result: string; result_t?: Texto }> => {
    const f = fluxos.doCartao(ws, pid);
    if (f && f.estado === 'aberto') {
      if (o.automatico) return { status: 'proposed', result: 'espera o fluxo de aprovação' };
      const v = fluxos.votar(ws, userId, pid, decision === 'apply' ? 'aprova' : 'recusa', o.canal ?? 'app', o.comentario ?? null);
      if (v.estado === 'aberto') return { status: 'proposed', result: v.resumo };
      return decidirDireto(ws, fluxos.executor(ws, v.fluxo), pid, v.estado === 'aprovado' ? 'apply' : 'reject', o);
    }
    return decidirDireto(ws, userId, pid, decision, o);
  };
  const decidirDireto = async (ws: string, userId: string, pid: string, decision: 'apply' | 'reject', o: OpcoesDecisao = {}): Promise<{ status: string; result: string; result_t?: Texto }> => {
    // canal externo (canais/externo.ts): o pedido de risco que espera o app e o aviso de canal pausado
    if (canais.externos.ehCartao(ws, pid)) return canais.externos.decidir(ws, userId, pid, decision);
    if (db.get("SELECT 1 AS x FROM agent_proposals WHERE id = ? AND workspace_id = ? AND kind = 'conexao'", pid, ws)) return conexoes.decidirProposta(ws, userId, pid, decision);
    // uma mudança de configuração pedida pelo coordenador (gestão, rc.29): roda a rota da tela com a sessão de quem clicou
    if (db.get('SELECT 1 AS x FROM agent_proposals WHERE id = ? AND workspace_id = ? AND kind = ?', pid, ws, KIND_GESTAO)) return gestao.decidir(ws, userId, pid, decision);
    // cartão aberto pelo agente (pergunta, chave, senha): recusar avisa o agente; responder é pelo próprio cartão
    if (cartoes.doMotor(ws, pid)) {
      if (decision !== 'reject') throw new HttpError(400, 'answer', 'Responda pelo próprio cartão.');
      cartoes.recusar(ws, userId, pid);
      return { status: 'rejected', result: 'você preferiu não responder' };
    }
    if (db.get('SELECT 1 AS x FROM agent_proposals WHERE id = ? AND workspace_id = ? AND kind = ?', pid, ws, KIND_REGRA)) return conexoes.decidirRegra(ws, userId, pid, decision, o.alcance);
    // um comando de risco que o motor parou pedindo aprovação (aprovações nativas, rc.27)
    if (db.get('SELECT 1 AS x FROM agent_proposals WHERE id = ? AND workspace_id = ? AND kind = ?', pid, ws, KIND_APROVACAO)) return aprovacoes.decidir(ws, userId, pid, decision, o.liberar);
    if (db.get('SELECT 1 AS x FROM agent_proposals WHERE id = ? AND workspace_id = ? AND kind = ?', pid, ws, KIND_DEPOIS_DE_LER)) return conexoes.decidirAprovacao(ws, userId, pid, decision, o.prazo);
    return decideProposal(db, bus, ws, userId, pid, decision,
      { routine: (p) => routines.applyProposal(ws, userId, p), ledger: (p, u) => routines.registerLedger(ws, u, p), limits,
        deleteTask: (n, reason) => cancelCardNumber(ws, userId, n, reason),
        batch: (p) => teamwork.openBatch(ws, p.runId, p.plans),
        purge: (p) => purgeFiles(db, bus, cfg, ws, userId, p) });
  };
  app.get('/api/proposals', {
    schema: { querystring: { type: 'object', additionalProperties: false, properties: { conversationId: S.id('cnv') } } },
  }, async (req) => { const a = auth(req); return comFluxo(a.workspaceId, a.userId, listProposals(db, a.workspaceId, (req.query as { conversationId?: string }).conversationId)); });
  // Pedido de permissão na conversa: a senha (e o código do autenticador, se ligado) autoriza ali mesmo, e o
  // agente continua o pedido sozinho
  app.post('/api/proposals/:id/authorize', {
    schema: { params: idParams('apr'), body: { type: 'object', additionalProperties: false, properties: {
      password: S.str(200, 1), code: S.str(10, 6), key: S.str(80, 6), response: { type: 'object' } } } },
  }, async (req) => {
    const a = owner(req);
    await secApi.verify(req, a, req.body as Record<string, never>);
    const pid = (req.params as { id: string }).id;
    const g = await grantPermission(db, bus, a.workspaceId, a.userId, pid, async (toolId) => {
      const cur = Object.values(TOOLS).filter((t) => t.kind === 'ia' && platformToolsets(motorScope(a.workspaceId)).enabled.includes(t.toolset ?? '')).map((t) => t.id);
      await aiOf(a.workspaceId).setPlatformTools([...new Set([...cur, toolId])]);
    });
    if (g.status === 'applied') {
      const label = TOOLS[g.tool]?.label ?? g.tool;
      const note = (conv: string, text: string, runId: string | null, continua = false) => {
        avisarNaConversa(db, bus, a.workspaceId, conv, text, { c: continua ? 'autorizouContinua' : 'autorizou', v: { resultado: g.result } }, { runId, limite: 400_000 });
      };
      const agentOf = (conv: string) => db.get<{ agent_id: string }>('SELECT agent_id FROM conversations WHERE id = ? AND workspace_id = ?', conv, a.workspaceId)?.agent_id ?? null;
      // o agente continua de onde parou, na conversa dele: a do pedido (permissão pedida por ele) ou a de onde o
      // pedido veio (passado à coordenação, que só registra a autorização)
      const cont = g.agentId && g.conversationId && agentOf(g.conversationId) === g.agentId ? g.conversationId
        : g.agentId && g.origin && agentOf(g.origin) === g.agentId ? g.origin : null;
      const run = cont && g.agentId ? executor.enqueue({
        workspaceId: a.workspaceId, agentId: g.agentId, conversationId: cont, kind: 'chat',
        input: `O usuário autorizou agora a ferramenta ${label}. Continue o pedido anterior de onde parou, usando-a.`,
        // o canal da conversa onde o agente continua (a do Teams responde no Teams, com a nota dele)
        instructions: instructionsFor(db, a.workspaceId, g.agentId, channelNoteFor(cont), { userId: a.userId, foco: { conversationId: cont } }),
        idempotencyKey: `perm-${pid}`,
      }) : null;
      if (g.conversationId && g.conversationId !== cont) note(g.conversationId, `Sistema — você autorizou: ${g.result}.`, null);
      if (cont) note(cont, `Sistema — você autorizou: ${g.result}. O agente continua o pedido.`, run?.id ?? null, true);
      else if (g.origin && g.origin !== g.conversationId) note(g.origin, `Sistema — você autorizou: ${g.result}.`, null);
    }
    return { status: g.status, result: g.result };
  });
  // rc.50 (item 3): o nível de aprovações do workspace (livre, equilibrado, restrito), em Segurança
  app.get('/api/aprovacoes/nivel', async (req) => ({ nivel: lerNivel(db, auth(req).workspaceId) }));
  app.put('/api/aprovacoes/nivel', {
    schema: { body: { type: 'object', additionalProperties: false, required: ['nivel'], properties: { nivel: { enum: [...NIVEIS] } } } },
  }, async (req) => {
    const a = owner(req); const nivel = (req.body as { nivel: Nivel }).nivel;
    if (a.role !== 'owner') throw new HttpError(403, 'forbidden', 'Só quem é dono do workspace muda o nível de aprovações.');
    gravarNivel(db, a.workspaceId, nivel);
    audit(db, bus, { workspaceId: a.workspaceId, actorType: 'user', actorId: a.userId, action: 'aprovacoes.nivel', targetType: 'workspace', targetId: a.workspaceId, evidence: { nivel }, result: `nível de aprovações: ${nivel}` });
    return { nivel };
  });
  // rc.50 (item 11): as liberações por tipo ("programas que só calculam"), para ver e revogar em Segurança
  app.get('/api/liberacoes', async (req) => aprovacoes.liberacoes(owner(req).workspaceId));
  app.delete('/api/liberacoes/:id', { schema: { params: idParams('lib') } }, async (req) => {
    const a = owner(req); aprovacoes.revogar(a.workspaceId, a.userId, (req.params as { id: string }).id); return { ok: true };
  });
  app.post('/api/proposals/:id', {
    // alcance: o cartão de regra (só neste pedido, por 24 h, sempre); prazo: o cartão de aprovação depois de ler as contas
    schema: { params: idParams('apr'), body: { type: 'object', additionalProperties: false, required: ['decision'], properties: { decision: { enum: ['apply', 'reject'] },
      alcance: { enum: [...ALCANCES] }, prazo: { enum: [...PRAZOS_DEPOIS_DE_LER] }, liberar: { enum: [...LIBERAR] }, comentario: S.str(500) } } },
  }, async (req) => {
    const a = auth(req);
    const pid = (req.params as { id: string }).id;
    // sem fluxo de aprovação, só quem é dono decide (como antes); com fluxo, quem está na etapa (o motor confere)
    const f = fluxos.doCartao(a.workspaceId, pid);
    if (!f && a.role !== 'owner') throw new HttpError(403, 'forbidden', 'somente o proprietário');
    const b = req.body as { decision: 'apply' | 'reject'; alcance?: Alcance; prazo?: PrazoDepoisDeLer; liberar?: Liberar; comentario?: string };
    return decidirProposta(a.workspaceId, a.userId, pid, b.decision, { alcance: b.alcance, prazo: b.prazo, liberar: b.liberar, comentario: b.comentario });
  });
  // ---- rc.50 (item 14): fluxos de aprovação ----
  const quemSchema = { type: 'object', additionalProperties: false, properties: { pessoa: S.id('usr'), papel: { enum: ['dono', 'admin', 'editor'] } } };
  const fluxoSchema = { type: 'object', additionalProperties: false, required: ['etapas'], properties: {
    etapas: { type: 'array', minItems: 1, maxItems: 6, items: { type: 'object', additionalProperties: false, required: ['quem', 'precisa'], properties: {
      quem: { type: 'array', minItems: 1, maxItems: 20, items: quemSchema },
      precisa: { anyOf: [{ type: 'integer', minimum: 1, maximum: 20 }, { const: 'todos' }] } } } },
    veto: { enum: ['recusa_encerra', 'maioria'] }, separacao: { type: 'boolean' },
    ciente: { type: 'array', maxItems: 20, items: S.id('usr') },
    prazo: { type: 'object', additionalProperties: false, properties: { lembrarHoras: { type: 'integer', minimum: 1, maximum: 720 }, subirHoras: { type: 'integer', minimum: 1, maximum: 720 }, substituto: S.id('usr') } } } };
  const escopoSchema = { type: 'object', additionalProperties: false, properties: {
    tipos: { type: 'array', maxItems: 20, items: { enum: ['tarefa', 'rotina', 'regra', 'agente', 'setor', 'memoria', 'conta', 'envio', 'calculo', 'programa', 'acesso', 'chave', 'gasto', 'passar', 'pergunta', 'canal', 'apagar', 'lote', 'ajuste', 'pagamento'] } },
    pedidoPor: { type: 'array', maxItems: 50, items: S.id('usr') }, valorMin: { type: 'number', minimum: 0 },
    graus: { type: 'array', maxItems: 3, items: { enum: [...GRAUS] } } } };
  const dono = (req: FastifyRequest) => { const a = auth(req); if (a.role !== 'owner' && fluxos.papel(a.workspaceId, a.userId) !== 'admin') throw new HttpError(403, 'forbidden', 'Só quem é dono ou admin do workspace muda os fluxos de aprovação.'); return a; };
  app.get('/api/aprovacoes/pessoas', { config: { gestao: { id: 'aprovacoes.pessoas', area: 'equipe', rotulo: 'Ver as pessoas do workspace e o papel de cada uma (para escolher quem aprova um cartão)', aprova: false } } },
    async (req) => fluxos.pessoas(auth(req).workspaceId));
  app.get('/api/aprovacoes/fluxos', { config: { gestao: { id: 'aprovacoes.fluxos.ver', area: 'seguranca', rotulo: 'Ver os fluxos de aprovação do workspace (quem aprova o quê)', aprova: false } } },
    async (req) => { const a = auth(req); return fluxos.regras(a.workspaceId).map((r) => ({ ...r, descricao: fluxos.descrever(a.workspaceId, r.fluxo) })); });
  app.post('/api/aprovacoes/fluxos', {
    schema: { body: { type: 'object', additionalProperties: false, required: ['nome', 'fluxo'], properties: { nome: S.str(80, 1), escopo: escopoSchema, fluxo: fluxoSchema } } },
    config: { gestao: { id: 'aprovacoes.fluxos.criar', area: 'seguranca', rotulo: 'Criar um fluxo de aprovação por regra (quem aprova, em que ordem, quantos; para que tipos de cartão)', aprova: true } },
  }, async (req) => { const a = dono(req); const b = req.body as { nome: string; escopo?: Escopo; fluxo: Fluxo }; return { id: fluxos.criarRegra(a.workspaceId, a.userId, { nome: b.nome, escopo: b.escopo ?? {}, fluxo: b.fluxo }) }; });
  app.patch('/api/aprovacoes/fluxos/:id', {
    schema: { params: idParams('flx'), body: { type: 'object', additionalProperties: false, properties: { nome: S.str(80, 1), escopo: escopoSchema, fluxo: fluxoSchema, ativo: { type: 'boolean' } } } },
    config: { gestao: { id: 'aprovacoes.fluxos.editar', area: 'seguranca', rotulo: 'Mudar, ligar ou desligar um fluxo de aprovação', aprova: true } },
  }, async (req) => { const a = dono(req); fluxos.editarRegra(a.workspaceId, a.userId, (req.params as { id: string }).id, req.body as { nome?: string; escopo?: Escopo; fluxo?: Fluxo; ativo?: boolean }); return { ok: true }; });
  app.delete('/api/aprovacoes/fluxos/:id', { schema: { params: idParams('flx') },
    config: { gestao: { id: 'aprovacoes.fluxos.apagar', area: 'seguranca', rotulo: 'Apagar um fluxo de aprovação (os cartões que já esperam seguem com ele)', aprova: true } },
  }, async (req) => { const a = dono(req); fluxos.apagarRegra(a.workspaceId, a.userId, (req.params as { id: string }).id); return { ok: true }; });
  // o fluxo só deste cartão (o avulso: "pede para o Eduardo aprovar"); soma etapas a um fluxo de regra, nunca tira
  app.post('/api/proposals/:id/fluxo', {
    schema: { params: idParams('apr'), body: fluxoSchema },
    config: { gestao: { id: 'aprovacoes.pedir_a', area: 'tarefas', rotulo: 'Pedir a outras pessoas que aprovem um cartão que espera (só este pedido: delegar, em sequência, o primeiro de, quórum, por papel; ids das pessoas em aprovacoes.pessoas)', aprova: false } },
  }, async (req) => {
    const a = auth(req); const pid = (req.params as { id: string }).id;
    fluxos.pedirA(a.workspaceId, a.userId, pid, req.body as Fluxo);
    return fluxos.trilha(a.workspaceId, pid, a.userId);
  });
  // ausência (férias): o substituto decide no lugar da pessoa até a data
  app.put('/api/aprovacoes/ausencia', {
    schema: { body: { type: 'object', additionalProperties: false, properties: { ate: { type: 'string', format: 'date-time' }, substituto: S.id('usr') } } },
  }, async (req) => {
    const a = auth(req); const b = req.body as { ate?: string; substituto?: string };
    fluxos.ausencia(a.workspaceId, a.userId, b.ate && b.substituto ? { ate: new Date(b.ate).toISOString(), substituto: b.substituto } : null);
    return { ok: true };
  });
  app.get('/api/aprovacoes/registro.csv', async (req, reply) => {
    const a = dono(req);
    reply.header('content-type', 'text/csv; charset=utf-8').header('content-disposition', 'attachment; filename="aprovacoes.csv"');
    return fluxos.registroCsv(a.workspaceId);
  });
  // pedido de um card repassado na conversa (informação, aprovação, decisão, nova tentativa): a resposta vai para o card
  const respondSchema = { type: 'object', additionalProperties: false, required: ['action'], properties: {
    action: { enum: ['answer', 'approve', 'return', 'retry', 'dismiss'] }, text: S.str(cfg.maxInputChars) } };
  app.post('/api/proposals/:id/respond', { schema: { params: idParams('apr'), body: respondSchema } }, async (req) => {
    const a = owner(req);
    const p = db.get<{ kind: string; payload: string; status: string }>('SELECT kind, payload, status FROM agent_proposals WHERE id = ? AND workspace_id = ?', (req.params as { id: string }).id, a.workspaceId);
    if (!p || p.kind !== 'info_request') throw notFound('pedido');
    if (p.status !== 'proposed') throw new HttpError(409, 'decided', 'este pedido já foi respondido');
    const b = req.body as { action: 'answer' | 'approve' | 'return' | 'retry' | 'dismiss'; text?: string };
    return teamwork.respond(a.workspaceId, a.userId, (JSON.parse(p.payload) as RequestPayload).taskId, b.action, b.text ?? null);
  });
  // pergunta com opções na conversa: a resposta (todas da rodada juntas) volta ao agente como mensagem sua
  app.post('/api/proposals/:id/answer', {
    schema: { params: idParams('apr'), body: { type: 'object', additionalProperties: false, required: ['answer'], properties: { answer: S.str(300, 1),
      answers: { type: 'array', maxItems: 6, items: S.str(300, 1) } } } },
  }, async (req) => {
    const a = owner(req);
    // pergunta feita pela ferramenta do motor: a resposta volta ao agente no mesmo trabalho (ou, se ele já parou de esperar, como continuação)
    if (cartoes.doMotor(a.workspaceId, (req.params as { id: string }).id)) {
      const b = req.body as { answer: string; answers?: string[] };
      const r = cartoes.responderPergunta(a.workspaceId, a.userId, (req.params as { id: string }).id, b.answers?.length ? b.answers : b.answer);
      return { sent: r.entregue === 'continuacao', entregue: r.entregue };
    }
    const r = answerQuestion(db, bus, a.workspaceId, a.userId, (req.params as { id: string }).id, (req.body as { answer: string }).answer);
    if (!r.message) return { sent: false };
    const note = routines.channelFor(r.conversationId);
    const sent = sendMessage(db, bus, executor, a.workspaceId, a.userId, r.conversationId, r.message, `respostas-${r.batch.replace(/[^A-Za-z0-9]/g, '').slice(-40)}`, cfg.maxConversationMessages, cfg.maxInputChars, { note, plain: !!note });
    if (note) routines.markAdapting(r.conversationId, sent.runId);
    return { sent: true, runId: sent.runId };
  });
  // Cartão protegido (chave, senha ou token que o agente pediu): o valor vai direto ao cofre da equipe. Nunca é gravado no
  // banco, não entra na conversa, no histórico nem nos registros; a resposta desta rota também não o repete.
  app.post('/api/proposals/:id/segredo', {
    bodyLimit: 16 * 1024,
    schema: { params: idParams('apr'), body: { type: 'object', additionalProperties: false, required: ['valor'], properties: { valor: S.str(4000, 1), guardar: { type: 'boolean' } } } },
  }, async (req) => {
    const a = owner(req);
    const b = req.body as { valor: string; guardar?: boolean };
    const r = await cartoes.responderSegredo(a.workspaceId, a.userId, (req.params as { id: string }).id, b.valor, b.guardar === true);
    return { ok: true, entregue: r.entregue, nome: r.nome };
  });
  // Configurações › Segurança › Chaves guardadas para a equipe: só os nomes (nunca os valores) e apagar
  app.get('/api/seguranca/chaves', async (req) => cartoes.chaves(owner(req).workspaceId));
  app.delete('/api/seguranca/chaves/:nome', {
    schema: { params: { type: 'object', required: ['nome'], properties: { nome: { type: 'string', pattern: '^[A-Z][A-Z0-9_]{2,60}$' } } } },
  }, async (req) => {
    const a = owner(req);
    return cartoes.apagarChave(a.workspaceId, a.userId, (req.params as { nome: string }).nome);
  });

  // Trabalho contínuo numa conversa ou num card: meta com juiz, repetir até cumprir, checagem periódica, comentar sem
  // interromper e revisão independente (comandos.ts). Os atalhos digitados na conversa (/meta, /goal…) caem na mesma função.
  const comandoSchema = { type: 'object', additionalProperties: false, required: ['tipo'], properties: {
    tipo: { enum: ['meta', 'repetir', 'checagem', 'comentar', 'revisao'] }, texto: S.str(4000), criterio: S.str(2000),
    intervaloS: { type: 'integer', minimum: INTERVALO_MIN_S, maximum: INTERVALO_MAX_S }, max: { type: 'integer', minimum: 1, maximum: RODADAS_MAX }, parar: { type: 'boolean' },
    // rc.50 (itens 4 e 7): quem executa, o contexto, o alvo, o conselho e quando avisar
    executorId: { anyOf: [S.id('agt'), { type: 'null' }] }, contexto: { enum: [...CONTEXTOS, null] }, conselho: { type: 'boolean' }, avisar: { enum: ['sempre', 'novidade'] },
    alvo: { type: 'object', additionalProperties: false, required: ['tipo'], properties: { tipo: { enum: ['ultima', 'mensagem', 'arquivo', 'entrega', 'conversa'] }, ref: { type: 'string', maxLength: 40, pattern: '^[a-z]{3}_[a-f0-9]{32}$' } } } } };
  type CorpoComando = { tipo: TipoComando; texto?: string; criterio?: string; intervaloS?: number; max?: number; parar?: boolean } & OpcoesComando;
  const alvoDe = (q: { conversationId?: string; taskId?: string }): Alvo => {
    if (q.conversationId) return { conversationId: q.conversationId };
    if (q.taskId) return { taskId: q.taskId };
    throw new HttpError(400, 'alvo', 'diga a conversa ou o card');
  };
  app.get('/api/comandos', {
    schema: { querystring: { type: 'object', additionalProperties: false, properties: { conversationId: S.id('cnv'), taskId: S.id('tsk') } } },
  }, async (req) => {
    const a = auth(req);
    const q = req.query as { conversationId?: string; taskId?: string };
    if (q.conversationId) getConversation(db, a.workspaceId, a.userId, q.conversationId);
    return { comandos: comandos.listar(a.workspaceId, alvoDe(q)) };
  });
  app.post('/api/conversations/:id/comandos', { schema: { params: idParams('cnv'), body: comandoSchema } }, async (req) => {
    const a = auth(req);
    return comandos.executar(a.workspaceId, a.userId, { conversationId: (req.params as { id: string }).id }, req.body as CorpoComando);
  });
  app.post('/api/tasks/:id/comandos', { schema: { params: idParams('tsk'), body: comandoSchema } }, async (req) => {
    const a = owner(req);
    return comandos.executar(a.workspaceId, a.userId, { taskId: (req.params as { id: string }).id }, req.body as CorpoComando);
  });
  app.delete('/api/comandos/:id', { schema: { params: idParams('cmd') } }, async (req) => {
    const a = auth(req);
    comandos.parar(a.workspaceId, a.userId, (req.params as { id: string }).id);
    return { ok: true };
  });
  // "Aplicar correções": o parecer da revisão volta ao autor, que corrige e entrega de novo
  app.post('/api/comandos/:id/aplicar', { schema: { params: idParams('cmd') } }, async (req) => {
    const a = auth(req);
    return comandos.aplicarCorrecoes(a.workspaceId, a.userId, (req.params as { id: string }).id);
  });
  // "Meus papéis": quem revisa, checa e repete por esta pessoa (cada pessoa do workspace tem os seus)
  app.get('/api/meus-papeis', async (req) => { const a = auth(req); return comandos.meusPapeis(a.workspaceId, a.userId); });
  app.put('/api/meus-papeis', {
    schema: { body: { type: 'object', additionalProperties: false, properties: { revisor: { anyOf: [S.id('agt'), { type: 'null' }] }, checador: { anyOf: [S.id('agt'), { type: 'null' }] }, repetidor: { anyOf: [S.id('agt'), { type: 'null' }] } } } },
  }, async (req) => {
    const a = auth(req); const b = req.body as Partial<Record<PapelPessoal, string | null>>;
    for (const p of ['revisor', 'checador', 'repetidor'] as const) if (p in b) comandos.definirPapel(a.workspaceId, a.userId, p, b[p] ?? null);
    return comandos.meusPapeis(a.workspaceId, a.userId);
  });

  // sugestão de rotina recusada volta para decisão, do jeito que estava (sem refazer a análise)
  app.post('/api/proposals/:id/reconsider', { schema: { params: idParams('apr') } }, async (req) => {
    const a = owner(req);
    return reconsiderProposal(db, bus, a.workspaceId, a.userId, (req.params as { id: string }).id);
  });
  // "Aguardando você": tudo o que espera uma decisão, num lugar só
  app.get('/api/decisions', async (req) => { const a = auth(req); const d = pendingDecisions(db, a.workspaceId); return { ...d, proposals: comFluxo(a.workspaceId, a.userId, d.proposals) }; });

  // Rotinas ---------------------------------------------------------------------------------------------------
  const triggerSchema = { type: 'object', additionalProperties: false, required: ['kind'], properties: {
    kind: { enum: ['manual', 'schedule'] }, days: { type: 'array', maxItems: 7, items: { type: 'integer', minimum: 0, maximum: 6 } },
    time: { type: 'string', pattern: '^([01]\\d|2[0-3]):[0-5]\\d$' }, tz: S.str(64, 1) } };
  app.get('/api/routines/library', async (req) => routines.library(auth(req).workspaceId));
  app.get('/api/routines', async (req) => routines.list(auth(req).workspaceId));
  app.post('/api/routines', {
    schema: { body: { type: 'object', additionalProperties: false, required: ['template'], properties: {
      template: { type: 'string', pattern: '^[a-z0-9-]{3,40}$' }, trigger: triggerSchema, extra: S.str(AJUSTE_MAX), tz: S.str(64, 1), staleDays: { type: 'integer', minimum: 1, maximum: 60 }, adapt: { type: 'boolean' },
      params: paramsSchema } } },
  }, async (req, reply) => {
    const a = owner(req);
    const b = req.body as { template: string; trigger?: unknown; extra?: string; tz?: string; staleDays?: number; adapt?: boolean; params?: unknown };
    return reply.status(201).send(routines.install(a.workspaceId, a.userId, b.template, b));
  });
  app.get('/api/routines/recommend', async (req) => routines.recommendState(auth(req).workspaceId));
  app.put('/api/routines/recommend', {
    schema: { body: { type: 'object', additionalProperties: false, required: ['enabled'], properties: { enabled: { type: 'boolean' } } } },
  }, async (req) => { const a = owner(req); return routines.setRecommend(a.workspaceId, a.userId, (req.body as { enabled: boolean }).enabled); });
  app.post('/api/routines/recommend/run', async (req) => { const a = owner(req); return routines.recommendNow(a.workspaceId, a.userId); });
  app.get('/api/routines/:id', { schema: { params: idParams('rtn') } }, async (req) => routines.get(auth(req).workspaceId, (req.params as { id: string }).id));
  app.get('/api/routines/:id/setup', { schema: { params: idParams('rtn') } }, async (req) => routines.setupState(auth(req).workspaceId, (req.params as { id: string }).id));
  app.patch('/api/routines/:id', {
    schema: { params: idParams('rtn'), body: { type: 'object', additionalProperties: false, properties: {
      name: S.str(60, 1), trigger: triggerSchema, extra: S.str(AJUSTE_MAX), status: { enum: ['active', 'paused'] }, staleDays: { type: 'integer', minimum: 1, maximum: 60 },
      // rc.50: os ajustes em lista (rotina-ajustes.ts): até 4.000 caracteres por ajuste, sem teto para a soma
      ajustes: { type: 'object', additionalProperties: false, minProperties: 1, properties: {
        acrescentar: { type: 'array', maxItems: 20, items: S.str(AJUSTE_MAX, 1) },
        editar: { type: 'array', maxItems: 50, items: { type: 'object', additionalProperties: false, required: ['id', 'texto'], properties: { id: AJUSTE_ID, texto: S.str(AJUSTE_MAX) } } },
        remover: { type: 'array', maxItems: 200, items: AJUSTE_ID },
        substituir: { type: 'array', maxItems: AJUSTES_MAX, items: S.str(AJUSTE_MAX) } } },
      sources: { type: 'array', maxItems: 12, items: S.str(40, 1) }, tz: S.str(64, 1), params: paramsSchema,
      // as contas que a rotina lê, quando há mais de uma do mesmo aplicativo (vazio = todas)
      contas: { type: 'array', maxItems: 40, items: { type: 'string', pattern: '^int_[0-9a-f]{32}$' } } } } },
  }, async (req) => {
    const a = owner(req);
    const b = req.body as { name?: string; trigger?: never; extra?: string; ajustes?: MudancaAjustes; status?: 'active' | 'paused'; staleDays?: number; sources?: string[]; tz?: string; params?: unknown; contas?: string[] };
    const onlyStatus = Object.keys(b).every((k) => k === 'status' || k === 'tz');
    return routines.update(a.workspaceId, a.userId, (req.params as { id: string }).id, { ...b, sources: b.sources?.filter(isSource) },
      onlyStatus ? (b.status === 'paused' ? 'pausada' : 'retomada') : 'editada em Rotinas');
  });
  app.delete('/api/routines/:id', { schema: { params: idParams('rtn') } }, async (req) => { const a = owner(req); return routines.archive(a.workspaceId, a.userId, (req.params as { id: string }).id); });
  app.post('/api/routines/:id/run', {
    schema: { params: idParams('rtn'), body: { type: 'object', additionalProperties: false, required: ['clientRequestId'], properties: {
      clientRequestId: { type: 'string', pattern: '^[A-Za-z0-9-]{8,64}$' },
      // o pedido da execução: texto (até 50 mil caracteres, ex.: ata colada) e arquivos do Ergon ou da nuvem
      input: { type: 'object', additionalProperties: false, properties: { text: { type: 'string', maxLength: 50000 }, files: { type: 'array', maxItems: 12, items: fileRefSchema } } } } } },
  }, async (req, reply) => {
    const a = owner(req);
    const b = req.body as { clientRequestId: string; input?: unknown };
    return reply.status(202).send(routines.runNow(a.workspaceId, a.userId, (req.params as { id: string }).id, b.clientRequestId, b.input));
  });
  // arquivos do OneDrive/SharePoint e do Google Drive para uma rotina (pelo nome; só leitura)
  app.get('/api/routines/cloud-files', {
    schema: { querystring: { type: 'object', additionalProperties: false, required: ['q'], properties: { q: S.str(80, 2) } } },
  }, async (req) => {
    const a = owner(req);
    if (!routines.accounts) return { items: [], reads: [] };
    return routines.accounts.searchFiles(a.workspaceId, (req.query as { q: string }).q);
  });
  app.post('/api/routines/:id/duplicate', { schema: { params: idParams('rtn') } }, async (req, reply) => {
    const a = owner(req); return reply.status(201).send(routines.duplicate(a.workspaceId, a.userId, (req.params as { id: string }).id));
  });
  app.get('/api/routines/:id/versions', { schema: { params: idParams('rtn') } }, async (req) => routines.versions(auth(req).workspaceId, (req.params as { id: string }).id));
  app.post('/api/routines/:id/restore', {
    schema: { params: idParams('rtn'), body: { type: 'object', additionalProperties: false, required: ['version'], properties: { version: { type: 'integer', minimum: 1, maximum: 100000 } } } },
  }, async (req) => { const a = owner(req); return routines.restore(a.workspaceId, a.userId, (req.params as { id: string }).id, (req.body as { version: number }).version); });
  app.get('/api/routine-runs', {
    schema: { querystring: { type: 'object', additionalProperties: false, properties: { routineId: S.id('rtn'), limit: { type: 'string', pattern: '^\\d{1,3}$' } } } },
  }, async (req) => {
    const qy = req.query as { routineId?: string; limit?: string };
    return routines.history(auth(req).workspaceId, { routineId: qy.routineId, limit: qy.limit ? Number(qy.limit) : 50 });
  });
  app.get('/api/routine-runs/:id', { schema: { params: idParams('rrn') } }, async (req) => {
    const a = auth(req);
    const d = routines.runDetail(a.workspaceId, (req.params as { id: string }).id);
    // rc.51 (Livre ampliado, §1.2): o que esta execução fez sozinha, com Desfazer onde houver
    const run = d.run_id ? db.get<{ agent_id: string | null; created_at: string; finished_at: string | null }>('SELECT agent_id, created_at, finished_at FROM runs WHERE id = ? AND workspace_id = ?', d.run_id, a.workspaceId) : undefined;
    const sozinha = run && d.run_id ? feitoSozinho(db, a.workspaceId, d.run_id, run.agent_id, run.created_at, run.finished_at ? new Date(Date.parse(run.finished_at) + 60_000).toISOString() : null, a.userId) : [];
    return { ...d, sozinha };
  });

  // Andamento automático da equipe (fila do quadro; ligado por padrão, você pode desligar) ------------------------
  app.put('/api/team/autorun', {
    schema: { body: { type: 'object', additionalProperties: false, required: ['enabled'], properties: { enabled: { type: 'boolean' } } } },
  }, async (req) => {
    const a = owner(req);
    const on = (req.body as { enabled: boolean }).enabled;
    setSetting(db, a.workspaceId, 'team.autorun', on ? '1' : '0');
    audit(db, bus, { workspaceId: a.workspaceId, actorType: 'user', actorId: a.userId, action: 'team.autorun', evidence: { enabled: on }, result: on ? 'andamento automático ligado' : 'andamento automático desligado' });
    bus.publish(a.workspaceId, 'agents.changed', {});
    return { enabled: on };
  });

  // A equipe puxa conversa quando você chega (ligado por padrão; você pode desligar) ---------------------------------
  app.put('/api/team/initiative', {
    schema: { body: { type: 'object', additionalProperties: false, required: ['enabled'], properties: { enabled: { type: 'boolean' } } } },
  }, async (req) => {
    const a = owner(req);
    const on = (req.body as { enabled: boolean }).enabled;
    setSetting(db, a.workspaceId, 'team.initiative', on ? '1' : '0');
    audit(db, bus, { workspaceId: a.workspaceId, actorType: 'user', actorId: a.userId, action: 'team.initiative', evidence: { enabled: on }, result: on ? 'iniciativa da equipe ligada' : 'iniciativa da equipe desligada' });
    bus.publish(a.workspaceId, 'agents.changed', {});
    return { enabled: on };
  });

  // Passos por pedido (padrão 20): quantas idas ao modelo um pedido pode dar antes de parar. Vai ao motor na hora (vale no
  // próximo pedido); motor desligado ou renovando recebe ao abrir. Mais passos resolvem pedidos longos sozinhos e custam mais.
  app.put('/api/team/max-turns', {
    schema: { body: { type: 'object', additionalProperties: false, required: ['value'], properties: { value: { type: 'integer', minimum: PASSOS_MIN, maximum: PASSOS_MAX } } } },
  }, async (req) => {
    const a = owner(req);
    const value = (req.body as { value: number }).value;
    setSetting(db, a.workspaceId, PASSOS_SETTING, String(value));
    // o motor é um só para os workspaces de quem é dono (ou para a instalação): a escolha vale para todos eles
    const ids = workspacesDoMotor(a.workspaceId);
    let applied = false;
    try { applied = (await aiOf(a.workspaceId).sincronizarPassos(db, ids)) === value; } catch { /* motor fora agora: o passo de 60 s e a abertura tentam de novo */ }
    audit(db, bus, { workspaceId: a.workspaceId, actorType: 'user', actorId: a.userId, action: 'team.max_turns', evidence: { value, applied },
      result: `até ${value} passos por pedido${applied ? '' : ' (a equipe recebe quando estiver ligada)'}` });
    for (const ws of ids) bus.publish(ws, 'agents.changed', {});
    return { value, applied, outros: ids.filter((w) => w !== a.workspaceId).length };
  });

  // Resumir as conversas longas mais cedo (padrão ligado; docs/CUSTO_DAS_CHAMADAS.md): a parte antiga da conversa de um
  // agente vira um resumo quando ela fica longa, e cada chamada fica menor. Vai ao motor na hora (vale no próximo pedido);
  // motor desligado ou renovando recebe ao abrir. Desligado, o motor só resume perto do limite do modelo.
  app.put('/api/team/compactacao', {
    schema: { body: { type: 'object', additionalProperties: false, required: ['enabled'], properties: { enabled: { type: 'boolean' } } } },
  }, async (req) => {
    const a = owner(req);
    const enabled = (req.body as { enabled: boolean }).enabled;
    setSetting(db, a.workspaceId, COMPACTAR_SETTING, enabled ? 'ligado' : 'desligado');
    const ids = workspacesDoMotor(a.workspaceId);
    let applied = false;
    try { applied = (await aiOf(a.workspaceId).sincronizarCompactacao(db, ids)) === enabled; } catch { /* motor fora agora: o passo de 60 s e a abertura tentam de novo */ }
    // motor de antes da compactação mais cedo: a escolha fica gravada e chega com a próxima atualização da equipe
    const atualizacao = compactacaoDaEquipe(db, ids).atualizacao;
    audit(db, bus, { workspaceId: a.workspaceId, actorType: 'user', actorId: a.userId, action: 'team.compactacao', evidence: { enabled, applied },
      result: `${enabled ? 'conversas longas resumidas mais cedo' : 'conversas resumidas só perto do limite do modelo'}${applied ? '' : atualizacao ? ' (chega com a próxima atualização da equipe)' : ' (a equipe recebe quando estiver ligada)'}` });
    for (const ws of ids) bus.publish(ws, 'agents.changed', {});
    return { enabled, applied, atualizacao, outros: ids.filter((w) => w !== a.workspaceId).length };
  });

  // Personalidade de um colega (para você; quem é dono pode pôr como padrão da equipe). Os extremos pedem o aceite.
  app.put('/api/agents/:id/personality', {
    schema: { params: idParams('agt'), body: { type: 'object', additionalProperties: false, required: ['personality'], properties: {
      personality: S.str(40, 1), accepted: { type: 'boolean' }, asDefault: { type: 'boolean' } } } },
  }, async (req) => {
    const a = auth(req);
    const b = req.body as { personality: string; accepted?: boolean; asDefault?: boolean };
    return { personality: setPersonality(db, bus, a.workspaceId, a.userId, (req.params as { id: string }).id, b.personality, { accepted: b.accepted, asDefault: b.asDefault }) };
  });

  // Presença: a tela avisa que você está aqui (ao abrir e quando mexe); chegar depois de um tempo fora acorda a equipe
  app.post('/api/presence', async (req) => {
    const a = auth(req);
    return { arrived: initiative.touch(a.workspaceId, a.userId) };
  });

  // Trabalhos ao mesmo tempo: automático (pela memória da máquina), um número ou sem limite; conversas não entram
  // execuções por dia: 0 = sem limite (o padrão)
  app.put('/api/runs/daily-limit', {
    schema: { body: { type: 'object', additionalProperties: false, required: ['limit'], properties: { limit: { type: 'integer', minimum: 0, maximum: 100000 } } } },
  }, async (req) => {
    const a = owner(req);
    const limit = (req.body as { limit: number }).limit;
    setSetting(db, a.workspaceId, 'runs.limite_diario', String(limit));
    audit(db, bus, { workspaceId: a.workspaceId, actorType: 'user', actorId: a.userId, action: 'runs.daily_limit', evidence: { limit },
      result: limit ? `até ${limit} execuções por dia` : 'execuções por dia sem limite' });
    return executor.dailyLimit(a.workspaceId);
  });
  app.put('/api/runs/limit', {
    schema: { body: { type: 'object', additionalProperties: false, required: ['choice'], properties: {
      choice: { anyOf: [{ enum: ['auto', 'ilimitado'] }, { type: 'integer', minimum: 1, maximum: MAX_CHOICE }] } } } },
  }, async (req) => {
    const a = owner(req);
    const choice = (req.body as { choice: 'auto' | 'ilimitado' | number }).choice;
    setSetting(db, a.workspaceId, PROCESS_SETTING, String(choice));
    const limit = executor.processLimit(a.workspaceId);
    audit(db, bus, { workspaceId: a.workspaceId, actorType: 'user', actorId: a.userId, action: 'runs.limit', evidence: { choice, limit: limit.limit, cap: limit.cap },
      result: choice === 'auto' ? `automático (${limit.machine} nesta máquina)` : choice === 'ilimitado' ? 'sem limite' : `até ${choice} ao mesmo tempo` });
    bus.publish(a.workspaceId, 'agents.changed', {});
    return limit;
  });


  // Cidade: estruturas nos lotes (loja, editor do mapa) ------------------------------------------------------
  const lot = { type: 'integer', minimum: -1000, maximum: 1000 };
  // compatibilidade: o mesmo construtor do /api/city/overview (com as contagens por andar)
  app.get('/api/structures', async (req) => listStructures(db, auth(req).workspaceId));

  app.post('/api/structures', {
    schema: { body: { type: 'object', additionalProperties: false, required: ['kind'], properties: {
      kind: { type: 'string', pattern: '^[a-z][a-z0-9-]{1,30}$' }, i: lot, j: lot, name: S.str(60) } } },
  }, async (req, reply) => {
    const a = owner(req);
    // sem lote (Equipe → "Nova construção"): o lugar livre mais perto do centro
    const b = req.body as { kind: string; i?: number; j?: number; name?: string };
    if ((b.i === undefined) !== (b.j === undefined)) throw new HttpError(400, 'lot', 'informe i e j juntos');
    const sid = b.i === undefined || b.j === undefined
      ? createStructureAuto(db, bus, a.workspaceId, a.userId, { kind: b.kind, name: b.name })
      : createStructure(db, bus, a.workspaceId, a.userId, { kind: b.kind, i: b.i, j: b.j, name: b.name });
    return reply.status(201).send({ id: sid, local: true, note: 'Versão local: estruturas grátis e sem limite de quantidade.' });
  });

  app.patch('/api/structures/:id', {
    schema: { params: idParams('bld'), body: { type: 'object', additionalProperties: false, minProperties: 1, properties: { i: lot, j: lot, name: S.str(60, 1) } } },
  }, async (req) => {
    const a = owner(req);
    const sid = (req.params as { id: string }).id;
    const b = req.body as { i?: number; j?: number; name?: string };
    if ((b.i === undefined) !== (b.j === undefined)) throw new HttpError(400, 'lot', 'informe i e j juntos');
    if (b.i !== undefined && b.j !== undefined) moveStructure(db, bus, a.workspaceId, a.userId, sid, b.i, b.j);
    if (b.name !== undefined) renameStructure(db, bus, a.workspaceId, a.userId, sid, b.name);
    return { ok: true };
  });

  app.delete('/api/structures/:id', { schema: { params: idParams('bld') } }, async (req) => {
    const a = owner(req);
    removeStructure(db, bus, a.workspaceId, a.userId, (req.params as { id: string }).id);
    return { ok: true };
  });

  app.post('/api/structures/:id/floors', { schema: { params: idParams('bld') } }, async (req, reply) => {
    const a = owner(req);
    const fid = addStructureFloor(db, bus, a.workspaceId, a.userId, (req.params as { id: string }).id, cfg.maxFloors);
    return reply.status(201).send({ id: fid, local: true });
  });

  // Consumo (tokens e custo informados pelo provedor; nunca estimados) -----------------------------------------
  app.get('/api/usage', {
    schema: { querystring: { type: 'object', additionalProperties: false, properties: { tz: { type: 'string', pattern: '^-?[0-9]{1,4}$' }, atualizar: { enum: ['1'] } } } },
  }, async (req) => {
    const q = req.query as { tz?: string; atualizar?: string };
    const tz = Number(q.tz ?? 0);
    const ws = auth(req).workspaceId;
    await aiOf(ws).defaultModel().catch(() => null);
    const billing = executor.mode === 'simulated' ? 'none' as const : aiOf(ws).billing();
    // rc.27: os limites e o saldo da conta de IA, lidos do provedor pelo motor (nunca estimados; motor de antes: nada)
    const cota = executor.mode === 'simulated' ? null : await aiOf(ws).cota(q.atualizar === '1').catch(() => null);
    return { ...usageSummary(db, ws, Math.max(-840, Math.min(840, tz)), Date.now(), billing, cota), executor: executor.mode };
  });

  // Do que é feita cada chamada ao modelo, por agente (medido nas execuções reais; ver services/custo.ts)
  app.get('/api/usage/composicao', {
    schema: { querystring: { type: 'object', additionalProperties: false, properties: { dias: { type: 'string', pattern: '^([1-9]|[1-9][0-9]|[1-3][0-9]{2})$' } } } },
  }, async (req) => resumoComposicao(db, auth(req).workspaceId, Number((req.query as { dias?: string }).dias ?? 30)));


  // Kanban ---------------------------------------------------------------------------------------
  app.get('/api/boards', async (req) => db.all(
    `SELECT b.id, b.name, b.origin, b.audience, b.sync_state, b.last_synced_at, b.last_error, i.kind AS source
       FROM boards b LEFT JOIN integrations i ON i.id = b.connection_id
      WHERE b.workspace_id = ? ORDER BY b.audience = 'user', b.origin, b.created_at`, auth(req).workspaceId));

  app.get('/api/boards/:id', { schema: { params: idParams('brd') } }, async (req) => { const a = auth(req); return boardView(db, a.workspaceId, (req.params as { id: string }).id, a.userId); });
  // os quadros da pessoa: criar, renomear e apagar quadros e colunas (routes/quadros.ts)
  registerQuadrosRoutes(app, { db, bus, auth });
  // o que vai dentro do cartão: campos, subtarefas, links, pessoas, comentários e anexos (routes/cartao.ts)
  registerCartaoRoutes(app, { db, bus, auth });

  // Busca rápida (Ctrl+K): cards de todos os quadros, pelo número ou por palavras do título, e rotinas pelo nome.
  // Os títulos são cifrados no banco: a busca abre os mais recentes e filtra aqui, no servidor local.
  app.get('/api/search', {
    schema: { querystring: { type: 'object', additionalProperties: false, required: ['q'], properties: { q: S.str(100, 1) } } },
  }, async (req) => {
    const a = auth(req);
    const q = fold((req.query as { q: string }).q.trim());
    const num = /^#?(\d{1,7})$/.exec(q)?.[1];
    const words = q.split(/\s+/).filter(Boolean);
    const hit = (s: string) => { const f = fold(s); return words.length > 0 && words.every((w) => f.includes(w)); };
    const tasks = db.all<{ id: string; number: number; title: string; completed: number; board_id: string; audience: string; origin: string; column_name: string; column_key: string | null }>(
      `SELECT t.id, t.number, t.title, t.completed, t.board_id, b.audience, b.origin, c.name AS column_name, c.system_key AS column_key
         FROM tasks t JOIN boards b ON b.id = t.board_id JOIN columns c ON c.id = t.column_id
        WHERE t.workspace_id = ? AND t.archived = 0 ORDER BY t.completed, t.updated_at DESC LIMIT 3000`, a.workspaceId)
      .filter((t) => (num !== undefined && String(t.number) === num) || hit(t.title)).slice(0, 12);
    const found = routines.list(a.workspaceId).filter((r) => hit(r.name)).slice(0, 6).map((r) => ({ id: r.id, name: r.name, status: r.status }));
    // agentes: o mesmo critério da busca rápida (todas as palavras em nome, papel e setor), ordenados antes de cortar
    return { tasks, routines: found, agents: searchAgents(db, a.workspaceId, (req.query as { q: string }).q) };
  });

  app.post('/api/tasks', {
    schema: { body: { type: 'object', additionalProperties: false, required: ['title'], properties: {
      title: S.str(200, 1), description: S.str(8000), boardId: S.id('brd'), columnId: S.id('col'), agentId: S.id('agt'), dueOn: dueSchema } } },
  }, async (req, reply) => {
    const a = auth(req);
    const b = req.body as { title: string; description?: string; boardId?: string; columnId?: string; agentId?: string; dueOn?: string | null };
    // sem quadro: com responsável vai para a equipe (é um pedido a ela); sem, fica nas suas tarefas
    const boardId = b.boardId ?? (b.agentId ? defaultBoard(db, a.workspaceId).id : userBoard(db, a.workspaceId).id);
    if (b.boardId && boardAudience(db, a.workspaceId, b.boardId) === 'team' && !b.agentId) {
      throw new HttpError(409, 'team_board_auto', 'O quadro da equipe é automático: peça pela conversa ou envie uma tarefa sua à equipe.');
    }
    // sem prazo escolhido, vale o que o título disser ("pagar a conta até sexta")
    const dueOn = b.dueOn !== undefined ? b.dueOn : parseDue(b.title, workspaceTz(db, a.workspaceId));
    const t = createTask(db, bus, a.workspaceId, { type: 'user', id: a.userId }, { ...b, boardId, origin: 'manual', dueOn });
    return reply.status(201).send(t);
  });

  app.get('/api/tasks/:id', { schema: { params: idParams('tsk') } }, async (req) => {
    const a = auth(req);
    const taskId = (req.params as { id: string }).id;
    const task = getTask(db, a.workspaceId, taskId);
    // o último envio ao aplicativo que falhou: card novo ainda não tem vínculo para guardar o motivo
    const envio = db.get<{ last_error: string | null }>("SELECT last_error FROM mirror_outbox WHERE task_id = ? AND workspace_id = ? AND status = 'falhou' ORDER BY created_at DESC LIMIT 1", taskId, a.workspaceId)?.last_error ?? null;
    const link = db.get('SELECT external_id, external_version, external_extra, sync_state, conflict, last_seen_at FROM task_links WHERE task_id = ? AND workspace_id = ?', taskId, a.workspaceId);
    const proposals = db.all(
      `SELECT p.id, p.related_task_id, t.number AS related_number, t.title AS related_title, p.reason, p.score, p.status
         FROM link_proposals p JOIN tasks t ON t.id = p.related_task_id WHERE p.task_id = ? AND p.workspace_id = ?`, taskId, a.workspaceId);
    // evidência de origem: só resumo mínimo; quem vê o card não vê o histórico completo da fonte
    const source = task.source_event_id ? db.get(
      `SELECT e.id, c.kind AS platform, e.is_fixture, e.received_at, e.status, e.text_excerpt FROM source_events e JOIN connections c ON c.id = e.connection_id
        WHERE e.id = ? AND e.workspace_id = ?`, task.source_event_id, a.workspaceId) : null;
    const runs = db.all('SELECT id, agent_id, status, mode, created_at, finished_at FROM runs WHERE task_id = ? AND workspace_id = ? ORDER BY created_at DESC LIMIT 20', taskId, a.workspaceId);
    const files = taskFiles(db, a.workspaceId, taskId);
    const result = results.latest(a.workspaceId, taskId);
    const parse = <T>(v: string, d: T): T => { try { return JSON.parse(v) as T; } catch { return d; } };
    const ops = operations.forTask(a.workspaceId, taskId).slice(0, 10).map((o) => ({
      id: o.id, op: o.op, status: o.status, error: o.error, durationMs: o.duration_ms, createdAt: o.created_at,
      referencia: parse<{ referencia?: string }>(o.params, {}).referencia ?? null, outputs: parse<string[]>(o.outputs, []),
    }));
    const team = boardAudience(db, a.workspaceId, task.board_id) === 'team';
    const ws = (task.work_state ?? 'solicitada') as WorkState;
    const kind = team ? results.kindOf(a.workspaceId, taskId) : null;
    const work = team && kind ? {
      state: ws, label: WORK_LABEL[ws], kind, kindLabel: KIND_LABEL[kind], requiresApproval: !!Number(task.requires_approval),
      result: result ? { id: result.id, state: result.state, kind: result.kind, justification: result.justification, criteria: result.criteriaList, decidedBy: result.decided_by,
        decidedAt: result.decided_at, deliverables: Array.isArray(result.evidenceData.deliverables) ? result.evidenceData.deliverables : [], mode: result.evidenceData.mode ?? null } : null,
    } : null;
    // o fio do pedido: as etapas do plano, a conversa de onde veio (quem entrega) e a pergunta do agente, se houver
    const steps = stepsOf(db, taskId).map((x) => ({ position: x.position, agentId: x.agent_id, title: x.title, short: etapaCurta(x.title), status: x.status, doneAt: x.done_at }));
    const origin = db.get<{ conversation_id: string | null; purpose: string | null; deliver_agent_id: string | null }>('SELECT conversation_id, purpose, deliver_agent_id FROM tasks WHERE id = ?', taskId);
    const conv = origin?.conversation_id ? db.get<{ id: string; agent_id: string; owner_user_id: string }>('SELECT id, agent_id, owner_user_id FROM conversations WHERE id = ?', origin.conversation_id) : null;
    const delivered = conv ? !!db.get("SELECT 1 AS x FROM audit_events WHERE target_type = 'task' AND target_id = ? AND action = 'task.delivery'", taskId) : false;
    // a pergunta que o agente fez; sem pergunta (o sistema parou o card: arquivo faltando…), o que falta
    const question = result?.state === 'aguardando_info' && typeof result.evidenceData.pergunta === 'string' ? result.evidenceData.pergunta : null;
    const missing = result?.state === 'aguardando_info' && !question ? result.justification : null;
    // a linha para a pessoa ("Para você decidir: …") vai na faixa de decisão: no histórico, a entrega aparece sem ela
    // as frases fixas do sistema vão também com código (result_t): a tela traduz
    const log = comTextoDoResultado(taskLog(db, a.workspaceId, taskId) as Array<{ actor_type: string; actor_id: string | null; action: string; evidence: string | null; result: string }>).map((e) => {
      if (!e.evidence || !/"output"/.test(e.evidence)) return e;
      try {
        const ev = JSON.parse(e.evidence) as { output?: unknown };
        return typeof ev.output === 'string' ? { ...e, evidence: JSON.stringify({ ...ev, output: semLinhaParaVoce(ev.output) }) } : e;
      } catch { return e; }
    });
    const review = reviews.latest(a.workspaceId, taskId);
    // nome e cor de todos os agentes citados no card (desativados também), sem a equipe inteira na tela
    const cited = agentsLite(db, a.workspaceId, [task.agent_id, ...steps.map((x) => x.agentId), conv?.agent_id, origin?.deliver_agent_id, ...(runs as Array<{ agent_id: string }>).map((r) => r.agent_id),
      ...log.filter((e) => e.actor_type === 'agent').map((e) => e.actor_id), review?.reviewer_id, review?.producer_id]);
    const agents = Object.fromEntries([...cited].map(([id, x]) => [id, { name: x.name, color: x.color }]));
    const queue = team ? teamwork.queueInfo(a.workspaceId, taskId) : null;
    return { task, log, envio, link: link ?? null, proposals, source, runs, review,
      // o que a pessoa vê de cara: a situação e a frase exata do que decide (ou do que foi feito), pelos fatos registrados
      resumo: team ? resumoDaTarefa(db, a.workspaceId, taskId, { queue }) : null,
      // a entrega no modelo (modelos-entrega.ts): o topo do painel (tipo e itens curtos) e o diálogo "Ver detalhes"
      modelo: team ? modeloDaTarefa(db, a.workspaceId, taskId) : null,
      agents, reviewer: reviewerFor(db, a.workspaceId, task.agent_id),
      files: { inputs: files.filter((x) => x.role === 'entrada'), deliverables: files.filter((x) => x.role === 'entregavel') }, operations: ops, work,
      queue,
      column: db.get<{ name: string }>('SELECT name FROM columns WHERE id = ?', task.column_id)?.name ?? null,
      // o código fixo da coluna (todo, doing, with_you, done; null em quadro espelhado): a tela decide por ele, não pelo nome
      columnKey: chaveDaColuna(db, task.column_id),
      // aberto de fora do quadro ("aguardando você", uma conversa): a tela escolhe o modo pelo quadro do card
      board: db.get<{ audience: string; origin: string; source: string | null }>('SELECT b.audience, b.origin, i.kind AS source FROM boards b LEFT JOIN integrations i ON i.id = b.connection_id WHERE b.id = ?', task.board_id) ?? null,
      steps, question, missing,
      // cards que nasceram deste (ajuda pedida, o card enviado à equipe): cancelar este leva junto, e a tela avisa antes
      children: db.all<{ number: number; title: string }>('SELECT number, title FROM tasks WHERE parent_task_id = ? AND archived = 0 ORDER BY number', taskId),
      // ações numa conta pedidas neste card, esperando o seu clique (o mesmo cartão da conversa e de "aguardando você")
      // o comando para aprovar: a frase simples, o risco e o comando só em `detalhe` (aprovacao-cartao.ts)
      conexoes: db.all<{ id: string; kind: string; summary: string; payload?: string | null; created_at: string }>(`SELECT p.id, p.kind, p.summary, CASE WHEN p.kind = 'aprovacao' THEN p.payload END AS payload, p.created_at FROM agent_proposals p JOIN runs r ON r.id = p.run_id
        WHERE r.task_id = ? AND p.workspace_id = ? AND p.kind IN ('conexao', 'depois_de_ler', 'aprovacao', 'gestao') AND p.status = 'proposed' ORDER BY p.created_at`, taskId, a.workspaceId)
        .map(({ payload, ...c }) => {
          const v = payload ? vistaDaAprovacao(payload) : null;
          return v ? { ...c, summary: v.resumo, summary_t: v.resumo_t, detalhe: v.detalhe, ...(v.risco ? { risco: v.risco, risco_t: v.risco_t } : {}), ...(v.liberavel ? { liberavel: true } : {}) } : c;
        }),
      // perguntas do agente e pedidos de chave ou senha feitos neste card (cartoes.ts), esperando você: o mesmo cartão da conversa
      cartoes: db.all<{ id: string; kind: string; summary: string; payload: string; status: string; result: string | null; created_at: string }>(`SELECT p.id, p.kind, p.summary, p.payload, p.status, p.result, p.created_at
        FROM agent_proposals p JOIN runs r ON r.id = p.run_id WHERE r.task_id = ? AND p.workspace_id = ? AND p.kind IN ('question', 'segredo') AND p.status = 'proposed' ORDER BY p.created_at, p.rowid`, taskId, a.workspaceId),
      // trabalho contínuo ligado neste card (meta com juiz, repetir, checagem, revisão independente)
      comandos: comandos.listar(a.workspaceId, { taskId }),
      origin: conv ? { conversationId: conv.owner_user_id === a.userId ? conv.id : null, agentId: conv.agent_id, deliverAgentId: origin?.deliver_agent_id ?? conv.agent_id, purpose: origin?.purpose ?? null, delivered } : null };
  });

  // "Aprovar" (ou "Recusar") de uma vez as ações numa conta que o card espera: só as que a tela mostrou (ids), cada uma
  // pela mesma conferência do clique avulso (conexoes/servico.ts), e o card volta a andar uma vez só, depois da última.
  // Chegou outra depois da leitura: nada é decidido (409 'mudou') e a tela relê — a pessoa vê destino e texto antes.
  // A proteção "depois de ler" (abrir um site, rodar um programa) fica fora do lote: é decidida uma a uma
  app.post('/api/tasks/:id/cartoes', {
    schema: { params: idParams('tsk'), body: { type: 'object', additionalProperties: false, required: ['decision', 'ids'], properties: {
      decision: { enum: ['apply', 'reject'] }, ids: { type: 'array', minItems: 1, maxItems: 100, uniqueItems: true, items: { type: 'string', minLength: 1, maxLength: 64 } } } } },
  }, async (req) => {
    const a = owner(req);
    const taskId = (req.params as { id: string }).id;
    getTask(db, a.workspaceId, taskId);
    const { decision, ids } = req.body as { decision: 'apply' | 'reject'; ids: string[] };
    const cartoes = db.all<{ id: string }>(`SELECT p.id FROM agent_proposals p JOIN runs r ON r.id = p.run_id
      WHERE r.task_id = ? AND p.workspace_id = ? AND p.kind = 'conexao' AND p.status = 'proposed' ORDER BY p.created_at`, taskId, a.workspaceId);
    const vistos = new Set(ids);
    if (cartoes.some((c) => !vistos.has(c.id))) {
      throw new HttpError(409, 'mudou', 'Chegou outro pedido neste card depois que você abriu: confira o que vai acontecer e decida de novo.');
    }
    const alvo = cartoes.filter((c) => vistos.has(c.id));
    if (!alvo.length) throw new HttpError(409, 'decided', 'Nada esperando a sua decisão neste card.');
    const feitos: Array<{ id: string; status: string; result: string }> = [];
    segurando.add(taskId);
    try {
      for (const c of alvo) {
        try {
          feitos.push({ id: c.id, ...(await conexoes.decidirProposta(a.workspaceId, a.userId, c.id, decision)) });
        } catch (e) {
          if (e instanceof HttpError && e.status === 409) continue; // já decidido noutro lugar (a conversa, "Aguardando você")
          throw e;
        }
      }
    } finally {
      segurando.delete(taskId);
      if (feitos.length) retomarCard(a.workspaceId, taskId);
    }
    // todos já tinham sido decididos noutro lugar: nada foi aprovado agora
    if (!feitos.length) throw new HttpError(409, 'decided', 'Já decidido noutro lugar: nada mudou agora.');
    return { results: feitos };
  });

  // "Pôr para trabalhar": o card da equipe vai para o agente agora (com ou sem o andamento automático)
  app.post('/api/tasks/:id/work', { schema: { params: idParams('tsk') } }, async (req, reply) => {
    const a = auth(req);
    const taskId = (req.params as { id: string }).id;
    const runId = teamwork.work(a.workspaceId, taskId, a.userId);
    const r = runId ? null : results.latest(a.workspaceId, taskId);
    return reply.status(202).send({ runId, mode: executor.mode, stopped: r ? { state: r.state, justification: r.justification } : null });
  });

  // ordem da fila da equipe: Prioridade (topo) e arrastar dentro de "A fazer" (antes de outro card, ou no fim)
  app.post('/api/tasks/:id/queue', {
    schema: { params: idParams('tsk'), body: { type: 'object', additionalProperties: false, minProperties: 1, properties: {
      priority: { type: 'boolean' }, before: { anyOf: [S.id('tsk'), { type: 'null' }] }, move: { enum: ['up', 'down'] } } } },
  }, async (req) => {
    const a = auth(req);
    return teamwork.arrange(a.workspaceId, (req.params as { id: string }).id, a.userId, req.body as { priority?: boolean; before?: string | null; move?: 'up' | 'down' });
  });

  // a sua resposta a um card que espera você (do card, de "aguardando você" ou da conversa): já põe o trabalho para andar
  app.post('/api/tasks/:id/respond', { schema: { params: idParams('tsk'), body: respondSchema } }, async (req) => {
    const a = auth(req);
    const taskId = (req.params as { id: string }).id;
    if (boardAudience(db, a.workspaceId, getTask(db, a.workspaceId, taskId).board_id) !== 'team') throw new HttpError(409, 'not_team', 'Nas suas tarefas, conclua pelo próprio card.');
    const b = req.body as { action: 'answer' | 'approve' | 'return' | 'retry' | 'dismiss'; text?: string };
    return teamwork.respond(a.workspaceId, a.userId, taskId, b.action, b.text ?? null);
  });

  // A decisão item a item no diálogo "Ver detalhes" (modelos-entrega.ts): aprovar marca o item (todos aprovados num card
  // que espera a aprovação: aprova o card, a mesma resposta do "Aprovar"); devolver leva a instrução ao agente pelo mesmo
  // caminho de "Devolver com instruções" (ou de revisar, num card concluído), dizendo de qual item se trata e o que já foi aprovado.
  app.post('/api/tasks/:id/entrega/decidir', {
    schema: { params: idParams('tsk'), body: { type: 'object', additionalProperties: false, required: ['entregaId', 'indice', 'decisao'], properties: {
      entregaId: { type: 'string', pattern: '^ent_[A-Za-z0-9_-]{8,64}$' }, indice: { type: 'integer', minimum: 0, maximum: 7 },
      decisao: { enum: ['aprovado', 'devolvido'] }, instrucao: S.str(2000) } } },
  }, async (req) => {
    const a = auth(req);
    const taskId = (req.params as { id: string }).id;
    const task = getTask(db, a.workspaceId, taskId);
    if (boardAudience(db, a.workspaceId, task.board_id) !== 'team') throw new HttpError(409, 'not_team', 'Só os cards da equipe têm entrega.');
    const b = req.body as { entregaId: string; indice: number; decisao: 'aprovado' | 'devolvido'; instrucao?: string };
    const reg = ultimaEntrega(db, a.workspaceId, taskId);
    if (!reg || reg.id !== b.entregaId) throw new HttpError(409, 'mudou', 'A entrega mudou: abra de novo.');
    if (reg.entrega.tipo !== 'decisao' || b.indice >= reg.entrega.itens.length) throw new HttpError(400, 'indice', 'Item desconhecido.');
    const itens = reg.entrega.itens;
    const instrucao = (b.instrucao ?? '').trim();
    if (b.decisao === 'devolvido' && instrucao.length < 3) throw new HttpError(400, 'instrucao', 'Diga o que ajustar.');
    const decisoes = marcarDecisao(db, a.workspaceId, reg.id, b.indice, b.decisao);
    audit(db, bus, { workspaceId: a.workspaceId, actorType: 'user', actorId: a.userId, action: 'task.entrega_item', targetType: 'task', targetId: taskId,
      evidence: { indice: b.indice, decisao: b.decisao }, result: `${b.decisao === 'aprovado' ? 'Aprovado' : 'Devolvido'}: ${itens[b.indice].titulo}` });
    let result: string | null = null;
    if (b.decisao === 'devolvido') {
      const ja = itens.filter((_, i) => decisoes[String(i)] === 'aprovado').map((x) => `“${x.titulo}”`);
      const texto = `Sobre o item “${itens[b.indice].titulo}”: ${instrucao}${ja.length ? `\nJá aprovado pela pessoa (mantenha): ${ja.join(', ')}.` : ''}`;
      result = Number(task.completed) ? teamwork.revise(a.workspaceId, a.userId, taskId, texto).result : teamwork.respond(a.workspaceId, a.userId, taskId, 'return', texto).result;
    } else if (itens.every((_, i) => decisoes[String(i)] === 'aprovado') && !Number(task.completed) && ['aguardando_aprovacao', 'revisao'].includes(task.work_state ?? '')) {
      result = teamwork.respond(a.workspaceId, a.userId, taskId, 'approve', null).result;
    }
    bus.publish(a.workspaceId, 'tasks.changed', { id: taskId });
    return { decisoes, result };
  });

  // Modelos de entrega (modelos-entrega.ts): os ativos, ajustar as partes livres e voltar aos originais. As mesmas rotas
  // servem à tela de Configurações e ao coordenador (config.gestao: entram no catálogo da gestão sozinhas). Ajustar
  // muda o que a equipe entrega: pede o cartão da pessoa; restaurar é voltar ao seguro de fábrica, vai direto.
  app.get('/api/modelos-entrega', { config: { gestao: { id: 'modelos-entrega.ver', area: 'ajustes', rotulo: 'Ver os modelos de entrega (o formato do que a equipe entrega à pessoa) e o que foi personalizado', aprova: false } } },
    async (req) => modelosAtivos(db, auth(req).workspaceId));
  app.put('/api/modelos-entrega', {
    schema: { body: { type: 'object', additionalProperties: false, required: ['tipo'], properties: {
      tipo: { enum: [...TIPOS] }, tom: S.str(200), instrucao: S.str(400),
      campos: { type: 'array', maxItems: 4, items: { type: 'object', additionalProperties: false, required: ['chave', 'rotulo'], properties: { chave: S.str(31, 2), rotulo: S.str(80, 2), obrigatorio: { type: 'boolean' } } } },
      remover: { type: 'array', maxItems: 10, items: S.str(31, 1) } } } },
    config: { gestao: { id: 'modelos-entrega.ajustar', area: 'ajustes', rotulo: 'Ajustar as partes livres de um modelo de entrega (tipo: decisao, entrega, relatorio, pergunta ou bloqueio): campos a mais (ex.: valor em R$), o tom, uma instrução curta. O essencial é travado', aprova: true } },
  }, async (req) => {
    const a = owner(req);
    const b = req.body as PedidoAjuste;
    ajustarModelo(db, a.workspaceId, b);
    audit(db, bus, { workspaceId: a.workspaceId, actorType: 'user', actorId: a.userId, action: 'entrega.modelo_ajustado', targetType: 'workspace', targetId: a.workspaceId,
      evidence: { tipo: b.tipo, campos: (b.campos ?? []).map((c) => c.chave), remover: b.remover ?? [], tom: !!b.tom, instrucao: !!b.instrucao }, result: `modelo de entrega “${b.tipo}” ajustado` });
    bus.publish(a.workspaceId, 'settings.changed', {});
    return modelosAtivos(db, a.workspaceId);
  });
  app.post('/api/modelos-entrega/restaurar', {
    schema: { body: { type: 'object', additionalProperties: false, properties: { tipo: { enum: [...TIPOS] } } } },
    config: { gestao: { id: 'modelos-entrega.restaurar', area: 'ajustes', rotulo: 'Voltar aos modelos de entrega originais (todos, ou só um tipo)', aprova: false } },
  }, async (req) => {
    const a = owner(req);
    const tipo = (req.body as { tipo?: TipoEntrega } | undefined)?.tipo;
    restaurarModelos(db, a.workspaceId, tipo);
    audit(db, bus, { workspaceId: a.workspaceId, actorType: 'user', actorId: a.userId, action: 'entrega.modelos_restaurados', targetType: 'workspace', targetId: a.workspaceId,
      evidence: { tipo: tipo ?? 'todos' }, result: tipo ? `modelo de entrega “${tipo}” de volta ao original` : 'modelos de entrega de volta aos originais' });
    bus.publish(a.workspaceId, 'settings.changed', {});
    return modelosAtivos(db, a.workspaceId);
  });

  // exigir a sua aprovação antes de concluir (mesmo com o resultado validado)
  app.put('/api/tasks/:id/approval', {
    schema: { params: idParams('tsk'), body: { type: 'object', additionalProperties: false, required: ['required'], properties: { required: { type: 'boolean' } } } },
  }, async (req) => {
    const a = auth(req);
    const t = getTask(db, a.workspaceId, (req.params as { id: string }).id);
    const on = (req.body as { required: boolean }).required;
    db.run('UPDATE tasks SET requires_approval = ?, updated_at = ? WHERE id = ? AND workspace_id = ?', on ? 1 : 0, new Date().toISOString(), t.id, a.workspaceId);
    audit(db, bus, { workspaceId: a.workspaceId, actorType: 'user', actorId: a.userId, action: 'task.requires_approval', targetType: 'task', targetId: t.id, evidence: { required: on },
      result: on ? 'conclusão só com a sua aprovação' : 'conclusão automática quando o resultado for validado' });
    bus.publish(a.workspaceId, 'tasks.changed', { id: t.id });
    return { required: on };
  });

  // revisão socrática: Sócrates pergunta ao responsável pela tarefa, em rodadas limitadas
  // Treinar -------------------------------------------------------------------------------------------------
  // Memória longa do agente (rc.27): o que ele sabe da pessoa, as notas dele e as anotações esperando a aprovação
  const memoriaDo = (ws: string, agentId: string) => {
    if (!db.get('SELECT 1 AS x FROM agents WHERE id = ? AND workspace_id = ?', agentId, ws)) throw new HttpError(404, 'not_found', 'Agente não encontrado.');
    const perfil = perfis.perfilPronto(ws, agentId)?.nome ?? null;
    const c = motors.control(ws);
    return { perfil, c: perfil && c?.memoria && c.decidirMemoria ? c : null };
  };
  app.get('/api/agents/:id/memoria', { schema: { params: idParams('agt') } }, async (req) => {
    const a = owner(req);
    const { perfil, c } = memoriaDo(a.workspaceId, (req.params as { id: string }).id);
    // ainda sem o perfil (motor de antes, ou preparando o agente): a tela diz que a memória começa quando ele estiver pronto
    if (!perfil || !c) return { pronta: false, notas: '', pessoa: '', pendentes: [] };
    try { return { pronta: true, ...(await c.memoria!(perfil)) }; }
    catch (err) { throw new HttpError(503, 'memory_unavailable', paraTela(err instanceof Error ? err.message : '', 'A equipe não respondeu agora. Tente de novo daqui a pouco.')); }
  });
  app.post('/api/agents/:id/memoria/:pid', {
    schema: { params: { type: 'object', required: ['id', 'pid'], properties: { id: S.id('agt'), pid: { type: 'string', pattern: '^[A-Za-z0-9_-]{1,40}$' } } },
      body: { type: 'object', additionalProperties: false, required: ['aprovar'], properties: { aprovar: { type: 'boolean' } } } },
  }, async (req) => {
    const a = owner(req);
    const p = req.params as { id: string; pid: string };
    const { aprovar } = req.body as { aprovar: boolean };
    const { perfil, c } = memoriaDo(a.workspaceId, p.id);
    if (!perfil || !c) throw new HttpError(409, 'no_profile', 'A memória deste agente ainda não está pronta.');
    try { await c.decidirMemoria!(perfil, p.pid, aprovar); }
    catch (err) { throw new HttpError(err instanceof HermesError && err.status === 400 ? 409 : 503, 'memory_decide', paraTela(err instanceof Error ? err.message : '', 'A equipe não respondeu agora. Tente de novo daqui a pouco.')); }
    audit(db, bus, { workspaceId: a.workspaceId, actorType: 'user', actorId: a.userId, action: aprovar ? 'agent.memory.approve' : 'agent.memory.discard', targetType: 'agent', targetId: p.id,
      evidence: { pendingId: p.pid }, result: aprovar ? 'anotação aprovada: entra na memória do agente' : 'anotação recusada' });
    bus.publish(a.workspaceId, 'agents.memoria', { id: p.id });
    return { pronta: true, ...(await c.memoria!(perfil)) };
  });

  // Ajudantes temporários dos agentes (subagentes do motor): ligados por padrão, com poucos ao mesmo tempo (cada um é uma
  // conversa a mais com o modelo: custa). A escolha vale para todos os agentes do workspace, no próximo pedido.
  app.put('/api/team/ajudantes', {
    schema: { body: { type: 'object', additionalProperties: false, required: ['ligado', 'max'], properties: { ligado: { type: 'boolean' }, max: { type: 'integer', minimum: AJUDANTES_MIN, maximum: AJUDANTES_MAX } } } },
  }, async (req) => {
    const a = owner(req);
    const v = gravarAjudantes(db, a.workspaceId, req.body as { ligado: boolean; max: number });
    audit(db, bus, { workspaceId: a.workspaceId, actorType: 'user', actorId: a.userId, action: 'team.helpers', evidence: { ...v },
      result: v.ligado ? `ajudantes temporários ligados (até ${v.max} ao mesmo tempo)` : 'ajudantes temporários desligados' });
    bus.publish(a.workspaceId, 'agents.changed', {});
    return v;
  });

  app.get('/api/agents/:id/trainings', { schema: { params: idParams('agt') } }, async (req) => {
    const a = owner(req);
    return trainings.list(a.workspaceId, (req.params as { id: string }).id);
  });
  app.post('/api/agents/:id/trainings', {
    schema: { params: idParams('agt'), body: { type: 'object', additionalProperties: false, properties: {
      request: S.str(cfg.maxInputChars), title: S.str(120), fileIds: { type: 'array', items: S.id('art') }, links: { type: 'array', items: S.str(2000) },
      skillId: S.id('skl') } } },
  }, async (req, reply) => {
    const a = owner(req);
    const b = req.body as { request?: string; title?: string; fileIds?: string[]; links?: string[]; skillId?: string };
    return reply.status(201).send(await trainings.start(a.workspaceId, a.userId, (req.params as { id: string }).id, { request: b.request ?? '', title: b.title, fileIds: b.fileIds, links: b.links, skillId: b.skillId ?? null }));
  });
  app.post('/api/trainings/:id/decision', {
    schema: { params: idParams('trn'), body: { type: 'object', additionalProperties: false, required: ['decision'], properties: { decision: { enum: ['aprovar', 'descartar'] } } } },
  }, async (req) => {
    const a = owner(req);
    return trainings.decide(a.workspaceId, a.userId, (req.params as { id: string }).id, (req.body as { decision: 'aprovar' | 'descartar' }).decision);
  });
  app.get('/api/agent-skills/:id', { schema: { params: idParams('skl') } }, async (req) => trainings.skillView(owner(req).workspaceId, (req.params as { id: string }).id));
  app.post('/api/agent-skills/:id', {
    schema: { params: idParams('skl'), body: { type: 'object', additionalProperties: false, required: ['action'], properties: {
      action: { enum: ['desativar', 'ativar', 'remover', 'restaurar'] }, version: { type: 'integer', minimum: 1 } } } },
  }, async (req) => {
    const a = owner(req);
    const b = req.body as { action: 'desativar' | 'ativar' | 'remover' | 'restaurar'; version?: number };
    return trainings.skillAction(a.workspaceId, a.userId, (req.params as { id: string }).id, b.action, b.version);
  });

  app.post('/api/tasks/:id/review', { schema: { params: idParams('tsk') } }, async (req, reply) => {
    const a = auth(req);
    const r = reviews.start(a.workspaceId, (req.params as { id: string }).id, a.userId);
    return reply.status(202).send({ ...r, maxRounds: cfg.reviewMaxRounds, mode: executor.mode });
  });

  app.patch('/api/tasks/:id', {
    schema: { params: idParams('tsk'), body: { type: 'object', additionalProperties: false, properties: {
      title: S.str(200, 1), description: S.str(8000), columnId: S.id('col'), agentId: { anyOf: [S.id('agt'), { type: 'null' }] },
      completed: { type: 'boolean' }, archived: { type: 'boolean' }, expectedRevision: { type: 'integer', minimum: 1 }, dueOn: dueSchema } } },
  }, async (req) => {
    const a = auth(req);
    const taskId = (req.params as { id: string }).id;
    // o quadro da equipe é dos agentes: você acompanha (e conversa), não edita — só o nome do card é seu, se quiser
    // dar outro (e a coordenação não troca mais sozinha: card-title.ts)
    const onlyTitle = Object.keys(req.body as object).every((k) => k === 'title' || k === 'expectedRevision') && (req.body as { title?: string }).title !== undefined;
    if (!onlyTitle && boardAudience(db, a.workspaceId, getTask(db, a.workspaceId, taskId).board_id) === 'team') {
      throw new HttpError(409, 'team_board_readonly', 'O quadro da equipe é automático: para mudar algo, fale com a coordenação.');
    }
    return updateTask(db, bus, a.workspaceId, { type: 'user', id: a.userId }, taskId, req.body as object);
  });

  // Cancelar pelo próprio card (seu ou da equipe): o clique, depois de confirmar na tela, é a sua decisão
  app.post('/api/tasks/:id/cancel', {
    schema: { params: idParams('tsk'), body: { type: 'object', additionalProperties: false, properties: { reason: S.str(200) } } },
  }, async (req) => {
    const a = owner(req);
    return cancelCard(a.workspaceId, a.userId, (req.params as { id: string }).id, ((req.body as { reason?: string } | undefined)?.reason ?? '').trim());
  });

  // "Enviar à equipe": uma tarefa sua vira card no quadro da equipe, encaminhado pela coordenação
  app.post('/api/tasks/:id/send-to-team', { schema: { params: idParams('tsk') } }, async (req, reply) => {
    const a = auth(req);
    const src = getTask(db, a.workspaceId, (req.params as { id: string }).id);
    if (boardAudience(db, a.workspaceId, src.board_id) !== 'user') throw new HttpError(409, 'not_user_task', 'só tarefas suas podem ser enviadas à equipe');
    const already = db.get<{ number: number }>('SELECT number FROM tasks WHERE parent_task_id = ? AND archived = 0', src.id);
    if (already) throw new HttpError(409, 'already_sent', `já enviada: card #${already.number} no quadro da equipe`);
    const t = routeTeamTask(db, bus, a.workspaceId, { type: 'user', id: a.userId }, { title: src.title, description: src.description, parentTaskId: src.id, dueOn: src.due_on });
    for (const x of taskFiles(db, a.workspaceId, src.id).filter((y) => y.role === 'entrada')) linkFile(db, a.workspaceId, t.id, x.id, 'entrada');
    return reply.status(201).send(t);
  });

  app.post('/api/link-proposals/:id', {
    schema: { params: idParams('lnk'), body: { type: 'object', additionalProperties: false, required: ['decision'], properties: { decision: { enum: ['confirmed', 'rejected', 'proposed'] } } } },
  }, async (req) => {
    const a = auth(req);
    decideLinkProposal(db, bus, a.workspaceId, a.userId, (req.params as { id: string }).id, (req.body as { decision: 'confirmed' | 'rejected' | 'proposed' }).decision);
    return { ok: true };
  });

  // Conversas ---------------------------------------------------------------------------------------
  app.get('/api/conversations', {
    schema: { querystring: { type: 'object', additionalProperties: false, properties: { agentId: S.id('agt') } } },
  }, async (req) => {
    const a = auth(req);
    return listConversations(db, a.workspaceId, a.userId, (req.query as { agentId?: string }).agentId);
  });

  // atalho de conversas: da que você ativou por último para a mais antiga (o que os agentes escrevem sozinhos não conta)
  app.get('/api/conversations/recent', async (req) => {
    const a = auth(req);
    return recentConversations(db, a.workspaceId, a.userId);
  });

  app.post('/api/conversations', {
    schema: { body: { type: 'object', additionalProperties: false, required: ['agentId'], properties: { agentId: S.id('agt'), title: S.str(80) } } },
  }, async (req, reply) => {
    const a = auth(req);
    const b = req.body as { agentId: string; title?: string };
    return reply.status(201).send(createConversation(db, a.workspaceId, a.userId, b.agentId, b.title));
  });

  app.get('/api/conversations/:id/messages', { schema: { params: idParams('cnv') } }, async (req) => {
    const a = auth(req);
    return listMessages(db, a.workspaceId, a.userId, (req.params as { id: string }).id);
  });

  app.post('/api/conversations/:id/messages', {
    schema: { params: idParams('cnv'), body: { type: 'object', additionalProperties: false, required: ['text', 'clientRequestId'], properties: {
      text: S.str(cfg.maxInputChars), clientRequestId: S.str(64, 8), queue: { type: 'boolean' },
      attachments: { type: 'array', maxItems: 20, items: S.id('art') }, replyTo: S.id('msg'),
      // conversa por voz (rc.41): a tela avisa que a resposta vai ser falada (o agente responde curto e sem formatação)
      voz: { type: 'boolean' } } } },
  }, async (req, reply) => {
    const a = auth(req);
    const b = req.body as { text: string; clientRequestId: string; queue?: boolean; attachments?: string[]; replyTo?: string; voz?: boolean };
    // rc.51: "Ergon, bloquear sistema" escrito ou falado no app trava o Ergon para a pessoa (a ponte confere antes, na dela)
    if (!req.headers['x-ergon-ponte'] && !req.headers['x-ergon-gestao'] && freio(db, bus, a.workspaceId, a.userId, b.text, 'app') === 'bloqueou') {
      reply.clearCookie(COOKIE, { path: '/' });
      return reply.status(200).send({ messageId: null, runId: null, summary: null, replayed: false, queued: false, bloqueado: true });
    }
    // na conversa de preparo de uma rotina, a coordenação recebe o contexto do preparo (e a mensagem não vira tarefa)
    const convId = (req.params as { id: string }).id;
    // sala (rc.42): tem a rota dela (menções e cessões que a tela formou); por aqui, nem comando nem mensagem
    getConversation(db, a.workspaceId, a.userId, convId);
    if (ehSala(db, convId)) throw new HttpError(409, 'sala', 'Esta conversa é uma sala: escreva por ela.');
    const note = routines.channelFor(convId);
    // atalho digitado (/meta, /repetir, /checagem, /comentar, /revisao e os nomes originais /goal, /loop, /heartbeat, /btw,
    // /review, em qualquer idioma): vira o comando, não uma mensagem para o agente
    const atalho = !b.attachments?.length ? parseComando(b.text) : null;
    if (atalho) {
      const r = await comandos.executar(a.workspaceId, a.userId, { conversationId: convId }, { tipo: atalho.tipo, texto: atalho.texto, criterio: atalho.criterio, intervaloS: atalho.intervaloS, parar: atalho.parar });
      // comentário sem trabalho em andamento: segue como mensagem normal (o agente lê e responde)
      if (r.codigo !== 'sem_trabalho') return reply.status(200).send({ messageId: null, runId: r.runId ?? null, summary: null, replayed: false, queued: false, comando: r });
      const m = sendMessage(db, bus, executor, a.workspaceId, a.userId, convId, atalho.texto, b.clientRequestId, cfg.maxConversationMessages, cfg.maxInputChars, { note, plain: !!note, queue: !!b.queue, replyTo: b.replyTo ?? null });
      return reply.status(m.replayed ? 200 : 201).send({ ...m, comando: r });
    }
    // pergunta do agente aberta nesta conversa: o que a pessoa digitou é a resposta (fecha os cartões e o agente segue
    // com ela), não um pedido novo na fila
    const abertas = !b.attachments?.length && b.text.trim() ? cartoes.perguntasAbertas(a.workspaceId, convId) : [];
    if (abertas.length) {
      const m = registrarRespostaDigitada(db, bus, a.workspaceId, a.userId, convId, b.text, b.clientRequestId);
      if (!m.replayed) for (const pid of abertas) { try { cartoes.responderPergunta(a.workspaceId, a.userId, pid, b.text.trim()); } catch { /* respondida no meio tempo */ } }
      return reply.status(m.replayed ? 200 : 201).send({ messageId: m.messageId, runId: null, summary: 'resposta à pergunta do agente', replayed: m.replayed, queued: false, respondeu: abertas.length });
    }
    // queue: com o agente ainda respondendo, a mensagem espera na fila da conversa (Ctrl+Enter) em vez de ser recusada
    const r = sendMessage(db, bus, executor, a.workspaceId, a.userId, convId, b.text, b.clientRequestId, cfg.maxConversationMessages, cfg.maxInputChars, { note, plain: !!note, queue: !!b.queue, attachments: b.attachments ?? [], replyTo: b.replyTo ?? null, voz: b.voz === true });
    return reply.status(r.replayed ? 200 : 201).send(r);
  });

  // "Revisar": a entrega (concluída ou esperando você) volta para a equipe numa nova rodada, no mesmo card
  app.post('/api/tasks/:id/revise', {
    schema: { params: idParams('tsk'), body: { type: 'object', additionalProperties: false, required: ['text'], properties: { text: S.str(cfg.maxInputChars, 3) } } },
  }, async (req) => {
    const a = owner(req);
    return teamwork.revise(a.workspaceId, a.userId, (req.params as { id: string }).id, (req.body as { text: string }).text);
  });

  app.post('/api/conversations/:id/read', { schema: { params: idParams('cnv') } }, async (req) => {
    const a = auth(req);
    markRead(db, bus, a.workspaceId, a.userId, (req.params as { id: string }).id);
    return { ok: true };
  });
  // fixar, renomear, arquivar ou marcar como não lida um assunto
  app.patch('/api/conversations/:id', {
    schema: { params: idParams('cnv'), body: { type: 'object', additionalProperties: false, minProperties: 1, properties: {
      pinned: { type: 'boolean' }, title: S.str(80, 1), archived: { type: 'boolean' }, unread: { type: 'boolean' } } } },
  }, async (req) => {
    const a = auth(req);
    const b = req.body as { pinned?: boolean; title?: string; archived?: boolean; unread?: boolean };
    const cid = (req.params as { id: string }).id;
    if (b.pinned !== undefined) setPinned(db, bus, a.workspaceId, a.userId, cid, b.pinned);
    if (b.title !== undefined || b.archived !== undefined || b.unread) updateConversation(db, bus, a.workspaceId, a.userId, cid, b);
    return { ok: true };
  });
  app.get('/api/conversations/:id/marks', { schema: { params: idParams('cnv') } }, async (req) => {
    const a = auth(req);
    return marksOf(db, a.workspaceId, a.userId, (req.params as { id: string }).id);
  });
  app.get('/api/conversations/:id/media', { schema: { params: idParams('cnv') } }, async (req) => {
    const a = auth(req);
    return mediaOf(db, a.workspaceId, a.userId, (req.params as { id: string }).id);
  });
  // marcar (ou desmarcar) uma mensagem; bifurcar: novo assunto a partir dela
  app.put('/api/messages/:id/mark', { schema: { params: idParams('msg'), body: { type: 'object', additionalProperties: false, required: ['on'], properties: { on: { type: 'boolean' } } } } }, async (req) => {
    const a = auth(req);
    setMark(db, bus, a.workspaceId, a.userId, (req.params as { id: string }).id, (req.body as { on: boolean }).on);
    return { ok: true };
  });
  app.post('/api/messages/:id/fork', { schema: { params: idParams('msg') } }, async (req, reply) => {
    const a = auth(req);
    return reply.status(201).send(forkFrom(db, bus, a.workspaceId, a.userId, (req.params as { id: string }).id));
  });
  // a busca da lista de conversas: contatos, assuntos, mensagens, arquivos e links
  app.get('/api/search/conversations', {
    schema: { querystring: { type: 'object', additionalProperties: false, required: ['q'], properties: { q: S.str(200), kind: { enum: ['tudo', 'contatos', 'assuntos', 'mensagens', 'arquivos', 'links'] } } } },
  }, async (req) => {
    const a = auth(req);
    const q = req.query as { q: string; kind?: SearchKind };
    return searchAll(db, a.workspaceId, a.userId, q.q, q.kind ?? 'tudo');
  });
  app.post('/api/conversations/:id/retry', { schema: { params: idParams('cnv') } }, async (req) => {
    const a = auth(req);
    return retryLast(db, bus, executor, a.workspaceId, a.userId, (req.params as { id: string }).id);
  });
  app.get('/api/conversations/:id/cards', { schema: { params: idParams('cnv') } }, async (req) => {
    const a = auth(req);
    return activeCardsOf(db, a.workspaceId, a.userId, (req.params as { id: string }).id);
  });
  // mensagem que ainda espera na fila: editar ou tirar (depois que foi ao agente, não muda mais)
  app.patch('/api/messages/:id', {
    schema: { params: idParams('msg'), body: { type: 'object', additionalProperties: false, required: ['text'], properties: { text: S.str(cfg.maxInputChars, 1) } } },
  }, async (req) => {
    const a = auth(req);
    editQueued(db, bus, a.workspaceId, a.userId, (req.params as { id: string }).id, (req.body as { text: string }).text, cfg.maxInputChars);
    return { ok: true };
  });
  app.delete('/api/messages/:id', { schema: { params: idParams('msg') } }, async (req) => {
    const a = auth(req);
    removeQueued(db, bus, a.workspaceId, a.userId, (req.params as { id: string }).id);
    return { ok: true };
  });

  // Execuções -------------------------------------------------------------------------------------
  // a conversa de cada execução vai só para quem é dono dela (OWN_CONVERSATION)
  app.get('/api/runs', async (req) => {
    const a = auth(req);
    return db.all(
      `SELECT r.id, r.agent_id, a.name AS agent_name, r.kind, r.status, r.mode, r.error, ${OWN_CONVERSATION} AS conversation_id, r.task_id, r.created_at, r.started_at, r.finished_at,
              r.tokens_in, r.tokens_out, r.cost_usd, r.hermes_status
         FROM runs r JOIN agents a ON a.id = r.agent_id WHERE r.workspace_id = ? ORDER BY r.created_at DESC LIMIT 50`, a.userId, a.workspaceId);
  });

  app.get('/api/runs/:id', { schema: { params: idParams('run') } }, async (req) => {
    const a = auth(req);
    const r = executor.get(a.workspaceId, (req.params as { id: string }).id);
    const { instructions: _i, lease_owner: _l, ...rest } = r;
    const own = !!r.conversation_id && !!db.get('SELECT 1 AS x FROM conversations WHERE id = ? AND owner_user_id = ?', r.conversation_id, a.userId);
    return { ...rest, conversation_id: own ? r.conversation_id : null };
  });

  // resposta chegando (texto ao vivo e o que o colega faz agora): só para quem é dono da conversa
  app.get('/api/runs/:id/live', { schema: { params: idParams('run') } }, async (req) => {
    const a = auth(req);
    const r = executor.get(a.workspaceId, (req.params as { id: string }).id);
    if (!r.conversation_id) return { text: '', activity: null, status: r.status };
    getConversation(db, a.workspaceId, a.userId, r.conversation_id);
    const l = executor.liveOf(r.id);
    // rc.51 (padronização, ponto 2): o passo de agora em código e o que ele já fez nesta resposta (a linha de andamento)
    return { text: l?.text ?? '', activity: l?.activity ?? null, passo: l?.passo ?? null, detalhe: l?.detalhe ?? null, passos: andamentoDasRespostas(db, a.workspaceId, [r.id]).get(r.id) ?? [], status: r.status };
  });
  // os passos de uma resposta (o que o agente fez), para a linha de andamento aberta
  app.get('/api/runs/:id/passos', { schema: { params: idParams('run') } }, async (req) => {
    const a = auth(req);
    const r = executor.get(a.workspaceId, (req.params as { id: string }).id);
    if (!r.conversation_id) throw new HttpError(404, 'not_found', 'resposta não encontrada');
    getConversation(db, a.workspaceId, a.userId, r.conversation_id);
    return { passos: passosDaResposta(db, a.workspaceId, r.id) };
  });

  // Navegador ao vivo (rc.41, services/navegador.ts): a pessoa vê o navegador do agente e assume o controle. O endereço e o
  // token do motor não saem do servidor; a tela fala só com estas rotas e com o WebSocket aberto por bilhete.
  const sessaoDoCookie = (cabecalho: string | undefined): AuthContext | null => {
    const par = (cabecalho ?? '').split(';').map((x) => x.trim()).find((x) => x.startsWith(`${COOKIE}=`));
    const s = par ? resolveSession(db, decodeURIComponent(par.slice(COOKIE.length + 1)), idleMinutes(db)) : null;
    return s && !s.locked && !personSealed(s) && vault.state() !== 'unprotected' ? s : null;
  };
  const navegador = new Navegador({
    db, bus, origens: cfg.allowedOrigins, controle: (ws) => motors.control(ws),
    execucao: (runId) => db.get<RunRow>('SELECT * FROM runs WHERE id = ?', runId) ?? null,
    sessao: sessaoDoCookie,
    // numa conversa, só a pessoa dona dela; num card, quem é do workspace (a execução já é do workspace da sessão)
    podeVer: (a, r) => { if (r.conversation_id) getConversation(db, a.workspaceId, a.userId, r.conversation_id); else if (!r.task_id) throw notFound('execução'); },
  });
  executor.onFinish((r) => navegador.execucaoTerminou(r.id));
  // Controle do computador (rc.42, services/computador.ts): o Ergon Desktop liga daqui com a sessão da pessoa; o motor pede
  // cada ação pela ponte (/internal/bridge/v1/computador)
  const computador = new Computador({
    db, bus, origens: cfg.allowedOrigins, sessao: sessaoDoCookie, nuvem: cfg.mode === 'cloud',
    // o mesmo interruptor de "Liberar tudo" das Conexões (com a rc.42 "mãos na massa": o do workspace ou o da pessoa)
    liberarTudo: (ws) => conexoes.liberarTudo(ws),
    donoDe: (r) => (r.conversation_id ? db.get<{ owner_user_id: string }>('SELECT owner_user_id FROM conversations WHERE id = ?', r.conversation_id)?.owner_user_id ?? null : null),
    membro: (ws, userId) => !!db.get('SELECT 1 AS x FROM memberships WHERE workspace_id = ? AND user_id = ?', ws, userId),
    nomeDoAgente: (r) => db.get<{ name: string }>('SELECT name FROM agents WHERE id = ?', r.agent_id)?.name ?? 'O agente',
    // rc.50 (item 9): devolveu com instrução e o turno do agente já tinha acabado: o trabalho continua com ela
    aoDevolver: (x) => {
      const r = db.get<{ id: string; conversation_id: string | null; task_id: string | null }>('SELECT id, conversation_id, task_id FROM runs WHERE id = ? AND workspace_id = ?', x.runId, x.workspaceId);
      if (r) void instrucaoAoTrabalho({ workspaceId: x.workspaceId, userId: x.userId } as AuthContext, r, x.instrucao, 'computador');
    },
  });
  executor.onFinish((r) => computador.execucaoTerminou(r.id));
  aoAtivarAcessoTotal.push((a) => computador.aoAtivarAcessoTotal(a));
  app.server.on('upgrade', (rq, socket, head) => {
    if (Navegador.caminho(rq.url)) navegador.upgrade(rq, socket, head);
    else if (Computador.caminho(rq.url)) computador.upgrade(rq, socket, head);
    else socket.destroy();
  });
  app.addHook('onClose', async () => { navegador.fechar(); computador.fechar(); });
  app.get('/api/computador', async (req) => computador.estado(auth(req)));
  app.put('/api/computador/modo', { schema: { body: { type: 'object', additionalProperties: false, required: ['modo'], properties: { modo: { enum: [...MODOS] }, naoPerguntar: { type: 'boolean' } } } } }, async (req) => {
    const a = auth(req);
    const b = req.body as { modo: Modo; naoPerguntar?: boolean };
    // o acesso total do computador passa pela senha (o mesmo cartão do acesso total da equipe)
    if (b.modo === 'total' && computador.modo(a.workspaceId, a.userId) !== 'total') requireRecentAuth(a);
    computador.definirModo(a, b.modo, b.naoPerguntar);
    return computador.estado(a);
  });
  app.put('/api/computador/bloqueio', { schema: { body: { type: 'object', additionalProperties: false, required: ['bloqueado'], properties: { bloqueado: { type: 'boolean' } } } } }, async (req) => {
    const a = auth(req);
    computador.definirBloqueio(a, (req.body as { bloqueado: boolean }).bloqueado);
    return computador.estado(a);
  });
  app.post('/api/computador/pedidos/:id', {
    schema: { params: { type: 'object', required: ['id'], properties: { id: { type: 'string', pattern: '^cmp_[a-f0-9]{32}$' } } },
      body: { type: 'object', additionalProperties: false, required: ['escolha'], properties: { escolha: { enum: ['ativar', 'uma_vez', 'agora_nao', 'permitir', 'recusar'] }, naoPerguntar: { type: 'boolean' } } } },
  }, async (req) => {
    const a = auth(req);
    const b = req.body as { escolha: Escolha; naoPerguntar?: boolean };
    computador.responder(a, (req.params as { id: string }).id, b.escolha, b.naoPerguntar === true);
    return computador.estado(a);
  });
  // "Assumir o controle" / "Conceder o controle" (também pelo selo da área de trabalho e pela tecla de pânico, no aparelho)
  app.post('/api/computador/controle', { schema: { body: { type: 'object', additionalProperties: false, required: ['pessoa'], properties: { pessoa: { type: 'boolean' }, instrucao: S.str(2000) } } } }, async (req) => {
    const a = auth(req);
    const b = req.body as { pessoa: boolean; instrucao?: string };
    if (b.pessoa) computador.assumir(a.userId, 'botao'); else computador.conceder(a.userId, b.instrucao?.trim() ?? '');
    return computador.estado(a);
  });
  const runDoNavegador = (req: FastifyRequest) => {
    const a = auth(req);
    const r = executor.get(a.workspaceId, (req.params as { id: string }).id);
    if (r.conversation_id) getConversation(db, a.workspaceId, a.userId, r.conversation_id); else if (!r.task_id) throw notFound('execução');
    return { a, r };
  };
  /**
   * rc.50 (item 9): a instrução de quem devolveu o controle (do navegador ou do computador) chega ao agente: com o turno
   * andando, entra nele sem interromper; com o turno acabado, vira a mensagem da pessoa na conversa (é dela mesmo) ou
   * devolve o card à equipe com a instrução.
   */
  const instrucaoAoTrabalho = async (a: AuthContext, r: { id: string; conversation_id: string | null; task_id: string | null; status?: string }, texto: string, de: 'navegador' | 'computador'): Promise<void> => {
    const ws = a.workspaceId;
    const onde = r.conversation_id ? { sql: 'conversation_id = ?', arg: r.conversation_id } : r.task_id ? { sql: 'task_id = ?', arg: r.task_id } : null;
    if (!onde) return;
    const andando = db.get<{ id: string }>(`SELECT id FROM runs WHERE workspace_id = ? AND ${onde.sql} AND status IN ('running', 'waiting_user') AND hermes_run_id IS NOT NULL ORDER BY created_at DESC LIMIT 1`, ws, onde.arg);
    const prefixo = de === 'navegador' ? 'Devolvi o navegador. ' : 'Devolvi o controle do computador. ';
    if (andando) {
      try { await executor.steer(ws, andando.id, a.userId, clip(`${prefixo}${texto}`, 4000)); return; } catch { /* não recebe agora: vai como turno novo */ }
    }
    if (r.conversation_id) {
      try { sendMessage(db, bus, executor, ws, a.userId, r.conversation_id, `${prefixo}${texto}`, `devolve-${newId("d").slice(2, 34)}`, cfg.maxConversationMessages, cfg.maxInputChars, { queue: true }); }
      catch (err) { app.log.warn({ erro: err instanceof Error ? err.message.slice(0, 120) : 'erro' }, 'a instrução de devolução não entrou na conversa'); }
    } else if (r.task_id) teamwork.respond(ws, a.userId, r.task_id, 'return', `${prefixo}${texto}`);
  };
  // qual execução desta conversa (ou deste card) está com o navegador aberto agora, e com quem ele está
  app.get('/api/navegador', { schema: { querystring: { type: 'object', additionalProperties: false, properties: { conversa: S.id('cnv'), tarefa: S.id('tsk') } } } }, async (req) => {
    const a = auth(req);
    const q = req.query as { conversa?: string; tarefa?: string };
    if (!q.conversa === !q.tarefa) throw new HttpError(400, 'validation', 'informe a conversa ou o card');
    if (q.conversa) getConversation(db, a.workspaceId, a.userId, q.conversa);
    const r = navegador.ativas(a.workspaceId).filter((x) => (q.conversa ? x.conversation_id === q.conversa : x.task_id === q.tarefa)).pop();
    return r ? navegador.estadoPara(r, a.userId) : { runId: null, ativo: false, controle: 'agente', quem: null, ate: null, motivo: null };
  });
  // o aviso de "controle devolvido" (rc.43): o navegador ou o computador voltou sozinho ao agente enquanto a pessoa não via
  app.get('/api/controle/devolvido', async (req) => { const a = auth(req); return { avisos: avisosDevolvidos(db, a.workspaceId, a.userId) }; });
  app.post('/api/controle/devolvido/visto', async (req) => { const a = auth(req); marcarDevolvidoVisto(db, a.workspaceId, a.userId); return { ok: true }; });
  app.post('/api/runs/:id/navegador/bilhete', { schema: { params: idParams('run') } }, async (req) => {
    const { a, r } = runDoNavegador(req);
    return { bilhete: navegador.bilhete(a, r) };
  });
  app.post('/api/runs/:id/navegador/controle', {
    schema: { params: idParams('run'), body: { type: 'object', additionalProperties: false, required: ['pessoa'], properties: { pessoa: { type: 'boolean' }, ligacao: S.str(40, 8), instrucao: S.str(2000) } } },
  }, async (req) => {
    const { a, r } = runDoNavegador(req);
    const b = req.body as { pessoa: boolean; ligacao?: string; instrucao?: string };
    if (b.pessoa) return navegador.assumir(a, r, b.ligacao ?? '');
    const e = await navegador.devolver(a, r);
    // rc.50 (item 9): devolver com a instrução junto: o agente segue dali (no turno em andamento ou num turno novo)
    if (b.instrucao?.trim()) await instrucaoAoTrabalho(a, r, b.instrucao.trim(), 'navegador');
    return e;
  });
  app.post('/api/runs/:id/navegador/encerrar', { schema: { params: idParams('run') } }, async (req) => {
    const { a, r } = runDoNavegador(req);
    await navegador.encerrarPelaPessoa(a, r);
    return { ok: true };
  });

  app.post('/api/runs/:id/cancel', { schema: { params: idParams('run') } }, async (req) => {
    const a = auth(req);
    const r = executor.requestCancel(a.workspaceId, (req.params as { id: string }).id, a.userId);
    return { id: r.id, status: r.status, cancelRequested: !!r.cancel_requested };
  });

  // Atividade, eventos, regras, saída -----------------------------------------------------------------
  app.get('/api/activity', async (req) => comTextoDoResultado(db.all<{ action: string; result: string }>(
    'SELECT id, actor_type, actor_id, action, target_type, target_id, evidence, result, created_at FROM audit_events WHERE workspace_id = ? ORDER BY created_at DESC, id DESC LIMIT 200',
    auth(req).workspaceId)));

  // Conexões: o que falta autorizar, a escolha de liberar tudo, testar com a conta real e a ação da própria pessoa
  app.get('/api/conexoes', async (req) => {
    const a = auth(req);
    return { liberarTudo: conexoes.liberarTudoDoWorkspace(a.workspaceId), liberarTudoMeu: conexoes.liberarTudoDaPessoa(a.workspaceId, a.userId), liberarTudoProibido: conexoes.liberarTudoProibido(a.workspaceId),
      liberarTudoSemAviso: conexoes.liberarTudoSemAviso(a.workspaceId, a.userId), administra: a.role === 'owner', aprovarDepoisDeLer: conexoes.aprovarDepoisDeLer(a.workspaceId), aprovarDepoisDeLerBarra: motors.barraSemAprovar(a.workspaceId), confirmarOrganizar: conexoes.confirmarOrganizar(a.workspaceId), ligadas: conexoes.ligadas(a.workspaceId).map((kind) => ({ kind, faltam: conexoes.faltamTudo(a.workspaceId, kind), comErro: integrationRow(db, a.workspaceId, kind).last_error, ...conexoes.catalogoDe(a.workspaceId, kind),
      // cada conta tem a sua escrita liberada (ou não) e o seu ajuste por ação; com uma só, a tela é a de antes
      contas: contasDe(db, a.workspaceId, kind).filter((c) => c.state === 'connected').map((c) => ({ conta: c.conta, nome: nomeDaConta(c), principal: c.conta === '', ativa: c.ativa !== 0, faltam: conexoes.faltamTudo(a.workspaceId, kind, c.conta), comErro: c.last_error, ...conexoes.catalogoDe(a.workspaceId, kind, c.conta) })) })) };
  });
  // "Liberar tudo" (rc.42): do workspace (quem administra) ou só nos meus pedidos (cada pessoa), com o "Não perguntar
  // novamente" do aviso; quem administra pode proibir o modo no workspace inteiro
  const liberarCorpo = { body: { type: 'object', additionalProperties: false, required: ['on'], properties: { on: { type: 'boolean' }, semAviso: { type: 'boolean' } } } };
  const estadoLiberar = (a: { workspaceId: string; userId: string }) => ({ liberarTudo: conexoes.liberarTudoDoWorkspace(a.workspaceId), liberarTudoMeu: conexoes.liberarTudoDaPessoa(a.workspaceId, a.userId),
    liberarTudoProibido: conexoes.liberarTudoProibido(a.workspaceId), liberarTudoSemAviso: conexoes.liberarTudoSemAviso(a.workspaceId, a.userId) });
  app.put('/api/conexoes/liberar-tudo', { schema: liberarCorpo }, async (req) => {
    const a = owner(req); const b = req.body as { on: boolean; semAviso?: boolean };
    conexoes.setLiberarTudo(a.workspaceId, a.userId, b.on, { semAviso: b.semAviso });
    bus.publish(a.workspaceId, 'integrations.changed', {});
    return estadoLiberar(a);
  });
  app.put('/api/conexoes/liberar-tudo/meu', { schema: liberarCorpo }, async (req) => {
    const a = auth(req); const b = req.body as { on: boolean; semAviso?: boolean };
    conexoes.setLiberarTudo(a.workspaceId, a.userId, b.on, { pessoa: true, semAviso: b.semAviso });
    bus.publish(a.workspaceId, 'integrations.changed', {});
    return estadoLiberar(a);
  });
  app.put('/api/conexoes/liberar-tudo/proibir', { schema: { body: { type: 'object', additionalProperties: false, required: ['on'], properties: { on: { type: 'boolean' } } } } }, async (req) => {
    const a = owner(req);
    conexoes.setLiberarTudoProibido(a.workspaceId, a.userId, (req.body as { on: boolean }).on);
    bus.publish(a.workspaceId, 'integrations.changed', {});
    return estadoLiberar(a);
  });
  // rc.42: Pastas do computador (services/pastas.ts): concedidas ao motor da pessoa, montadas pelo gerente num momento seguro
  app.get('/api/pastas', async (req) => { const a = auth(req); return { disponivel: cfg.mode !== 'cloud', pastas: cfg.mode === 'cloud' ? [] : pastas.listar(a.userId, a.workspaceId) }; });
  app.post('/api/pastas', { schema: { body: { type: 'object', additionalProperties: false, required: ['caminho'], properties: { caminho: S.str(1000, 1), modo: { enum: ['rw', 'ro'] } } } } }, async (req) => {
    const a = auth(req); const b = req.body as { caminho: string; modo?: 'rw' | 'ro' };
    return pastas.conceder(a.userId, a.workspaceId, b.caminho, b.modo ?? 'rw');
  });
  app.delete('/api/pastas/:id', { schema: { params: idParams('pst') } }, async (req) => {
    const a = auth(req); pastas.revogar(a.userId, a.workspaceId, (req.params as { id: string }).id); return { ok: true };
  });

  // rc.42: "Ativar acesso total?" — um cartão só, para a equipe inteira (regra do dono: recursos livres, não separados por
  // agente). A senha de administrador (confirmada antes, em /api/session/unlock, no mesmo cartão) uma vez, e todo agente,
  // inclusive os que vierem depois, passa a ter as protegidas (characters.ts, PROTEGIDAS: Terminal, Executar código,
  // Diagnóstico, controle do computador, Discord); o "Liberar tudo" de quem ativou liga junto. As ações protegidas
  // continuam pedindo, e proibir o "Liberar tudo" (Governança) desliga o acesso total. Ponto de integração do controle do
  // computador: aoAtivarAcessoTotal recebe a mesma ativação para pôr o computador em "total".
  app.get('/api/acesso-total', async (req) => {
    const a = auth(req);
    const ativo = acessoTotalDaEquipe(db, a.workspaceId);
    return { ativo, ate: ativo ? getSetting(db, a.workspaceId, 'acesso_total.ate') : null, proibido: conexoes.liberarTudoProibido(a.workspaceId), administra: a.role === 'owner' };
  });
  app.post('/api/acesso-total', { schema: { body: { type: 'object', additionalProperties: false, properties: { semAviso: { type: 'boolean' }, prazo: { enum: Object.keys(PRAZOS_ACESSO) } } } } }, async (req) => {
    const a = owner(req); const b = (req.body ?? {}) as { semAviso?: boolean; prazo?: PrazoAcesso };
    requireRecentAuth(a); // a senha veio no mesmo cartão, um instante antes
    if (conexoes.liberarTudoProibido(a.workspaceId)) throw new HttpError(409, 'proibido', 'quem administra o workspace desligou o "Liberar tudo"');
    // as protegidas ligadas na equipe (o motor pode estar desligado agora: a escolha fica gravada)
    const on = new Set(platformToolsets(motorScope(a.workspaceId)).enabled);
    const wanted = [...new Set([...Object.values(TOOLS).filter((t) => (t.safe || t.guarded) && t.toolset && on.has(t.toolset)).map((t) => t.id), ...PROTEGIDAS])];
    await aiOf(a.workspaceId).setPlatformTools(wanted).catch((e) => { if ((e as HttpError).status !== 503) throw e; });
    for (const t of PROTEGIDAS) setSetting(db, a.workspaceId, `ferramentas.${t}`, 'ligado');
    setSetting(db, a.workspaceId, 'acesso_total', new Date().toISOString());
    // o prazo (24 horas, 7 dias ou sempre): vale para as ferramentas protegidas e para o computador de quem ativou
    const ms = PRAZOS_ACESSO[b.prazo ?? 'sempre'];
    const ate = ms ? new Date(Date.now() + ms).toISOString() : null;
    if (ate) setSetting(db, a.workspaceId, 'acesso_total.ate', ate); else db.run("DELETE FROM workspace_settings WHERE workspace_id = ? AND key = 'acesso_total.ate'", a.workspaceId);
    if (ate) setSetting(db, a.workspaceId, `computador.total_ate:${a.userId}`, ate); else db.run('DELETE FROM workspace_settings WHERE workspace_id = ? AND key = ?', a.workspaceId, `computador.total_ate:${a.userId}`);
    conexoes.setLiberarTudo(a.workspaceId, a.userId, true, { pessoa: true, semAviso: b.semAviso });
    const n = Number(db.get<{ n: number }>("SELECT COUNT(*) AS n FROM agents WHERE workspace_id = ? AND status = 'active'", a.workspaceId)?.n ?? 0);
    audit(db, bus, { workspaceId: a.workspaceId, actorType: 'user', actorId: a.userId, action: 'acesso_total', evidence: { equipe: true, agentes: n },
      result: `acesso total ativado com a senha para a equipe inteira (${n} agente(s)): Terminal, Executar código, Diagnóstico, computador e Discord, sem perguntar (as protegidas ainda perguntam)` });
    for (const f of aoAtivarAcessoTotal) f(a);
    bus.publish(a.workspaceId, 'agents.changed', {}); bus.publish(a.workspaceId, 'integrations.changed', {});
    return { ok: true };
  });
  app.delete('/api/acesso-total', async (req) => {
    const a = owner(req);
    db.run("DELETE FROM workspace_settings WHERE workspace_id = ? AND key IN ('acesso_total', 'acesso_total.ate')", a.workspaceId);
    // o computador de quem desligou sai do acesso total junto
    if (computador.modo(a.workspaceId, a.userId) === 'total') computador.definirModo(a, 'cada_acao');
    audit(db, bus, { workspaceId: a.workspaceId, actorType: 'user', actorId: a.userId, action: 'acesso_total', evidence: { equipe: true, on: false }, result: 'acesso total desligado para a equipe' });
    bus.publish(a.workspaceId, 'agents.changed', {}); bus.publish(a.workspaceId, 'integrations.changed', {});
    return { ok: true };
  });

  // Conexões › Regras: as regras aprovadas (as que liberam ações sem confirmação e as de texto ativas) e as propostas esperando
  app.get('/api/conexoes/regras', async (req) => conexoes.regras.tela(auth(req).workspaceId));
  // rc.34: "Criar e organizar sem pedir aprovação" direto na conexão (antes, só pedindo na conversa): uma regra de sempre,
  // daquela conexão, que vale também em rotinas e cards da equipe; desfaz em Regras ou desmarcando
  app.post('/api/conexoes/regras', { schema: { body: { type: 'object', additionalProperties: false, required: ['kind'], properties: { kind: S.str(40, 1) } } } }, async (req) => {
    const a = owner(req); const kind = (req.body as { kind: string }).kind;
    if (!INTEGRATIONS.some((x) => x.kind === kind)) throw new HttpError(400, 'invalid', 'conexão desconhecida');
    const r = conexoes.regras.aplicar(a.workspaceId, a.userId, { id: `tela:${kind}`, conversationId: null, runId: null,
      proposta: { kind: 'regra', riscos: ['organizar'], conexoes: [kind], so: null, alcance: 'sempre' } }, 'sempre');
    return { id: r.id, status: r.status };
  });
  app.post('/api/conexoes/regras/:id/desfazer', { schema: { params: idParams('rgc') } }, async (req) => {
    const a = owner(req);
    const r = conexoes.regras.desfazer(a.workspaceId, a.userId, (req.params as { id: string }).id);
    return { id: r.id, status: r.status };
  });
  // as duas escolhas que pedem mais cuidado (desligadas por padrão): aprovar antes de abrir sites ou rodar programas depois
  // de ler as contas, e confirmar antes de organizar
  const ligaDesliga = { body: { type: 'object', additionalProperties: false, required: ['on'], properties: { on: { type: 'boolean' } } } };
  app.put('/api/conexoes/aprovar-depois-de-ler', { schema: ligaDesliga }, async (req) => {
    const a = owner(req);
    conexoes.setAprovarDepoisDeLer(a.workspaceId, a.userId, (req.body as { on: boolean }).on);
    bus.publish(a.workspaceId, 'integrations.changed', {});
    return { aprovarDepoisDeLer: conexoes.aprovarDepoisDeLer(a.workspaceId) };
  });
  app.put('/api/conexoes/confirmar-organizar', { schema: ligaDesliga }, async (req) => {
    const a = owner(req);
    conexoes.setConfirmarOrganizar(a.workspaceId, a.userId, (req.body as { on: boolean }).on);
    bus.publish(a.workspaceId, 'integrations.changed', {});
    return { confirmarOrganizar: conexoes.confirmarOrganizar(a.workspaceId) };
  });
  const conexaoParam = { type: 'object', required: ['kind'], properties: { kind: S.str(20, 3) } };
  // o que cada conexão pode fazer: por tipo (ler, organizar, enviar, apagar) e por ação
  app.put('/api/conexoes/:kind/permissoes', { schema: { params: conexaoParam, body: { type: 'object', additionalProperties: false, required: ['permissoes'], properties: { conta: contaSchema, permissoes: { type: 'object', additionalProperties: false, properties: {
    tipos: { type: 'object', maxProperties: 4, additionalProperties: S.str(12) }, acoes: { type: 'object', maxProperties: 200, additionalProperties: S.str(12) } } } } } } }, async (req) => {
    const a = owner(req);
    const kind = (req.params as { kind: IntegrationKind }).kind;
    const conta = contaDoPedido((req.body as { conta?: string }).conta);
    if (integrationRow(db, a.workspaceId, kind, conta).state !== 'connected') throw new HttpError(409, 'not_connected', 'integração não conectada');
    return { permissoes: conexoes.setPermissoes(a.workspaceId, a.userId, kind, (req.body as { permissoes: Permissoes }).permissoes, undefined, conta) };
  });
  // o atalho "Só leitura": um clique desliga tudo o que escreve nesta conexão (e outro volta a escrita para a regra)
  app.put('/api/conexoes/:kind/so-leitura', { schema: { params: conexaoParam, body: { type: 'object', additionalProperties: false, required: ['on'], properties: { on: { type: 'boolean' }, conta: contaSchema } } } }, async (req) => {
    const a = owner(req);
    const kind = (req.params as { kind: IntegrationKind }).kind;
    const conta = contaDoPedido((req.body as { conta?: string }).conta);
    if (integrationRow(db, a.workspaceId, kind, conta).state !== 'connected') throw new HttpError(409, 'not_connected', 'integração não conectada');
    const permissoes = conexoes.setSoLeitura(a.workspaceId, a.userId, kind, (req.body as { on: boolean }).on, conta);
    return { permissoes, soLeitura: conexoes.catalogoDe(a.workspaceId, kind, conta).soLeitura };
  });
  // a mesma conta em mais de um workspace seu: usar a de outro, sem conectar de novo (a lista de integrações traz as contas)
  // origemConta: qual das contas de lá; conta: em qual daqui ("nova" = mais uma conta; sem dizer, a principal, como antes)
  app.post('/api/conexoes/:kind/usar-de', { schema: { params: conexaoParam, body: { type: 'object', additionalProperties: false, required: ['workspaceId'], properties: { workspaceId: S.str(60, 3), origemConta: contaSchema, conta: contaSchema } } } }, async (req) => {
    const a = owner(req);
    const b = req.body as { workspaceId: string; origemConta?: string; conta?: string };
    return { conta: integrations.usarDe(a.workspaceId, a.userId, (req.params as { kind: IntegrationKind }).kind, b.workspaceId, contaDoPedido(b.origemConta), contaDoPedido(b.conta, true)) };
  });
  app.post('/api/conexoes/:kind/testar', { schema: { params: conexaoParam, body: { type: 'object', additionalProperties: false, properties: { escrita: { type: 'boolean' }, quadro: S.str(300), conta: contaSchema } } } }, async (req) => {
    const a = owner(req);
    const kind = (req.params as { kind: IntegrationKind }).kind;
    const b = (req.body ?? {}) as { escrita?: boolean; quadro?: string; conta?: string };
    const conta = contaDoPedido(b.conta);
    if (integrationRow(db, a.workspaceId, kind, conta).state !== 'connected') throw new HttpError(409, 'not_connected', 'integração não conectada');
    return { itens: await conexoes.testar(a.workspaceId, a.userId, kind, { escrita: b.escrita, quadro: b.quadro, conta }) };
  });
  // envio ao aplicativo que falhou: a pessoa pede de novo
  app.post('/api/tasks/:id/reenviar', { schema: { params: idParams('tsk') } }, async (req) => {
    const a = auth(req);
    const tid = (req.params as { id: string }).id;
    getTask(db, a.workspaceId, tid);
    // o que falhou volta à fila (o que um envio mais novo já superou, não), e o que espera a vez sai agora, sem esperar horas
    db.run("UPDATE mirror_outbox SET status = 'pendente', attempts = 0, next_at = ?, last_error = NULL WHERE task_id = ? AND workspace_id = ? AND status = 'falhou'", now(), tid, a.workspaceId);
    db.run("UPDATE mirror_outbox SET attempts = 0, next_at = ? WHERE task_id = ? AND workspace_id = ? AND status = 'pendente'", now(), tid, a.workspaceId);
    db.run("UPDATE task_links SET sync_state = 'ok', conflict = NULL WHERE task_id = ? AND sync_state = 'escrita_falhou'", tid);
    espelhoEscrita.tick().catch(() => undefined); // cada linha guarda o próprio motivo; aqui não há o que mostrar
    bus.publish(a.workspaceId, 'tasks.changed', { id: tid });
    return { ok: true };
  });

  // Relatório de uso em Markdown (Atividade › Exportar): conversas só as de quem pede; estado da instalação só para quem administra
  app.get('/api/activity/report', async (req, reply) => {
    const a = auth(req);
    const q = req.query as { de?: string; ate?: string; conteudo?: string };
    const tz = workspaceTz(db, a.workspaceId);
    reportPeriod(tz, q.de, q.ate); // período inválido: recusado antes de montar o resto
    const conteudo = q.conteudo === '1'; // o texto das conversas só entra se a pessoa marcar
    const canAdmin = cfg.mode === 'local' ? isAdmin(db, a.userId) : a.role === 'owner';
    const scopes: Record<string, string | null> = {};
    for (const k of ['microsoft', 'google']) scopes[k] = integrations.secrets.read<{ scopes?: string }>(a.workspaceId, k)?.scopes ?? null;
    const r = activityReport(db, {
      workspaceId: a.workspaceId, userId: a.userId, tz, de: q.de, ate: q.ate, conteudo,
      saude: canAdmin ? await healthPanel(healthDepsFor(a)) : null, motorTools: platformToolsets(motorScope(a.workspaceId)).enabled, scopes,
    });
    audit(db, bus, { workspaceId: a.workspaceId, actorType: 'user', actorId: a.userId, action: 'activity.export', evidence: { de: r.periodo.de, ate: r.periodo.ate, conteudo, bytes: r.stats.bytes, cortes: r.stats.cortes.length },
      result: `relatório de ${r.periodo.de} a ${r.periodo.ate} exportado` });
    reply.header('Content-Type', 'text/markdown; charset=utf-8');
    reply.header('Content-Disposition', `attachment; filename="${r.filename}"`);
    reply.header('Cache-Control', 'private, no-store');
    return r.markdown;
  });

  app.get('/api/source-events', async (req) => db.all(
    `SELECT e.id, c.kind AS platform, c.mode, e.external_id, e.event_type, e.version, e.actor_display, e.channel, e.received_at, e.is_fixture,
            e.text_excerpt, e.interpretation, e.status, e.task_id
       FROM source_events e JOIN connections c ON c.id = e.connection_id WHERE e.workspace_id = ? ORDER BY e.received_at DESC LIMIT 100`,
    auth(req).workspaceId));

  app.get('/api/outbox', async (req) => db.all(
    `SELECT o.id, c.kind AS platform, c.mode, o.body, o.status, o.created_at FROM outbox o JOIN connections c ON c.id = o.connection_id
      WHERE o.workspace_id = ? ORDER BY o.created_at DESC LIMIT 100`, auth(req).workspaceId));

  app.post('/api/rules/:id', {
    schema: { params: idParams('rul'), body: { type: 'object', additionalProperties: false, required: ['decision'], properties: { decision: { enum: ['active', 'rejected'] } } } },
  }, async (req) => {
    const a = owner(req);
    const ruleId = (req.params as { id: string }).id;
    const d = (req.body as { decision: 'active' | 'rejected' }).decision;
    const r = db.run('UPDATE rules SET status = ?, decided_at = ? WHERE id = ? AND workspace_id = ?', d, now(), ruleId, a.workspaceId);
    if (!r.changes) throw notFound('regra');
    audit(db, bus, { workspaceId: a.workspaceId, actorType: 'user', actorId: a.userId, action: `rule.${d}`, targetType: 'rule', targetId: ruleId, result: 'ok' });
    bus.publish(a.workspaceId, 'rules.changed', { id: ruleId });
    return { ok: true };
  });


  // Integrações da conta (Microsoft, Google, WhatsApp e os apps de tarefas): routes/integracoes.ts
  registerIntegrationRoutes(app, { db, bus, integrations, whatsapp, auth, owner });

  // Ajustes da equipe no motor (modelos reserva, não treinar, busca privada, arrumar competências), pausa e orientar um
  // trabalho em andamento: routes/equipe-ajustes.ts
  registerAjustesRoutes(app, { db, bus, executor, auth, owner, aiOf, workspacesDoMotor, idiomaDoMotor: (ws) => idiomaDoEscopo(motors.scope(ws)),
    conversaDe: (ws, userId, conversationId) => { getConversation(db, ws, userId, conversationId); } });

  // Capacidades da equipe (rc.27): conselho de modelos, loja de competências, conectores prontos, proteções do Terminal
  // e voz, pela ponte de controle do motor: routes/recursos.ts
  const recursos = new Recursos({ db, bus, control: (ws) => motors.control(ws), scope: (ws) => motorScope(ws), modelos: (ws) => aiOf(ws).opcoesDeReserva(),
    aoMudarCompetencias: (ws) => aiOf(ws).esquecerCompetencias() });
  // mensagem de áudio (rc.33): a transcrição em segundo plano, gravada ligada ao arquivo; o pedido da conversa espera por ela
  const transcricoes = new Transcricoes({ db, bus, filesDir: cfg.filesDir, transcrever: (ws, audio, nome, idioma) => recursos.transcrever(ws, audio, nome, { idioma }),
    vaiPreparar: async (ws) => { const e = await recursos.estado(ws); return e.voz.preparar.transcrever; } });
  const audiosDaExecucao = (r: { workspace_id: string; id: string }) => attachmentsOfRun(db, r.workspace_id, r.id).filter((f) => ehAudio(f.mime, f.filename)).map((f) => f.id);
  executor.anexosPendentes = (r) => { const ids = audiosDaExecucao(r); return ids.length > 0 && transcricoes.pendentes(r.workspace_id, ids); };
  executor.esperaAnexos = (r) => (r.kind === 'chat' ? transcricoes.esperaMs(r.workspace_id, audiosDaExecucao(r), r.started_at) : 0);
  // voz nas salas (rc.49): a fala sem agente escolhido segue para quem ela chama pelo nome quando a transcrição termina; as
  // que esperavam quando o servidor parou retomam aqui
  transcricoes.aoTerminar.push((ws, art) => salas.aoTranscrever(ws, art));
  for (const p of db.all<{ workspace_id: string; message_id: string }>('SELECT workspace_id, message_id FROM salas_rota_voz')) {
    const ids = db.all<{ artifact_id: string }>('SELECT artifact_id FROM message_attachments WHERE message_id = ?', p.message_id).map((x) => x.artifact_id).filter((x) => {
      const a = db.get<{ mime: string; filename: string }>('SELECT mime, filename FROM artifacts WHERE id = ?', x); return !!a && ehAudio(a.mime, a.filename);
    });
    if (!transcricoes.pendentes(p.workspace_id, ids)) salas.rotearVoz(p.workspace_id, p.message_id);
  }
  registerRecursosRoutes(app, { db, bus, recursos, transcricoes, executor, cfg, auth, owner });
  // entregáveis (rc.42): documento formatado, PDF com modelo, identidade, modelos e revisão com o coordenador
  registerEntregaveisRoutes(app, { db, bus, revisao: revisaoDoc, cfg, auth, owner });
  // "Relatar um problema" (Ajuda): prévia limpa e envio só no clique, sem conta nem World: services/relatos.ts
  registerRelatosRoutes(app, { db, cfg, auth, url: cfg.relatosUrl, timeoutMs: cfg.relatosTimeoutMs,
    integridade: () => ({ build: estadoDaBuild(), pontesAtivas: pontes.ativas(), modoLimpo: modoLimpo(db) }) });
  // aplicativos conectados pela pessoa (servidor MCP que o catálogo não traz, rc.29): routes/mcp-proprio.ts
  const appsProprios = new McpProprios({ db, bus, recursos });
  registerMcpProprioRoutes(app, { apps: appsProprios, auth, owner });


  // Arquivos ----------------------------------------------------------------------------------------------
  app.get('/api/artifacts', async (req) => listArtifacts(db, auth(req).workspaceId));

  app.post('/api/artifacts', { bodyLimit: cfg.maxUploadBytes }, async (req, reply) => {
    const a = auth(req);
    if (!Buffer.isBuffer(req.body)) throw new HttpError(415, 'content_type', 'envie application/octet-stream');
    const filename = decodeURIComponent(String(req.headers['x-filename'] ?? 'arquivo'));
    const mime = String(req.headers['x-file-type'] ?? 'application/octet-stream');
    const taskId = req.headers['x-task-id'] ? String(req.headers['x-task-id']) : null;
    if (taskId && !/^tsk_[a-f0-9]{32}$/.test(taskId)) throw new HttpError(400, 'task', 'tarefa inválida');
    const convId = req.headers['x-conversation-id'] ? String(req.headers['x-conversation-id']) : null;
    if (convId && !/^cnv_[a-f0-9]{32}$/.test(convId)) throw new HttpError(400, 'conversation', 'conversa inválida');
    const folderHdr = req.headers['x-folder-id'] ? String(req.headers['x-folder-id']) : null;
    if (folderHdr && !/^fld_[a-f0-9]{32}$/.test(folderHdr)) throw new HttpError(400, 'folder', 'pasta inválida');
    if (convId) getConversation(db, a.workspaceId, a.userId, convId);
    const folderId = folderHdr ?? (convId ? folderForConversation(db, a.workspaceId, convId) : taskId ? folderForTask(db, a.workspaceId, taskId) : null);
    // áudio na conversa (rc.33): até 10 minutos (a tela para em 10:00; aqui confere), e a transcrição já começa
    const audio = !!convId && ehAudio(mime, filename);
    if (audio) { const teto = foraDoTeto(req.body); if (teto) throw new HttpError(400, teto.motivo === 'longo' ? 'audio_longo' : 'audio_grande', TETO_TEXTO[teto.motivo]); }
    const salvo = saveArtifact(db, bus, cfg.filesDir, cfg.maxUploadBytes, a.workspaceId, a.userId, { filename, mime, data: req.body, taskId, folderId }, storageQuota);
    if (audio) void transcricoes.iniciar(a.workspaceId, salvo.id);
    return reply.status(201).send(salvo);
  });
  // Documentos: pastas, mover, renomear, lixeira, prévia, busca e desfazer ------------------------------------------
  const user = (req: FastifyRequest) => { const a = auth(req); return { a, actor: { type: 'user' as const, id: a.userId } }; };
  const folderParam = { type: 'string', pattern: '^(root|trash|entregas|fld_[a-f0-9]{32})$' };
  app.get('/api/documents', { schema: { querystring: { type: 'object', additionalProperties: false, properties: { folder: folderParam } } } }, async (req) => {
    const { workspaceId } = auth(req); const folder = (req.query as { folder?: string }).folder ?? 'root';
    // o atalho das Entregas cria a pasta na primeira visita: a árvore aparece com ela
    const fresh = folder === 'entregas' && !db.get("SELECT 1 FROM folders WHERE workspace_id = ? AND system_key = 'cards' AND deleted_at IS NULL", workspaceId);
    const out = listFolder(db, workspaceId, folder);
    if (fresh) bus.publish(workspaceId, 'artifacts.changed', {});
    return out;
  });
  app.get('/api/documents/tree', async (req) => tree(db, auth(req).workspaceId));
  app.get('/api/documents/search', { schema: { querystring: { type: 'object', additionalProperties: false, required: ['q'], properties: { q: S.str(200) } } } }, async (req) =>
    searchFiles(db, auth(req).workspaceId, (req.query as { q: string }).q));
  app.post('/api/documents/folders', { schema: { body: { type: 'object', additionalProperties: false, required: ['name'], properties: { name: S.str(80, 1), parentId: { anyOf: [folderParam, { type: 'null' }] } } } } }, async (req, reply) => {
    const { a, actor } = user(req); const b = req.body as { name: string; parentId?: string | null };
    return reply.status(201).send(createFolder(db, bus, a.workspaceId, actor, b.name, b.parentId ?? null));
  });
  app.patch('/api/documents/folders/:id', { schema: { params: idParams('fld'), body: { type: 'object', additionalProperties: false, minProperties: 1, properties: { name: S.str(80, 1), parentId: { anyOf: [folderParam, { type: 'null' }] } } } } }, async (req) => {
    const { a, actor } = user(req);
    return updateFolder(db, bus, a.workspaceId, actor, (req.params as { id: string }).id, req.body as { name?: string; parentId?: string | null });
  });
  app.patch('/api/artifacts/:id', { schema: { params: idParams('art'), body: { type: 'object', additionalProperties: false, minProperties: 1, properties: { filename: S.str(120, 1), folderId: { anyOf: [folderParam, { type: 'null' }] } } } } }, async (req) => {
    const { a, actor } = user(req);
    return updateFile(db, bus, a.workspaceId, actor, (req.params as { id: string }).id, req.body as { filename?: string; folderId?: string | null });
  });
  app.post('/api/documents/trash', { schema: { body: { type: 'object', additionalProperties: false, properties: { artifactId: S.id('art'), folderId: S.id('fld') } } } }, async (req) => {
    const { a, actor } = user(req); const b = req.body as { artifactId?: string; folderId?: string };
    if (!b.artifactId === !b.folderId) throw new HttpError(400, 'target', 'diga o arquivo ou a pasta');
    return trash(db, bus, a.workspaceId, actor, b);
  });
  app.post('/api/documents/restore', { schema: { body: { type: 'object', additionalProperties: false, properties: { artifactId: S.id('art'), folderId: S.id('fld') } } } }, async (req) => {
    const { a, actor } = user(req); const b = req.body as { artifactId?: string; folderId?: string };
    if (!b.artifactId === !b.folderId) throw new HttpError(400, 'target', 'diga o arquivo ou a pasta');
    return restore(db, bus, a.workspaceId, actor, b);
  });
  // esvaziar a lixeira apaga de vez: só quem é dono, e a tela confirma antes
  app.post('/api/documents/trash/empty', async (req) => {
    const a = owner(req);
    return { removed: emptyTrash(db, bus, cfg, a.workspaceId, a.userId) };
  });
  app.post('/api/documents/undo/:id', { schema: { params: idParams('aud') } }, async (req) => {
    const { a, actor } = user(req);
    return undo(db, bus, a.workspaceId, actor, (req.params as { id: string }).id);
  });
  app.get('/api/artifacts/:id/preview', { schema: { params: idParams('art') } }, async (req) => preview(db, cfg, auth(req).workspaceId, (req.params as { id: string }).id));

  // limites para a interface dizer antes de enviar (local: total sem limite, só por arquivo)
  app.get('/api/limits', async (req) => {
    const a = auth(req);
    const used = Number(db.get<{ n: number }>('SELECT COALESCE(SUM(size), 0) AS n FROM artifacts WHERE workspace_id = ?', a.workspaceId)?.n ?? 0);
    return { uploadBytes: cfg.maxUploadBytes, storageBytes: storageQuota || null, storageUsed: used, agents: limits.maxActive || null };
  });

  app.get('/api/artifacts/:id/download', { schema: { params: idParams('art') } }, async (req, reply) => {
    const a = auth(req);
    const f = openArtifact(db, cfg.filesDir, a.workspaceId, (req.params as { id: string }).id);
    // executável (programa, script, atalho, instalador, também renomeado ou dentro de um .zip): o Ergon nunca abre; baixar
    // só depois do aviso, com a impressão digital para conferir (termos de uso, seção 5)
    const exe = executavel(f.filename, f.data);
    if (exe && (req.query as { confirmo?: string }).confirmo !== '1') {
      const id = (req.params as { id: string }).id;
      const h = (x: string) => x.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
      reply.header('Content-Type', 'text/html; charset=utf-8');
      reply.header('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'");
      reply.header('Cache-Control', 'private, no-store');
      return reply.send(`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Arquivo executável</title>
<body style="font-family:system-ui,sans-serif;max-width:560px;margin:40px auto;padding:0 16px;line-height:1.5;color:#1b1f24;background:#fff">
<h1 style="font-size:1.3rem">⚠ Este arquivo é um executável</h1>
<p><b>${h(f.filename)}</b> (${h(exe)}, ${Math.max(1, Math.round(f.data.length / 1024))} KB) pode rodar programas no seu computador. O Ergon guarda, mas nunca abre nem entrega a um agente arquivos assim.</p>
<p>Só baixe se você conhece e confia em quem mandou. Para conferir com quem enviou, a impressão digital (SHA-256) é:<br><code style="word-break:break-all">${sha256(f.data)}</code></p>
<p><a href="/api/artifacts/${h(id)}/download?confirmo=1" rel="noopener" style="display:inline-block;padding:8px 14px;border:1px solid #b42318;border-radius:8px;color:#b42318;text-decoration:none">Baixar mesmo assim</a></p>
<p style="color:#555;font-size:.9rem">No Windows, o SmartScreen e o antivírus ainda conferem o arquivo depois de baixado.</p></body></html>`);
    }
    // prévia só de imagem comum, PDF e áudio (?inline=1), num documento isolado; todo o resto sempre baixa como anexo
    const inline = !exe && (req.query as { inline?: string }).inline === '1' && INLINE_MIME.has(f.mime);
    reply.header('Content-Type', !exe && INLINE_MIME.has(f.mime) ? f.mime : 'application/octet-stream');
    reply.header('Content-Disposition', `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(f.filename)}`);
    if (inline && f.mime.startsWith('image/')) reply.header('Content-Security-Policy', "sandbox; default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; object-src 'self'; frame-ancestors 'none'");
    // áudio (rc.33): o player da conversa (<audio>) pede pedaços para pular no tempo; aberto sozinho, num documento isolado
    if (inline && AUDIO_INLINE.has(f.mime)) {
      reply.header('Content-Security-Policy', "sandbox; default-src 'none'; media-src 'self'; frame-ancestors 'none'");
      reply.header('Accept-Ranges', 'bytes').header('Cache-Control', 'private, no-store');
      const m = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range ?? ''));
      if (m && (m[1] || m[2])) {
        const total = f.data.length;
        const ini = m[1] ? Number(m[1]) : Math.max(0, total - Number(m[2]));
        const fim = m[1] && m[2] ? Math.min(Number(m[2]), total - 1) : total - 1;
        if (ini >= total || ini > fim) return reply.status(416).header('Content-Range', `bytes */${total}`).send();
        return reply.status(206).header('Content-Range', `bytes ${ini}-${fim}/${total}`).send(f.data.subarray(ini, fim + 1));
      }
    }
    // PDF na prévia "Ver" do card: dentro da própria tela do Ergon (mesma origem), nunca numa página de outro endereço.
    // Sem sandbox: o leitor de PDF do navegador não abre num documento isolado; o PDF não roda nada nesta origem
    if (inline && f.mime === 'application/pdf') { reply.header('X-Frame-Options', 'SAMEORIGIN'); reply.header('Content-Security-Policy', "default-src 'none'; object-src 'self'; frame-ancestors 'self'"); }
    reply.header('Cache-Control', 'private, no-store');
    return reply.send(f.data); // decifrado na memória (até o limite de upload), nunca gravado aberto
  });

  // Backup pelo script do computador (podman compose exec … backup-cli): o banco cifrado só abre neste processo
  /**
   * Backup completo (services/backup.ts): banco, keyring, arquivos e conexões numa pasta conferida por SHA-256.
   * Sem a chave do acesso sem trancamento: só abre com a senha ou a frase daquele momento.
   */
  const backupNow = () => {
    const t0 = Date.now();
    const b = createBackup(db, cfg, { version: VERSION, dbKey: vault.state() === 'open' ? vault.dbKey() : null });
    const m = b.manifest;
    // a cópia é síncrona (consistente): o tempo dela é o tempo em que o Ergon não responde (marco 8 mede)
    log.info({ backup: b.name, ms: Date.now() - t0, ...m.counts, missing: m.missing.length }, 'backup feito');
    return { file: b.name, keyring: m.keyringCheck ? 'keyring.json' : null, encrypted: m.encrypted, counts: m.counts, missing: m.missing.length, verified: true };
  };
  // Diagnóstico dos últimos eventos da ponte (só metadados, nunca o texto): com o banco cifrado, só o servidor lê
  app.get('/internal/admin/events', async (req) => {
    const token = req.headers['x-ergon-bridge-token'];
    if (!cfg.bridgeToken || typeof token !== 'string' || !safeEqual(token, cfg.bridgeToken)) throw new HttpError(401, 'bridge_auth', 'token inválido');
    return db.all(`SELECT e.received_at, c.kind, c.mode, e.is_fixture, e.event_type, e.status, e.task_id IS NOT NULL AS tarefa
      FROM source_events e JOIN connections c ON c.id = e.connection_id ORDER BY e.received_at DESC LIMIT 15`);
  });

  app.post('/internal/admin/backup', async (req) => {
    const token = req.headers['x-ergon-bridge-token'];
    if (!cfg.bridgeToken || typeof token !== 'string' || !safeEqual(token, cfg.bridgeToken)) throw new HttpError(401, 'bridge_auth', 'token inválido');
    return { ok: true, ...backupNow() };
  });

  // Saúde e diagnóstico (só o dono; tudo local, nada sai do computador) -----------------------------------------
  // um motor por pessoa: o painel de quem administra mostra o motor dela (cada pessoa vê o seu em Conexões › IA)
  const MOTOR_STATE: Record<string, string> = { aberto: 'aberto', ligando: 'aguardando', renovando: 'aguardando', desligado: 'desligado', erro: 'erro' };
  const healthDepsFor = (a: AuthContext) => ({ db, cfg, vault, hermes: motors.perPerson ? motors.hermes(a.workspaceId) : hermes, executorMode: () => executor.mode,
    motorVault: () => (motors.perPerson ? { state: MOTOR_STATE[motors.state(a.userId).state], lastError: motors.state(a.userId).error } : { state: hermesVault.state, lastError: hermesVault.lastError }),
    motor: () => (motors.perPerson ? motors.saude(a.userId) : null),
    // do cache das ferramentas: o motor foi lido e não traz o conjunto das Conexões (vale também com um motor só)
    semConexoes: () => motorSemConjunto(CONEXOES, motorScope(a.workspaceId)),
    espaco: () => motors.espaco() });
  app.get('/api/saude', async (req) => healthPanel(healthDepsFor(admin(req))));
  /** Erro do gerente de motores em linguagem simples (a tela mostra; nada de código de erro do motor de contêineres). */
  const gerenteErro = (e: unknown): HttpError => {
    const st = Number((e as { status?: number }).status);
    const tecnico = scrub((e as Error)?.message, 300);
    // 409: o motivo do Ergon ("este cofre não está na lista…") passa; o do gerente, com peça interna, vira texto simples
    if (st === 409) return new HttpError(409, 'volume', paraTela(tecnico, 'Este cofre ainda está em uso ou não pode ser apagado agora: nada foi apagado.'));
    if (st === 404 || st === 405) return new HttpError(409, 'manager_old', 'Esta instalação ainda não faz esta limpeza: ela chega com a próxima atualização do Ergon.');
    log.warn({ erro: tecnico }, 'gerente de motores: a limpeza falhou');
    return new HttpError(502, 'manager', 'A limpeza não respondeu agora. Tente de novo em instantes.');
  };
  // Liberar espaço: as versões antigas do motor que nenhum motor usa (nunca dados). Apagar sempre confirma: a tela pede
  // a confirmação e ela vem no corpo
  app.post('/api/saude/liberar-espaco', {
    schema: { body: { type: 'object', additionalProperties: false, required: ['confirmar'], properties: { confirmar: { const: true } } } },
  }, async (req) => {
    const a = admin(req);
    if (!motors.perPerson) throw new HttpError(409, 'single_motor', 'Nesta instalação não há versões antigas da equipe para liberar por aqui.');
    const r = await motors.limpar().catch((e: unknown) => { throw gerenteErro(e); });
    audit(db, bus, { workspaceId: a.workspaceId, actorType: 'user', actorId: a.userId, action: 'admin.liberar_espaco', evidence: { liberado: r.liberado, removidas: r.removidas },
      result: r.removidas ? `${r.removidas} versão(ões) antiga(s) da equipe apagada(s)` : 'nada para liberar' });
    bus.publish(a.workspaceId, 'motor.changed', {});
    return r;
  });
  // Cofre de uma conta que já não existe: só os que o servidor confere (pessoa fora do banco); confirmação com o nome do
  // cofre no corpo e a identidade confirmada há pouco (não tem volta)
  app.delete('/api/saude/volumes/:nome', {
    schema: { params: { type: 'object', required: ['nome'], properties: { nome: { type: 'string', pattern: '^ergon_motor-[a-f0-9]{32}$' } } },
      body: { type: 'object', additionalProperties: false, required: ['confirmar'], properties: { confirmar: S.str(64, 1) } } },
  }, async (req) => {
    const a = admin(req);
    const nome = (req.params as { nome: string }).nome;
    if ((req.body as { confirmar: string }).confirmar !== nome) throw new HttpError(400, 'confirm', 'Confirme o cofre que vai ser apagado.');
    requireRecentAuth(a);
    const r = await motors.apagarVolume(nome).catch((e: unknown) => { throw gerenteErro(e); });
    audit(db, bus, { workspaceId: a.workspaceId, actorType: 'user', actorId: a.userId, action: 'admin.apagar_cofre', evidence: { conta: r.conta }, result: `cofre apagado (${r.conta})` });
    bus.publish(a.workspaceId, 'motor.changed', {});
    return { ok: true };
  });
  // A cópia antiga dos dados da equipe (sem cifra, de antes do cofre) que o cofre não confirmou ter recebido: nunca sai
  // sozinha; só quem administra decide, com a confirmação de que não tem volta no corpo e a identidade confirmada há pouco
  app.post('/api/saude/dados-antigos', {
    schema: { body: { type: 'object', additionalProperties: false, required: ['confirmar'], properties: { confirmar: { const: 'apagar sem volta' } } } },
  }, async (req) => {
    const a = admin(req);
    if (!motors.perPerson) throw new HttpError(409, 'single_motor', 'Nesta instalação não há cópia antiga dos dados da equipe para apagar por aqui.');
    requireRecentAuth(a);
    const r = await motors.decidirDadosAntigos(a.userId).catch((e: unknown) => { throw gerenteErro(e); });
    audit(db, bus, { workspaceId: a.workspaceId, actorType: 'user', actorId: a.userId, action: 'admin.apagar_dados_antigos', targetType: 'equipe', targetId: a.userId,
      evidence: { copiaAntiga: r.apagado ? 'apagada' : 'já não existia', semConfirmacaoDoCofre: r.porque },
      result: r.apagado ? 'cópia antiga dos dados da equipe (sem cifra, de antes do cofre) apagada por decisão de quem administra, sem a confirmação de que o cofre a recebeu' : 'a cópia antiga dos dados da equipe já não existia' });
    bus.publish(a.workspaceId, 'motor.changed', {});
    return { ok: true, apagado: r.apagado };
  });
  // quem administra decidiu manter a cópia antiga: nada é apagado; o aviso vira informação (sem pesar na Saúde)
  app.post('/api/saude/dados-antigos/manter', async (req) => {
    const a = admin(req);
    if (!motors.perPerson) throw new HttpError(409, 'single_motor', 'Nesta instalação não há cópia antiga dos dados da equipe.');
    let r: { porque: string };
    try { r = motors.manterDadosAntigos(a.userId); } catch (e) { throw new HttpError(409, 'nothing', e instanceof Error ? e.message : 'Não há cópia antiga esperando a sua decisão.'); }
    audit(db, bus, { workspaceId: a.workspaceId, actorType: 'user', actorId: a.userId, action: 'admin.manter_dados_antigos', targetType: 'equipe', targetId: a.userId,
      evidence: { copiaAntiga: 'mantida', semConfirmacaoDoCofre: r.porque }, result: 'quem administra decidiu manter a cópia antiga dos dados da equipe (sem cifra, de antes do cofre)' });
    bus.publish(a.workspaceId, 'motor.changed', {});
    return { ok: true };
  });
  app.get('/api/saude/diagnostico', async (req, reply) => {
    const a = admin(req);
    const d = await diagnostics(healthDepsFor(a));
    audit(db, bus, { workspaceId: a.workspaceId, actorType: 'user', actorId: a.userId, action: 'admin.diagnostico', result: 'pacote gerado (sem conteúdo do usuário)' });
    reply.header('Content-Disposition', `attachment; filename="ergon-diagnostico-${new Date().toISOString().slice(0, 10)}.json"`);
    reply.header('Cache-Control', 'private, no-store');
    return d;
  });

  // Backup ------------------------------------------------------------------------------------------------
  app.post('/api/admin/backup', async (req) => {
    const a = admin(req);
    const b = backupNow();
    audit(db, bus, { workspaceId: a.workspaceId, actorType: 'user', actorId: a.userId, action: 'admin.backup', evidence: { file: b.file, ...b.counts, missing: b.missing }, result: 'ok' });
    return { ok: true, ...b, dir: 'volume ergon-data: /data/backups' };
  });

  // SSE: uma conexão multiplexada por workspace ----------------------------------------------------------
  app.get('/api/events', async (req, reply) => {
    const a = auth(req);
    const after = Number(req.headers['last-event-id'] ?? (req.query as { after?: string }).after ?? 0) || 0;
    reply.hijack();
    const res = reply.raw;
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive',
      'X-Content-Type-Options': 'nosniff', 'X-Accel-Buffering': 'no',
    });
    const send = (e: { seq: number; type: string; data: unknown }) => res.write(`id: ${e.seq}\nevent: ${e.type}\ndata: ${JSON.stringify(e.data)}\n\n`);
    res.write('retry: 3000\n\n');
    if (after) {
      const missed = bus.since(a.workspaceId, after);
      if (missed === null) res.write('event: resync\ndata: {}\n\n');
      else missed.forEach(send);
    }
    const unsub = bus.subscribe(a.workspaceId, send);
    try { initiative.touch(a.workspaceId, a.userId); } catch { /* presença nunca derruba a conexão */ }
    const hb = setInterval(() => res.write(': hb\n\n'), 15000);
    req.raw.on('close', () => { clearInterval(hb); unsub(); });
  });

  // Ponte interna Hermes → Ergon (rede interna dos contêineres; token próprio) ------------------------------
  /** Motor que chama a ponte (token dele); com um motor por pessoa, o token da instalação não vale aqui. */
  const bridgeMotor = (req: FastifyRequest): string => {
    const m = motors.identify(req.headers['x-ergon-bridge-token']);
    if (!m) throw new HttpError(401, 'bridge_auth', 'token da ponte inválido');
    return m;
  };
  // O canal antigo de Teams e WhatsApp pelo gateway do motor (POST /internal/bridge/v1/events) saiu na rc.29: o Teams
  // é pelo app com relé (services/teams-app), o WhatsApp pelo leitor por QR (services/whatsapp.ts) e o Telegram e o
  // Discord pelas rotas dos canais. Um plugin antigo que ainda mande evento para cá recebe 404 e não responde ninguém.
  registerCanaisRoutes(app, { canais, owner, verify: secApi.verify, bridgeMotor });
  registerSalasRoutes(app, { db, bus, salas, auth, maxChars: cfg.maxInputChars });
  registerCompartilharRoutes(app, { comp: compartilhar, salas, auth, ehDono: owner,
    aplicarAjuste: (ws, userId, rotina, texto) => { routines.update(ws, userId, rotina, { ajustes: { acrescentar: [texto] } }, 'ajustada pelo que foi discutido numa sala'); } });
  // blocos visuais (rc.42): a ferramenta `visual` do motor, a prévia de link e de arquivo, o PNG, o voto e o relatório
  registerVisuaisRoutes(app, { db, bus, cfg, auth, bridgeMotor, busca: cfg.visuaisBusca,
    workspaceDaSessao: async (motor, sessionId, taskId) => { const r = await executor.runForSession(sessionId, taskId); return r && motors.allows(motor, r.workspace_id) ? r.workspace_id : null; } });
  registerWhatsAppEquipeRoutes(app, { equipe: whatsappEquipe, owner, verify: secApi.verify });

  // Plugin do Ergon no motor: antes de cada ferramenta, pergunta de qual agente é a sessão e o que ele pode usar.
  // Resposta mínima (nome do agente, conjuntos liberados e quem tem cada um, para o agente pedir ajuda).
  app.post('/internal/bridge/v1/tool-policy', {
    bodyLimit: 4 * 1024,
    schema: { body: { type: 'object', properties: { session_id: S.str(200), task_id: S.str(200) } } },
  }, async (req) => {
    const motor = bridgeMotor(req);
    const b = req.body as { session_id?: string; task_id?: string };
    const found = await executor.runForSession(String(b.session_id ?? ''), String(b.task_id ?? ''));
    // a sessão de outra pessoa é desconhecida para este motor (nem nome de agente, nem ferramentas)
    const run = found && motors.allows(motor, found.workspace_id) ? found : null;
    const agentId = run?.agent_id ?? null;
    const ag = agentId ? db.get<{ name: string; tools: string | null; workspace_id: string }>("SELECT name, tools, workspace_id FROM agents WHERE id = ? AND status = 'active'", agentId) : undefined;
    if (!ag) return { known: false };
    const list = (v: string | null): string[] => { try { const x = JSON.parse(v ?? '[]'); return Array.isArray(x) ? x.map(String) : []; } catch { return []; } };
    // o que cada agente tem de fato: a lista dele, os recursos com custo (interruptor da equipe) e, com o acesso total da
    // equipe, as protegidas (characters.ts, ferramentasEfetivas)
    const acessoTotal = acessoTotalDaEquipe(db, ag.workspace_id);
    const efetivas = (v: string | null) => ferramentasEfetivas(list(v), { acessoTotal });
    const holders: Record<string, string[]> = {};
    for (const o of db.all<{ name: string; tools: string | null }>("SELECT name, tools FROM agents WHERE workspace_id = ? AND status = 'active'", ag.workspace_id)) {
      for (const ts of toolsetsFor(efetivas(o.tools), { workspaceId: ag.workspace_id })) holders[ts] = [...(holders[ts] ?? []), o.name];
    }
    // guarded: ferramentas que executam código (o plugin orienta o agente a pedir permissão, não a improvisar)
    // competências: o agente carrega só as dele (aprendidas no Treinar + as da biblioteca atribuídas, se tem Skills)
    // rc.51: no modo limpo, só as de fábrica (as enviadas e as da Loja ficam na biblioteca, fora dos agentes)
    const limpo = modoLimpo(db);
    const own = (list(ag.tools).includes('habilidades') ? list(db.get<{ s: string | null }>('SELECT hermes_skills AS s FROM agents WHERE id = ?', agentId)?.s ?? null) : [])
      .filter((s) => !limpo || COMPETENCIAS_PRONTAS.includes(s));
    const skills = [...new Set([...trainings.activeSkills(agentId!).map((x) => x.name), ...own])];
    const tr = run ? trainings.forRun(run) : null;
    const training = tr && tr.status === 'executando' && run!.status !== 'succeeded' ? trainings.policy(tr) : null;
    // no perfil do agente (rc.27): também a memória longa (com aprovação), a busca nas conversas dele e os ajudantes
    const doPerfil = run?.hermes_profile && !training ? extrasDoPerfil(db, ag.workspace_id) : [];
    // a classe de cada ferramenta dos aplicativos conectados pela pessoa (rc.29); sem nenhum, a chave nem vai
    const tipos = appsProprios.politica(ag.workspace_id);
    // rc.51: no modo limpo, os aplicativos conectados pela pessoa (MCP próprio) ficam de fora (bloqueados no motor)
    const fora = limpo ? appsProprios.nomes(ag.workspace_id) : [];
    const conectores = { ligado: list(ag.tools).includes('conectores'), escrita: recursos.escrita(ag.workspace_id), ...(Object.keys(tipos).length ? { tipos } : {}), ...(fora.length ? { fora } : {}) };
    // a gestão do Ergon (rc.29): só o coordenador, fora de um treinamento
    const daGestao = !training && gestao.ehCoordenador({ agent_id: agentId!, workspace_id: ag.workspace_id }) ? [TOOLSET_GESTAO] : [];
    return { known: true, agent: ag.name, conectores, bloqueadas: run ? conexoes.bloqueadas(run) : [], toolsets: training ? ['skills', ...(training.urls.length ? ['web'] : [])] : [...toolsetsFor(efetivas(ag.tools), { workspaceId: ag.workspace_id }), ...doPerfil, ...daGestao], holders, guarded: GUARDED_TOOLSETS, skills, training };
  });

  // Navegador ao vivo (rc.41): o plugin avisa que o navegador de um trabalho abriu, fechou ou voltou sozinho ao agente.
  // rc.51 (corpos): o agente encarnado lista e usa as ferramentas do corpo (corpo_listar, corpo_usar no motor). "perguntar":
  // o plugin confere antes se a pessoa marcou "sempre perguntar" nesta ferramenta (aí o portão do motor pede o sim)
  app.post('/internal/bridge/v1/corpo', {
    bodyLimit: 16 * 1024,
    schema: { body: { type: 'object', required: ['op'], properties: { op: { enum: ['listar', 'usar', 'perguntar'] }, session_id: S.str(200), task_id: S.str(200), ferramenta: S.str(48), argumentos: { type: 'object' } } } },
  }, async (req) => {
    const motor = bridgeMotor(req);
    const b = req.body as { op: 'listar' | 'usar' | 'perguntar'; session_id?: string; task_id?: string; ferramenta?: string; argumentos?: Record<string, unknown> };
    const found = await executor.runForSession(String(b.session_id ?? ''), String(b.task_id ?? ''));
    if (!found || !motors.allows(motor, found.workspace_id)) return { ok: false, status: 'falhou', texto: 'Sessão desconhecida.' };
    const p = corpos.doAgente(found.agent_id);
    if (!p || modoLimpo(db) || estaBloqueado(db, p.user_id)) return { ok: false, status: 'falhou', texto: 'Você não está num corpo agora. Siga sem as ferramentas do corpo.' };
    const fs = corpos.ferramentas(p.id);
    if (b.op === 'listar') return { ok: true, corpo: p.nome, ferramentas: fs.map((f) => ({ nome: f.nome, descricao: f.descricao, parametros: f.parametros, classe: f.classe })) };
    const f = fs.find((x) => x.nome === b.ferramenta);
    if (b.op === 'perguntar') return { ok: true, perguntar: !!f?.sempre_perguntar, corpo: p.nome, fisico: !!f?.fisico };
    // revisão de segurança (onda 4): o corpo é de quem pareou a ponte; outra pessoa não usa, e depois de ler conteúdo
    // de fora nesta execução o corpo só lê ("sempre perguntar" fica no portão do motor, antes desta chamada)
    if (!f) return corpos.chamar(p, found.agent_id, String(b.ferramenta ?? ''), b.argumentos ?? {});
    const quem = conexoes.quemPediu(found);
    if (quem && quem !== p.user_id) return { ok: false, status: 'falhou', texto: `O corpo "${p.nome}" é de outra pessoa: só ela o usa. Siga sem ele.` };
    if (f.classe !== 'leitura' && conexoes.leu(found).deFora) return { ok: false, status: 'falhou', texto: `Depois de ler conteúdo de fora, o corpo "${p.nome}" só lê. Diga à pessoa o que faria e pare.` };
    return corpos.chamar(p, found.agent_id, f.nome, b.argumentos ?? {});
  });

  app.post('/internal/bridge/v1/navegador', {
    bodyLimit: 4 * 1024,
    schema: { body: { type: 'object', required: ['evento'], properties: { evento: { enum: ['ativo', 'fim', 'devolvido'] }, session_id: S.str(200), task_id: S.str(200), motivo: S.str(20) } } },
  }, async (req) => {
    const motor = bridgeMotor(req);
    const b = req.body as { evento: 'ativo' | 'fim' | 'devolvido'; session_id?: string; task_id?: string; motivo?: string };
    const found = await executor.runForSession(String(b.session_id ?? ''), String(b.task_id ?? ''));
    // a sessão de outra pessoa é desconhecida para este motor
    if (found && motors.allows(motor, found.workspace_id)) navegador.aviso(found, b.evento, b.motivo);
    return { ok: true };
  });

  // Controle do computador (rc.42): cada ação da ferramenta do motor passa por aqui (decisão, cartão, registro) até o aparelho.
  // A resposta pode esperar a pessoa decidir no cartão (até 240 s); a captura de tela volta inteira, só para o agente.
  app.post('/internal/bridge/v1/computador', {
    bodyLimit: 64 * 1024,
    schema: { body: { type: 'object', required: ['acao'], properties: { acao: S.str(30, 1), args: { type: 'object' }, session_id: S.str(200), task_id: S.str(200) } } },
  }, async (req) => {
    const motor = bridgeMotor(req);
    const b = req.body as { acao: string; args?: Record<string, unknown>; session_id?: string; task_id?: string };
    const found = await executor.runForSession(String(b.session_id ?? ''), String(b.task_id ?? ''));
    if (!found || !motors.allows(motor, found.workspace_id)) return { ok: false, code: 'sem_trabalho', error: 'Esta conversa não é de um trabalho do Ergon: o controle do computador só vale para os agentes do Ergon.' };
    return computador.doMotor(found, b.acao, b.args ?? {});
  });

  // Ajudantes temporários (subagentes do motor): o plugin avisa o começo e o fim (com o resultado). A execução do Ergon
  // espera os que faltam e continua com o resultado antes de entregar (RunExecutor.continuarComAjudantes).
  app.post('/internal/bridge/v1/ajudante', {
    bodyLimit: 64 * 1024,
    schema: { body: { type: 'object', required: ['evento', 'filho'], properties: { evento: { enum: ['inicio', 'fim'] }, session_id: S.str(200), filho: S.str(200, 1), estado: S.str(40), resumo: S.str(24_000) } } },
  }, async (req) => {
    const motor = bridgeMotor(req);
    const b = req.body as { evento: 'inicio' | 'fim'; session_id?: string; filho: string; estado?: string; resumo?: string };
    const found = await executor.runForSession(String(b.session_id ?? ''), '');
    const run = found && motors.allows(motor, found.workspace_id) && (found.status === 'running' || found.status === 'waiting_user') ? found : null;
    if (!run) return { ok: false };
    if (b.evento === 'inicio') executor.ajudanteComecou(run.id, b.filho);
    else executor.ajudanteTerminou(run.id, b.filho, b.estado ?? '', b.resumo ?? '');
    return { ok: true };
  });

  // Rotinas no agendador do motor (rc.27): o job da rotina disparou no perfil do agente; o Ergon roda o horário (coleta,
  // condição, trabalho do agente, conferência). O mesmo horário tem a mesma chave dos dois lados: nunca roda em dobro.
  app.post('/internal/bridge/v1/rotina/disparo', {
    bodyLimit: 4 * 1024,
    schema: { body: { type: 'object', required: ['rotina'], properties: { rotina: { type: 'string', pattern: '^rtn_[0-9a-f]{32}$' }, perfil: S.str(40), em: { type: 'number' } } } },
  }, async (req) => {
    const motor = bridgeMotor(req);
    const b = req.body as { rotina: string; perfil?: string; em?: number };
    const r = db.get<{ workspace_id: string }>('SELECT workspace_id FROM routines WHERE id = ?', b.rotina);
    // a rotina de outra pessoa é desconhecida para este motor
    if (!r || !motors.allows(motor, r.workspace_id)) return { ok: false, resultado: 'ignorada' };
    const resultado = routines.disparoDoMotor(r.workspace_id, b.rotina, Number(b.em ?? 0) * 1000);
    return { ok: true, resultado };
  });

  // Memória longa: o agente quis anotar algo e a escrita ficou em espera no motor. A pessoa aprova ou recusa no perfil do
  // agente (aba Memória); aqui só avisa a tela.
  app.post('/internal/bridge/v1/memoria-pendente', {
    bodyLimit: 4 * 1024,
    schema: { body: { type: 'object', properties: { session_id: S.str(200), task_id: S.str(200), pending_id: S.str(40) } } },
  }, async (req) => {
    const motor = bridgeMotor(req);
    const b = req.body as { session_id?: string; task_id?: string; pending_id?: string };
    const found = await executor.runForSession(String(b.session_id ?? ''), String(b.task_id ?? ''));
    const run = found && motors.allows(motor, found.workspace_id) ? found : null;
    if (!run) return { ok: false };
    audit(db, null, { workspaceId: run.workspace_id, actorType: 'agent', actorId: run.agent_id, action: 'agent.memory.pending', targetType: 'agent', targetId: run.agent_id,
      evidence: { runId: run.id, pendingId: b.pending_id ?? null }, result: 'anotação na memória esperando a aprovação da pessoa' });
    bus.publish(run.workspace_id, 'agents.memoria', { id: run.agent_id });
    return { ok: true };
  });

  // O plugin barrou uma ferramenta pela lista de bloqueadas (proteção ligada, depois de ler as contas): confere de novo e,
  // se ainda vale, abre o cartão de aprovação. Liberada (a aprovação acabou de chegar), o plugin deixa passar.
  app.post('/internal/bridge/v1/depois-de-ler', {
    bodyLimit: 16 * 1024,
    schema: { body: { type: 'object', required: ['ferramenta'], properties: { session_id: S.str(200), task_id: S.str(200), ferramenta: S.str(60, 1), alvo: S.str(8000) } } },
  }, async (req) => {
    const motor = bridgeMotor(req);
    const b = req.body as { session_id?: string; task_id?: string; ferramenta: string; alvo?: string };
    const found = await executor.runForSession(String(b.session_id ?? ''), String(b.task_id ?? ''));
    const run = found && motors.allows(motor, found.workspace_id) && (found.status === 'running' || found.status === 'waiting_user') ? found : null;
    if (!run) return { liberada: false, texto: 'Esta ferramenta não funciona agora nesta conversa. Continue sem ela.' };
    return conexoes.pedirAprovacao(run, b.ferramenta, b.alvo ?? '');
  });

  // rc.42: o git do Terminal do motor passa por aqui com a senha da concessão; o token da conexão só sai daqui ao serviço
  registrarProxyGit(app, { db, bus, concessoes: concessoesGit,
    credencial: (ws, kind, conta) => integrations.secrets.read<Record<string, string>>(ws, kind, conta),
    liberarTudo: (ws, runId) => { const r = db.get<{ idempotency_key: string; conversation_id: string | null; workspace_id: string }>('SELECT idempotency_key, conversation_id, workspace_id FROM runs WHERE id = ?', runId);
      return !!r && conexoes.liberarTudo(ws, conexoes.conexaoEfetiva(r).userId); } });

  // Ferramentas de conexão no motor: o plugin só repassa; a regra, as credenciais e o registro ficam aqui
  app.post('/internal/bridge/v1/conexoes', {
    bodyLimit: 256 * 1024,
    schema: { body: { type: 'object', required: ['op'], properties: { op: { enum: ['listar', 'executar', 'cartao'] }, session_id: S.str(200), task_id: S.str(200), conexao: S.str(40), conta: S.str(120), acao: S.str(80), parametros: { type: 'object' }, leu_web: { type: 'boolean' },
      cartao: { type: 'string', pattern: '^apr_[0-9a-f]{32}$' }, git: { type: 'boolean' } } } },
  }, async (req) => {
    const motor = bridgeMotor(req);
    const b = req.body as { op: 'listar' | 'executar' | 'cartao'; session_id?: string; task_id?: string; conexao?: string; conta?: string; acao?: string; parametros?: Record<string, unknown>; leu_web?: boolean; cartao?: string; git?: boolean };
    // rc.42: o acesso de git só vai ao plugin que sabe entregá-lo ao git e tirá-lo da resposta (git: true no pedido); o de
    // antes devolveria a resposta inteira ao modelo
    const semGitAntigo = <T extends { git?: unknown; texto: string; gitFim?: boolean }>(r: T): T => {
      if (b.git || !r.git) { if (!b.git) delete r.gitFim; return r; }
      const { git: _fora, ...resto } = r;
      return { ...resto, texto: 'O acesso ao código precisa da versão nova da equipe neste computador: diga à pessoa para atualizar a equipe (Configurações). Nada foi clonado.' } as T;
    };
    const found = await executor.runForSession(String(b.session_id ?? ''), String(b.task_id ?? ''));
    const run = found && motors.allows(motor, found.workspace_id) && (found.status === 'running' || found.status === 'waiting_user') ? found : null;
    if (!run) return { ok: false, status: 'falhou', texto: 'Esta ferramenta só funciona dentro de um trabalho em andamento no Ergon.' };
    const tools = ((): string[] => { try { return JSON.parse(db.get<{ tools: string | null }>("SELECT tools FROM agents WHERE id = ? AND status = 'active'", run.agent_id)?.tools ?? '[]') as string[]; } catch { return []; } })();
    if (!tools.includes('contas')) return { ok: false, status: 'falhou', texto: 'As Conexões não estão liberadas para este agente: peça a um colega que tenha, ou diga à pessoa.' };
    if (b.op === 'listar') return { ok: true, status: 'feita', texto: conexoes.listar(run.workspace_id, b.conexao) };
    // a ferramenta segurou o turno no portão de aprovação do motor e a pessoa decidiu (ou o prazo acabou): o que vale é o daqui
    if (b.op === 'cartao') return b.cartao ? semGitAntigo(conexoes.resultadoDoCartao(run, b.cartao)) : { ok: false, status: 'falhou', texto: 'Cartão desconhecido.' };
    if (!b.conexao || !b.acao) return { ok: false, status: 'falhou', texto: 'Diga a conexão e a ação (veja conexoes_listar).' };
    if (!platformToolsets(motorScope(run.workspace_id)).at) await aiOf(run.workspace_id).refreshToolsets(); // codigoLigado precisa da leitura
    // a regra de execução de código olha o agente desta execução (codigoLigado lê daqui)
    const conexao = b.conexao; const acao = b.acao;
    // conta: qual das contas do aplicativo (o apelido, o e-mail ou o número); sem dizer, a principal
    return semGitAntigo(await runAtual.run(run, () => conexoes.executar(run, conexao, acao, b.parametros ?? {}, { leuWeb: b.leu_web, conta: b.conta })));
  });

  // Gestão pelo coordenador (rc.29): o plugin só repassa; a regra, a sessão da pessoa e o registro ficam aqui (gestao.ts)
  app.post('/internal/bridge/v1/gestao', {
    bodyLimit: 256 * 1024,
    schema: { body: { type: 'object', required: ['op'], properties: { op: { enum: ['listar', 'executar', 'cartao'] }, session_id: S.str(200), task_id: S.str(200), area: S.str(60), acao: S.str(80), parametros: { type: 'object' },
      cartao: { type: 'string', pattern: '^apr_[0-9a-f]{32}$' } } } },
  }, async (req) => {
    const motor = bridgeMotor(req);
    const b = req.body as { op: 'listar' | 'executar' | 'cartao'; session_id?: string; task_id?: string; area?: string; acao?: string; parametros?: Record<string, unknown>; cartao?: string };
    const found = await executor.runForSession(String(b.session_id ?? ''), String(b.task_id ?? ''));
    // a sessão de outra pessoa é desconhecida para este motor
    const run = found && motors.allows(motor, found.workspace_id) && (found.status === 'running' || found.status === 'waiting_user') ? found : null;
    if (!run) return { ok: false, status: 'falhou', texto: 'Esta ferramenta só funciona dentro de um trabalho em andamento no Ergon.' };
    if (!gestao.ehCoordenador(run)) return { ok: false, status: 'falhou', texto: 'A gestão do Ergon é da coordenação: peça ao coordenador.' };
    if (b.op === 'listar') return { ok: true, status: 'feita', texto: gestao.listar(b.area) };
    if (b.op === 'cartao') return b.cartao ? gestao.resultadoDoCartao(run, b.cartao) : { ok: false, status: 'falhou', texto: 'Cartão desconhecido.' };
    if (!b.acao) return { ok: false, status: 'falhou', texto: 'Diga a ação (veja gestao_listar).' };
    return gestao.executar(run, b.acao, b.parametros ?? {});
  });

  app.post('/internal/bridge/v1/training-event', {
    bodyLimit: 64 * 1024,
    schema: { body: { type: 'object', properties: { session_id: S.str(200), task_id: S.str(200), tool: S.str(40), pending_id: S.str(40), staged: { type: 'boolean' }, skill: S.str(120),
      reads: { type: 'array', maxItems: 20, items: { type: 'object', properties: { url: S.str(2000), chars: { type: 'integer' }, ok: { type: 'boolean' }, error: S.str(300) } } } } } },
  }, async (req) => {
    const motor = bridgeMotor(req);
    const b = req.body as { session_id?: string; task_id?: string; tool?: string; pending_id?: string; staged?: boolean; skill?: string; reads?: Array<{ url: string; chars: number; ok: boolean; error?: string }> };
    const found = await executor.runForSession(String(b.session_id ?? ''), String(b.task_id ?? ''));
    const run = found && motors.allows(motor, found.workspace_id) ? found : null;
    // uso de uma competência aprendida numa conversa ou tarefa (prova de uso; só conta a do próprio agente)
    if (b.tool === 'skill_view') {
      const ok = !!run && !!b.skill && trainings.used(run, b.skill);
      // estudada de links ou documentos: o que ela traz é conteúdo de fora para a sessão que a carregou
      if (ok && trainings.estudadaDeFora(run!, b.skill!)) conexoes.marcar(run!, { privado: false, motivo: 'competência estudada de links ou documentos' });
      return { ok };
    }
    const tr = run ? trainings.forRun(run) : null;
    if (!tr) return { ok: false };
    trainings.event(tr, { tool: String(b.tool ?? ''), pending_id: b.pending_id, staged: b.staged, reads: b.reads });
    return { ok: true };
  });

  // A entrega no modelo (ferramenta entregar do plugin; modelos-entrega.ts): valida e registra para o card da execução.
  // Fora do modelo, os erros voltam ao agente, que refaz no mesmo turno; depois de MAX_RECUSAS, segue sem (o Ergon monta
  // o formato mínimo seguro ao fim). A entrega só vale para o card da execução que chamou (a sessão diz qual).
  app.post('/internal/bridge/v1/entrega', {
    bodyLimit: 128 * 1024,
    schema: { body: { type: 'object', required: ['entrega'], properties: { session_id: S.str(200), task_id: S.str(200), entrega: { type: 'object' } } } },
  }, async (req) => {
    const motor = bridgeMotor(req);
    const b = req.body as { session_id?: string; task_id?: string; entrega: unknown };
    const found = await executor.runForSession(String(b.session_id ?? ''), String(b.task_id ?? ''));
    const run = found && motors.allows(motor, found.workspace_id) && (found.status === 'running' || found.status === 'waiting_user') ? found : null;
    if (!run) return { ok: false, status: 'falhou', texto: 'Esta ferramenta só funciona dentro de um trabalho em andamento no Ergon.' };
    // fora de um card (uma conversa), a entrega vai como texto: nada a registrar
    const taskId = cardDaExecucao(db, run);
    if (!taskId) return { ok: true, status: 'sem_card', texto: 'Fora de um card a entrega vai no texto da conversa: siga.' };
    // a conferência das referências: id interno só deste workspace; link só dos aplicativos das Conexões (e do próprio
    // Ergon); citar é obrigatório quando o trabalho leu objetos das contas (o registro do serviço diz)
    const origem = /^pede-entrega-\d+-(.+)$/.exec(run.idempotency_key)?.[1] ?? run.id;
    const tabela: Record<string, string> = { art: 'artifacts', tsk: 'tasks', cnv: 'conversations' };
    const v = validarEntrega(b.entrega, lerAjustes(db, run.workspace_id), {
      idValido: (rid) => { const t = tabela[rid.slice(0, 3)]; return !!t && !!db.get(`SELECT 1 AS x FROM ${t} WHERE id = ? AND workspace_id = ?`, rid, run.workspace_id); },
      exigirReferencias: !!db.get("SELECT 1 AS x FROM conexao_acoes WHERE run_id IN (?, ?) AND risco = 'ler' AND status = 'feita' LIMIT 1", run.id, origem),
      dominios: [new URL(cfg.publicUrl).hostname],
    });
    if (!v.ok) {
      const n = registrarRecusa(db, run.workspace_id, { taskId, runId: run.id, erros: v.erros });
      if (n >= MAX_RECUSAS) return { ok: true, status: 'minimo', texto: `A entrega não passou em ${n} tentativas: o Ergon monta o formato mínimo com o seu texto. Siga e termine.` };
      return { ok: false, status: 'recusada', erros: v.erros, restam: MAX_RECUSAS - n, texto: `A entrega não está no modelo. Corrija e chame entregar de novo: ${v.erros.join(' · ')}` };
    }
    registrar(db, run.workspace_id, { taskId, runId: run.id, entrega: v.entrega });
    bus.publish(run.workspace_id, 'tasks.changed', { id: taskId });
    return { ok: true, status: 'registrada', texto: 'Entrega registrada: o cartão da pessoa mostra este resumo. Termine com o texto da entrega.' };
  });

  // Cartões pedidos pelo agente (ferramentas perguntar, pedir_chave e pedir_senha_admin do plugin): abrir e consultar. A
  // resposta de uma pergunta e a senha de administrador de um trabalho só voltam por aqui, à execução que pediu; o valor de
  // uma chave nunca passa por esta rota (o Ergon o manda direto à ponte de controle do motor).
  const cartaoBase = { session_id: S.str(200), task_id: S.str(200), pedido: { type: 'string', pattern: '^[a-f0-9]{16,64}$' }, tipo: { enum: ['pergunta', 'chave', 'sudo'] } };
  app.post('/internal/bridge/v1/cartao', {
    bodyLimit: 64 * 1024,
    schema: { body: { type: 'object', required: ['pedido', 'tipo'], properties: { ...cartaoBase, nome: S.str(80), motivo: S.str(400),
      perguntas: { type: 'array', maxItems: 5, items: { type: 'object', required: ['qid', 'pergunta'], properties: { qid: S.str(20, 1), pergunta: S.str(2000, 1),
        opcoes: { type: 'array', maxItems: 4, items: S.str(8000) }, varias: { type: 'boolean' } } } } } } },
  }, async (req) => {
    const motor = bridgeMotor(req);
    const b = req.body as PedidoCartao & { session_id?: string; task_id?: string; perguntas?: Array<{ qid: string; pergunta: string; opcoes?: string[]; varias?: boolean }> };
    const found = await executor.runForSession(String(b.session_id ?? ''), String(b.task_id ?? ''));
    const run = found && motors.allows(motor, found.workspace_id) ? found : null;
    return cartoes.abrir(run, { pedido: b.pedido, tipo: b.tipo, nome: b.nome, motivo: b.motivo,
      perguntas: (b.perguntas ?? []).map((q) => ({ qid: q.qid, pergunta: q.pergunta, opcoes: q.opcoes ?? [], varias: q.varias === true })) });
  });
  app.post('/internal/bridge/v1/cartao/estado', {
    bodyLimit: 4 * 1024,
    schema: { body: { type: 'object', required: ['pedido'], properties: { ...cartaoBase, desistir: { type: 'boolean' } } } },
  }, async (req) => {
    const motor = bridgeMotor(req);
    const b = req.body as { pedido: string; desistir?: boolean };
    // a execução é a do cartão (não a mais recente da sessão: outra pode ter começado na mesma conversa)
    const l = db.get<{ run_id: string }>('SELECT run_id FROM cartoes_motor WHERE pedido = ?', b.pedido);
    const run = l ? db.get<RunRow>('SELECT * FROM runs WHERE id = ?', l.run_id) : undefined;
    return cartoes.estado(run && motors.allows(motor, run.workspace_id) ? run : null, b.pedido, b.desistir === true);
  });
  // os ganchos de espera humana do motor: toda vez que ele para esperando uma pessoa (nunca traz o que ela digitou)
  app.post('/internal/bridge/v1/espera', {
    bodyLimit: 4 * 1024,
    schema: { body: { type: 'object', properties: { fase: S.str(20), kind: S.str(40), request_id: S.str(64), session_id: S.str(200), outcome: S.str(40) } } },
  }, async (req) => {
    bridgeMotor(req);
    cartoes.espera(req.body as { fase?: string; kind?: string; outcome?: string });
    return { ok: true };
  });


  // Esqueleto do workspace (shared/blueprint.ts): a forma, sem segredos nem direitos (aplicar: importBlueprint, pelos
  // modelos de equipe e pelo módulo opcional, instala tudo pausado) ----------------------------------------------------
  app.get('/api/blueprint/export', async (req) => exportBlueprint(db, routines, owner(req).workspaceId));

  // Pacotes .ergon (só dados: tema, efeitos, pets, aparências, equipe) — instalar, prévia, desfazer --------------
  // chave oficial do Ergon (pacotes que vêm com ele) + as que a instalação acrescentar (ERGON_PACKAGE_KEYS: id=SPKI,…)
  const officialKeys = { ...OFFICIAL_KEYS, ...Object.fromEntries((process.env.ERGON_PACKAGE_KEYS ?? '').split(',').map((x) => x.split('=')).filter((x) => x.length === 2 && x[0] && x[1])) };
  const packages = new Packages(db, bus, routines, limits, officialKeys);
  // loja: oficiais embutidos (sem internet) e modelos da comunidade (índice público, só quando a pessoa pede)
  const catalog = new Catalog({ db, packages, keys: officialKeys, dir: cfg.catalogDir, indexUrl: cfg.communityCatalogUrl, fetchImpl: cfg.catalogFetch });
  app.get('/api/packages/catalog/official', async (req) => catalog.official(auth(req).workspaceId));
  app.get('/api/packages/catalog/official/:id/preview/:n', {
    schema: { params: { type: 'object', required: ['id', 'n'], properties: { id: { type: 'string', pattern: '^[a-z0-9][a-z0-9.-]{2,100}$' }, n: { type: 'string', pattern: '^[0-9]$' } } } },
  }, async (req, reply) => {
    auth(req);
    const p = req.params as { id: string; n: string };
    const x = catalog.officialPreview(p.id, Number(p.n));
    return reply.header('content-type', x.type).header('cache-control', 'private, max-age=3600').header('content-security-policy', "default-src 'none'").send(x.bytes);
  });
  app.post('/api/packages/catalog/official/install', { schema: { body: { type: 'object', additionalProperties: false, required: ['id'], properties: { id: S.str(110, 5) } } } },
    async (req) => { const a = owner(req); return catalog.installOfficial(a.workspaceId, a.userId, (req.body as { id: string }).id); });
  app.get('/api/packages/catalog/bundled', async (req) => catalog.bundled(auth(req).workspaceId));
  app.post('/api/packages/catalog/bundled/install', { schema: { body: { type: 'object', additionalProperties: false, required: ['id'], properties: { id: S.str(110, 5) } } } },
    async (req) => { const a = owner(req); return catalog.installBundled(a.workspaceId, a.userId, (req.body as { id: string }).id); });
  app.get('/api/packages/catalog/community', async (req) => catalog.community(auth(req).workspaceId, (req.query as { atualizar?: string }).atualizar === '1'));
  app.post('/api/packages/catalog/community/install', { schema: { body: { type: 'object', additionalProperties: false, required: ['id'], properties: { id: S.str(110, 5) } } } },
    async (req) => { const a = owner(req); return catalog.installCommunity(a.workspaceId, a.userId, (req.body as { id: string }).id); });
  const ergonBody = { bodyLimit: 21 * 1024 * 1024 };
  app.addContentTypeParser('application/x-ergon', { parseAs: 'buffer' }, (_req, body, done) => done(null, body));
  app.get('/api/packages', async (req) => packages.list(auth(req).workspaceId));
  app.get('/api/packages/cosmetics', async (req) => packages.cosmetics(auth(req).workspaceId));
  // efeitos que dá para escolher por agente: só os dos pacotes instalados e ativos (comprar ou instalar é na loja)
  app.get('/api/packages/fx-options', async (req) => fxOptions(db, auth(req).workspaceId));
  app.post('/api/packages/preview', ergonBody, async (req) => packages.preview(owner(req).workspaceId, req.body as Buffer));
  app.post('/api/packages/install', ergonBody, async (req) => { const a = owner(req); return packages.install(a.workspaceId, a.userId, req.body as Buffer); });
  app.delete('/api/packages/:id', { schema: { params: idParams('pkg') } }, async (req) => { const a = owner(req); packages.uninstall(a.workspaceId, a.userId, (req.params as { id: string }).id); return { ok: true }; });
  // editor simples: monta um .ergon (efeito, pet ou tema) para ver na cidade, baixar e publicar; mesma validação da instalação

  // rc.51: tema da plataforma (Configurações › Aparência). O da empresa é um pacote .ergon (quem administra instala; Desfazer
  // em Pacotes); o pessoal fica na conta da pessoa, se quem administra deixar. A marca (nome, logo, fonte) não muda.
  const TEMA_PESSOAL = (u: string) => `aparencia.tema:${u}`;
  const pessoalPermitido = (ws: string) => getSetting(db, ws, 'aparencia.pessoal') !== '0';
  const lerPessoal = (ws: string, u: string): TemaPlataforma | null => { try { const t = JSON.parse(getSetting(db, ws, TEMA_PESSOAL(u)) ?? 'null'); const v = t ? validarTemaPlataforma(t) : null; return v?.ok ? v.tema : null; } catch { return null; } };
  const corpoTema = { type: 'object', additionalProperties: true, maxProperties: 12 } as const;
  app.get('/api/aparencia', async (req) => {
    const a = auth(req);
    const empresa = packages.temaDaPlataforma(a.workspaceId);
    const permitido = pessoalPermitido(a.workspaceId);
    return { empresa: empresa ? { id: empresa.id, titulo: empresa.titulo, tema: empresa.tema } : null, pessoal: permitido ? lerPessoal(a.workspaceId, a.userId) : null, pessoalPermitido: permitido, podeAdministrar: a.role === 'owner' };
  });
  app.put('/api/aparencia/pessoal', { schema: { body: { type: 'object', additionalProperties: false, required: ['tema'], properties: { tema: { anyOf: [corpoTema, { type: 'null' }] } } } } }, async (req) => {
    const a = auth(req);
    if (!pessoalPermitido(a.workspaceId)) throw new HttpError(403, 'aparencia_da_empresa', 'Quem administra definiu a aparência para todos.');
    const t = (req.body as { tema: unknown }).tema;
    if (t === null) { setSetting(db, a.workspaceId, TEMA_PESSOAL(a.userId), 'null'); return { tema: null, ajustes: [] }; }
    const v = validarTemaPlataforma(t);
    if (!v.ok) throw new HttpError(400, 'tema', v.erros.join('; '));
    setSetting(db, a.workspaceId, TEMA_PESSOAL(a.userId), JSON.stringify(v.tema));
    return { tema: v.tema, ajustes: v.ajustes };
  });
  app.post('/api/aparencia/da-empresa', { schema: { body: { type: 'object', additionalProperties: false, required: ['cores'], properties: { cores: { type: 'array', minItems: 1, maxItems: 3, items: S.str(7, 7) }, nome: S.str(60) } } } }, async (req) => {
    auth(req);
    const b = req.body as { cores: string[]; nome?: string };
    if (!b.cores.every((c) => /^#[0-9a-fA-F]{6}$/.test(c))) throw new HttpError(400, 'cores', 'Use cores #rrggbb.');
    return { tema: temaDaEmpresa(b.cores, b.nome) };
  });
  const pacoteDoTema = (t: TemaPlataforma, nome: string) => buildPackage({ package_id: `local.ergon.tema-${crypto.randomBytes(4).toString('hex')}`, version: '1.0.0', title: nome.slice(0, 80) || 'Tema',
    summary: 'Tema da plataforma', creator_id: 'local', license: 'CC-BY-4.0', ergon: { min: '0.2.0' }, kind: 'tema-plataforma' }, { tema: t });
  app.put('/api/aparencia/empresa', { schema: { body: { type: 'object', additionalProperties: false, required: ['tema'], properties: { tema: corpoTema, pessoal: { type: 'boolean' } } } } }, async (req) => {
    const a = owner(req);
    const b = req.body as { tema: unknown; pessoal?: boolean };
    const v = validarTemaPlataforma(b.tema);
    if (!v.ok) throw new HttpError(400, 'tema', v.erros.join('; '));
    const r = packages.install(a.workspaceId, a.userId, await pacoteDoTema(v.tema, v.tema.nome ?? 'Tema da empresa'));
    if (b.pessoal !== undefined) setSetting(db, a.workspaceId, 'aparencia.pessoal', b.pessoal ? '1' : '0');
    return { id: r.id, tema: v.tema, ajustes: v.ajustes };
  });
  app.put('/api/aparencia/permissao', { schema: { body: { type: 'object', additionalProperties: false, required: ['pessoal'], properties: { pessoal: { type: 'boolean' } } } } }, async (req) => {
    const a = owner(req);
    setSetting(db, a.workspaceId, 'aparencia.pessoal', (req.body as { pessoal: boolean }).pessoal ? '1' : '0');
    bus.publish(a.workspaceId, 'aparencia.changed', {});
    return { pessoal: (req.body as { pessoal: boolean }).pessoal };
  });
  app.post('/api/aparencia/exportar', { schema: { body: { type: 'object', additionalProperties: false, required: ['tema'], properties: { tema: corpoTema } } } }, async (req, reply) => {
    auth(req);
    const v = validarTemaPlataforma((req.body as { tema: unknown }).tema);
    if (!v.ok) throw new HttpError(400, 'tema', v.erros.join('; '));
    const buf = await pacoteDoTema(v.tema, v.tema.nome ?? 'Tema');
    return reply.header('content-type', 'application/x-ergon').header('content-disposition', 'attachment; filename="tema.ergon"').send(buf);
  });

  // cliente do Ergon World (server/src/world): sem o endereço do World, só o estado -----------------------------
  app.get('/api/distribution', async () => ({ distribution: cfg.distribution, world: world?.status() ?? { available: false } }));
  // cards do quadro na nuvem: o mesmo pedido que o agente receberia aqui, e a resposta de volta pelo mesmo caminho
  const cloudTasks: CloudTasksHost = {
    brief: (ws, taskId) => teamwork.cloudBrief(ws, taskId),
    handedOff: (ws, taskId) => teamwork.cloudHandedOff(ws, taskId),
    finished: (ws, taskId, r) => { teamwork.cloudFinished(ws, taskId, r); },
    providerKey: (ws, provider) => providerKeyOf(integrations, ws, provider),
    defaultModel: (ws) => ({ provider: aiOf(ws).cachedDefaultProvider(), model: aiOf(ws).cachedDefault() }),
    note: (ws, taskId, action, text) => audit(db, bus, { workspaceId: ws, actorType: 'system', actorId: 'ergon', action, targetType: 'task', targetId: taskId, result: text }),
  };
  if (world) await world.register({ app, cfg, db, bus, vault, publicRoutes: PUBLIC_API, auth, owner, admin, recovery: worldRecovery, controlFor: (ws) => motors.control(ws), routines, limits, tasks: cloudTasks, integrations, salas,
    createWorkspace: (userId, name) => createOwnWorkspace(db, personKeys(), userId, name, cfg.slotsPerFloor),
    // os canais com a nuvem do Ergon World: o contêiner responde pelas contas ligadas enquanto o computador está fechado
    canaisNuvem: { reserva: (ws, x) => teamsApp.reserva(ws, x), atender: (x) => teamsApp.atender(x), ligavel: () => !!teamsApp.base(), instalacao: () => teamsApp.instalacaoNoRele(), sincronizadas: (ws, ids) => teamsApp.sincronizadas(ws, ids), ocupado: () => teamsApp.ocupado() },
    // o papel de cada membro no World vale para o que ele pede pelos canais externos (canais/externo.ts)
    canais: { ligar: (f) => { canais.externos.buscarMembros = f; }, membros: (ws, m) => canais.externos.membrosDoWorld(ws, m), saiu: (ws, acc) => canais.externos.membroSaiu(ws, acc), atualizar: (ws) => { void canais.externos.atualizarPapeis(ws); } },
    packages: { keys: officialKeys, preview: (ws, buf) => packages.preview(ws, buf), install: (ws, userId, buf) => packages.install(ws, userId, buf) },
    // relé de pontes (rc.51): o pedido que chegou pelo World roda na Ponte local, como se tivesse vindo pela porta dela
    ponte: {
      executar: async (p, base) => {
        const r = await ponteApp.inject({ method: p.metodo as 'GET', url: p.caminho, payload: p.corpo ? Buffer.from(p.corpo, 'base64') : undefined,
          headers: { ...p.cabecalhos, host: `127.0.0.1:${cfg.pontePort}`, 'x-ergon-via': 'rele', 'x-ergon-base': base } });
        const cab: Record<string, string> = {};
        for (const [k, v] of Object.entries(r.headers)) if (typeof v === 'string') cab[k] = v;
        return { status: r.statusCode, cabecalhos: cab, corpo: r.rawPayload.toString('base64') };
      },
    },
    ergonAi: {
      modelos: (ws) => aiOf(ws).modelosErgonAi(),
      ehPadrao: (ws) => aiOf(ws).ergonAiEhPadrao(),
      migrar: async (ws) => {
        const agentes = migrarAgentesErgonAi(db, ws);
        if (agentes) bus.publish(ws, 'agents.changed', {}); // o perfil de cada agente no motor segue o modelo novo
        const ativos = db.all<{ id: string }>("SELECT id FROM agents WHERE workspace_id = ? AND status = 'active'", ws).map((a) => perfis.perfilPronto(ws, a.id)?.nome ?? null).filter((x): x is string => !!x);
        const r = await aiOf(ws).migrarErgonAi([null, ...new Set(ativos)]);
        if (r.padrao || r.tarefas) bus.publish(ws, 'ai.changed', {});
        return { ...r, agentes };
      },
    } });

  // Frontend compilado --------------------------------------------------------------------------------------
  if (cfg.webDir && fs.existsSync(path.join(cfg.webDir, 'index.html'))) {
    await app.register(fastifyStatic, {
      root: cfg.webDir, prefix: '/', index: ['index.html'], cacheControl: true, maxAge: '1h',
      // index.html nunca fica em cache: após atualizar a imagem, o navegador precisa dos nomes novos dos pacotes
      // (os antigos deixam de existir). Pacotes em /assets/ têm hash no nome e podem ficar em cache longo.
      setHeaders: (res, filePath) => {
        if (path.basename(filePath) === 'index.html') res.header('Cache-Control', 'no-cache');
        else if (filePath.includes(`${path.sep}assets${path.sep}`)) res.header('Cache-Control', 'public, max-age=31536000, immutable');
      },
    });
    app.setNotFoundHandler((req, reply) => {
      // arquivo da interface que não existe (aba de uma versão anterior) é 404 de verdade, não a página inicial
      if (req.method === 'GET' && !req.url.startsWith('/api/') && !req.url.startsWith('/internal/') && !req.url.startsWith('/assets/')) {
        return reply.header('Cache-Control', 'no-cache').sendFile('index.html');
      }
      return reply.status(404).send({ error: 'not_found', message: 'rota não encontrada' });
    });
  }

  return { app, ponte: { pontes, app: ponteApp, webhooks: webhooksDaPonte, corpos }, salas, compartilhar, navegador, computador, executor, cartoes, aprovacoes, appsProprios, rotinasMotor, comandos, reviews, teamwork, operations, results, routines, trainings, ai, integrations, conexoes, espelhoEscrita, perfis, whatsapp, initiative, bus, db, vault, hermesVault, motors, teamsApp, canais, startBackground, stopBackground };
}

