import { readFileSync } from 'node:fs';
import path from 'node:path';
import { KDF_STRONG, KDF_TEST, type KdfParams } from './security/crypto.ts';
import { DEFAULT_TEAMS_RELAY_URL } from './world/config.ts';

/** App público do Ergon no Microsoft Entra (todas as contas; docs/MICROSOFT.md). */
export const ERGON_MS_APP = 'a5c42f25-1caa-45db-9220-79708764914e';
/**
 * App público do Ergon no Google Cloud (cliente "App para computador"; docs/GOOGLE.md). O Google trata o segredo de app
 * instalado como não confidencial, mas a proteção de push do GitHub o barra no repositório: ele entra na imagem pela
 * esteira de lançamento (segredo de build "google_app" → /app/google-app.secret). Sem o arquivo (build local), o Google
 * fica sem app até a pessoa pôr o próprio cliente no ergon.env.
 */
export const ERGON_GOOGLE_APP = '304894299343-mo6gc70hoodtkvk7bqsj63n0nl9i2okt.apps.googleusercontent.com';

export type ExecutorMode = 'simulated' | 'hermes';
/**
 * Distribuição declarada (Community por padrão). O cliente do Ergon World (server/src/world) carrega em qualquer uma e
 * só liga com o endereço do World. Não confundir com `mode` (local/cloud), que trata do antigo motor hospedado.
 */
export type Distribution = 'proprietary' | 'community';

export interface Config {
  /** local (um computador, dados cifrados com a senha) ou cloud (serviço hospedado; 2º fator obrigatório) */
  mode: 'local' | 'cloud';
  /** Community (padrão) ou proprietary; ver Distribution */
  distribution: Distribution;
  /** loja: pasta dos pacotes oficiais embutidos, índice público dos modelos da comunidade e o fetch (testes) */
  catalogDir?: string;
  communityCatalogUrl?: string;
  catalogFetch?: typeof fetch;
  /** blocos visuais: a busca da prévia de link nos testes (resolver próprio, servidor local aceito) */
  visuaisBusca?: import('./services/visuais/rede.ts').OpcoesBusca;
  /** endereço pelo qual as pessoas abrem o Ergon (passkeys exigem nome, não IP; padrão http://localhost:<porta>) */
  publicUrl: string;
  /** custo do Argon2id (senhas e frase); testes usam o perfil leve */
  kdf: KdfParams;
  /** receptor do cofre do motor de IA (gocryptfs no contêiner dele) */
  hermesVaultUrl: string | null;
  /** manifesto da versão publicada (aviso de atualização); vazio = não consulta */
  updateUrl: string | null;
  /** receptor de "Relatar um problema"; sem o campo, ERGON_RELATOS_URL (services/relatos.ts). Testes: o receptor falso */
  relatosUrl?: string | null;
  relatosTimeoutMs?: number;
  host: string;
  /** rc.51 (simbiose): a Ponte, na porta própria (padrão 8788), no mesmo endereço da interface; ERGON_PONTE_HOSTS acrescenta nomes (túnel) */
  pontePort: number;
  ponteHost: string;
  ponteHosts: string[];
  /** quanto a ponte espera a resposta do agente (falar com esperar, MCP, OpenAI): ERGON_PONTE_ESPERA_S, padrão 90 */
  ponteEsperaMs: number;
  port: number;
  dataDir: string;
  dbPath: string;
  filesDir: string;
  backupsDir: string;
  webDir: string | null;
  allowedOrigins: string[];
  cookieSecure: boolean;
  setupToken: string | null;
  executor: ExecutorMode;
  hermesUrl: string;
  hermesApiKey: string | null;
  /** ponte de controle do plugin do Ergon no contêiner do motor (contas, modelo padrão, skills) */
  hermesControlUrl: string | null;
  /** gerente de motores (um motor de IA por pessoa); vazio = um motor só para todos */
  motorManagerUrl: string | null;
  /** motor de uma pessoa sem uso por este tempo desliga sozinho (volta quando ela precisar) */
  motorIdleMinutes: number;
  /**
   * Renovação do motor (versão nova): depois de recriado, o cofre, a saúde e as capacidades têm este tempo para
   * responder; passou disso, o gerente volta o motor para a versão anterior (o motor de antes, com o mesmo cofre).
   */
  motorRenewMinutes: number;
  /**
   * Prazo da equipe sem responder: os pedidos que esperam a equipe da pessoa (com erro, ligando, ou numa renovação que
   * não termina) deixam de esperar depois deste tempo seguido sem ela, e a tela oferece "Tentar de novo". A renovação
   * que espera o trabalho em andamento terminar tem o mesmo limite: passou dele, fica para a próxima abertura do Ergon.
   */
  motorWaitMinutes: number;
  /** login com a conta (SSO parametrizado, sso.ts). Microsoft: app público no Entra (PKCE, sem segredo). */
  msClientId: string | null;
  /** Google: app público do Ergon embutido na imagem, ou cliente próprio no ergon.env (PKCE + segredo) */
  googleClientId: string | null;
  googleClientSecret: string | null;
  /** app do Google em modo de teste (o normal numa instalação própria): a autorização vale 7 dias */
  googleTesting: boolean;
  /**
   * rc.48: Zoho (CRM, Books, Mail). O app "Server-based" do Ergon no console da Zoho (api-console.zoho.com), com o Multi-DC
   * ligado: um client id para todos os data centers; o segredo é um só ou, se o console der um por data center, um por DC
   * (ERGON_ZOHO_CLIENT_SECRET_IN, _EU, _AU...). Sem client id, o botão "Entrar com Zoho" diz o que falta.
   */
  zohoClientId?: string | null;
  zohoClientSecret?: string | null;
  /** segredo por data center ('in', 'eu', 'com.au'...), quando o console da Zoho deu um diferente para ele */
  zohoSecretsPorDc?: Record<string, string>;
  /** onde o login começa ('com' padrão: o accounts.zoho.com leva cada conta ao data center dela) */
  zohoDcInicial?: string;
  /** endereço base de volta do login (padrão http://localhost:<porta>), se o Ergon for aberto por outro endereço */
  oauthRedirectBase: string | null;
  bridgeToken: string | null;
  /** ajudante do computador (fora dos contêineres): guarda a chave do destrancar sozinho no cofre do sistema */
  agentToken: string | null;
  /** teto de processos ao mesmo tempo por workspace (na nuvem, o do plano); 0 = sem teto: vale a escolha do usuário */
  maxConcurrentRuns: number;
  runTimeoutSeconds: number;
  /** quem pesquisa na web ou executa código: ler várias páginas leva mais que uma resposta */
  longRunTimeoutSeconds: number;
  maxRunAttempts: number;
  dailyRunLimit: number;
  maxInputChars: number;
  /** contexto que o próprio Ergon monta para uma execução (fatos de rotina, card da equipe); o texto digitado usa maxInputChars */
  maxContextChars: number;
  /** contexto das rotinas que leem documentos (revisor, secretário, comparador…): o texto dos arquivos precisa caber */
  maxDocumentChars: number;
  maxConversationMessages: number;
  slotsPerFloor: number;
  /** rodadas máximas da revisão socrática (perguntas → respostas) */
  reviewMaxRounds: number;
  maxFloors: number;
  /**
   * agentes ativos por workspace: só na nuvem, conforme o plano (0 = sem limite). No local não há limite — a
   * cidade cresce sozinha quando falta vaga.
   */
  maxAgents: number;
  /** sem vaga para um agente novo, a cidade cresce sozinha (padrão no local; desligue para controlar a capacidade à mão) */
  autoGrow: boolean;
  /** por arquivo enviado (padrão 50 MB). No local o total não tem limite: usa o disco do usuário */
  maxUploadBytes: number;
  /** total de arquivos por workspace: só na nuvem, conforme o plano (0 = sem limite) */
  maxStorageBytes: number;
  /**
   * Conversar com a equipe pelo Teams e pelos bots do Ergon no Discord e no Telegram: endereço https do serviço
   * (ERGON_TEAMS_RELAY_URL). Tem prioridade sobre o ajuste da instalação; sem nenhum dos dois, vale o serviço oficial
   * (teamsRelayOficial, api.ergonworld.com/canais). Vazia ou "off" desliga o recurso.
   */
  teamsRelayUrl: string | null;
  /** o serviço oficial do Teams (DEFAULT_TEAMS_RELAY_URL) quando ERGON_TEAMS_RELAY_URL não existe; vazia = nenhum */
  teamsRelayOficial: string | null;
  simulatedDelayMs: number;
  workerTickMs: number;
  leaseSeconds: number;
}

function list(v: string | undefined): string[] {
  return (v ?? '').split(',').map((s) => s.trim()).filter(Boolean);
}

function int(v: string | undefined, def: number, min: number, max: number): number {
  const n = v === undefined || v === '' ? def : Number.parseInt(v, 10);
  if (!Number.isFinite(n) || n < min || n > max) throw new Error(`valor inválido: ${v} (esperado ${min}..${max})`);
  return n;
}

function bool(v: string | undefined, def: boolean): boolean {
  if (v === undefined || v === '') return def;
  return ['1', 'true', 'yes', 'sim'].includes(v.toLowerCase());
}

function secret(v: string | undefined, minLen: number, name: string): string | null {
  if (!v) return null;
  if (v.length < minLen) throw new Error(`${name} precisa ter ao menos ${minLen} caracteres`);
  return v;
}

/** Zoho: ERGON_ZOHO_CLIENT_ID, ERGON_ZOHO_CLIENT_SECRET e, por data center, ERGON_ZOHO_CLIENT_SECRET_<DC> (IN, EU, AU, JP, CA, SA, UK, CN). */
const ZOHO_ENV_DC: Record<string, string> = { COM: 'com', US: 'com', IN: 'in', EU: 'eu', AU: 'com.au', JP: 'jp', CA: 'ca', SA: 'sa', UK: 'uk', CN: 'com.cn' };
function zoho(env: NodeJS.ProcessEnv): Pick<Config, 'zohoClientId' | 'zohoClientSecret' | 'zohoSecretsPorDc' | 'zohoDcInicial'> {
  const id = env.ERGON_ZOHO_CLIENT_ID?.trim();
  if (!id || id === 'off') return { zohoClientId: null, zohoClientSecret: null, zohoSecretsPorDc: {}, zohoDcInicial: 'com' };
  if (!/^1000\.[A-Z0-9]{10,64}$/i.test(id)) throw new Error('ERGON_ZOHO_CLIENT_ID inválido (o client id da Zoho começa com 1000.)');
  const porDc: Record<string, string> = {};
  for (const [sufixo, dc] of Object.entries(ZOHO_ENV_DC)) {
    const v = secret(env[`ERGON_ZOHO_CLIENT_SECRET_${sufixo}`], 16, `ERGON_ZOHO_CLIENT_SECRET_${sufixo}`);
    if (v) porDc[dc] = v;
  }
  const inicial = ZOHO_ENV_DC[(env.ERGON_ZOHO_DC ?? 'COM').toUpperCase()] ?? 'com';
  return { zohoClientId: id, zohoClientSecret: secret(env.ERGON_ZOHO_CLIENT_SECRET, 16, 'ERGON_ZOHO_CLIENT_SECRET'), zohoSecretsPorDc: porDc, zohoDcInicial: inicial };
}

function segredoEmbutido(arquivo: string): string | null {
  try { const v = readFileSync(arquivo, 'utf8').trim(); return v.length >= 16 ? v : null; } catch { return null; }
}

/**
 * Google: cliente próprio (ERGON_GOOGLE_CLIENT_ID + ERGON_GOOGLE_CLIENT_SECRET; em teste a autorização vale 7 dias) ou o
 * app público do Ergon embutido na imagem (publicado: sem prazo; ERGON_GOOGLE_TESTING=1 volta ao aviso dos 7 dias).
 * Desligar: ERGON_GOOGLE_CLIENT_ID=off.
 */
function google(env: NodeJS.ProcessEnv): Pick<Config, 'googleClientId' | 'googleClientSecret' | 'googleTesting'> {
  const id = env.ERGON_GOOGLE_CLIENT_ID;
  if (id === 'off') return { googleClientId: null, googleClientSecret: null, googleTesting: false };
  if (id && /^[\w-]+\.apps\.googleusercontent\.com$/.test(id)) {
    return { googleClientId: id, googleClientSecret: secret(env.ERGON_GOOGLE_CLIENT_SECRET, 16, 'ERGON_GOOGLE_CLIENT_SECRET'), googleTesting: env.ERGON_GOOGLE_TESTING !== '0' };
  }
  const embutido = segredoEmbutido(env.ERGON_GOOGLE_APP_SECRET_FILE ?? '/app/google-app.secret');
  if (embutido) return { googleClientId: ERGON_GOOGLE_APP, googleClientSecret: embutido, googleTesting: env.ERGON_GOOGLE_TESTING === '1' };
  return { googleClientId: null, googleClientSecret: null, googleTesting: env.ERGON_GOOGLE_TESTING !== '0' };
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env, overrides: Partial<Config> = {}): Config {
  const dataDir = path.resolve(env.ERGON_DATA_DIR ?? './.data');
  const port = int(env.ERGON_PORT, 8787, 1, 65535);
  const executor = (env.ERGON_EXECUTOR ?? 'simulated') as ExecutorMode;
  if (executor !== 'simulated' && executor !== 'hermes') throw new Error('ERGON_EXECUTOR deve ser simulated ou hermes');
  const mode = (env.ERGON_MODE ?? 'local') as Config['mode'];
  const distribution = (env.ERGON_DISTRIBUTION || 'community') as Distribution;
  if (distribution !== 'proprietary' && distribution !== 'community') throw new Error('ERGON_DISTRIBUTION deve ser proprietary ou community');
  if (mode !== 'local' && mode !== 'cloud') throw new Error('ERGON_MODE deve ser local ou cloud');
  const publicUrl = (env.ERGON_PUBLIC_URL || `http://localhost:${port}`).replace(/\/+$/, '');
  if (!/^https?:\/\/[\w.-]+(:\d+)?$/.test(publicUrl)) throw new Error('ERGON_PUBLIC_URL inválida (ex.: http://localhost:8787)');
  const cfg: Config = {
    mode, distribution, publicUrl,
    communityCatalogUrl: env.ERGON_COMMUNITY_CATALOG_URL?.startsWith('https://') ? env.ERGON_COMMUNITY_CATALOG_URL : undefined,
    kdf: env.ERGON_KDF === 'test' ? KDF_TEST : KDF_STRONG,
    hermesVaultUrl: env.ERGON_HERMES_VAULT_URL || null,
    updateUrl: env.ERGON_UPDATE_URL?.startsWith('https://') ? env.ERGON_UPDATE_URL : null,
    host: env.ERGON_HOST ?? '127.0.0.1',
    port,
    pontePort: int(env.ERGON_PONTE_PORT, 8788, 1, 65535),
    ponteHost: env.ERGON_PONTE_HOST ?? env.ERGON_HOST ?? '127.0.0.1',
    ponteEsperaMs: int(env.ERGON_PONTE_ESPERA_S, 90, 1, 600) * 1000,
    ponteHosts: (env.ERGON_PONTE_HOSTS ?? '').split(',').map((x) => x.trim().toLowerCase()).filter((x) => /^[a-z0-9.-]+(:\d+)?$/.test(x)),
    dataDir,
    dbPath: path.join(dataDir, 'db', 'ergon.sqlite'),
    filesDir: path.join(dataDir, 'files'),
    backupsDir: path.join(dataDir, 'backups'),
    webDir: env.ERGON_WEB_DIR ? path.resolve(env.ERGON_WEB_DIR) : null,
    allowedOrigins: list(env.ERGON_ALLOWED_ORIGINS).length
      ? list(env.ERGON_ALLOWED_ORIGINS)
      : [...new Set([publicUrl, `http://localhost:${port}`, `http://127.0.0.1:${port}`])],
    cookieSecure: bool(env.ERGON_COOKIE_SECURE, false),
    setupToken: env.ERGON_SETUP_TOKEN || null,
    executor,
    hermesUrl: env.ERGON_HERMES_URL ?? 'http://hermes:8642',
    hermesApiKey: secret(env.ERGON_HERMES_API_KEY, 8, 'ERGON_HERMES_API_KEY'),
    hermesControlUrl: env.ERGON_HERMES_CONTROL_URL || null,
    motorManagerUrl: env.ERGON_MOTOR_MANAGER_URL && /^https?:\/\/[\w.-]+(:\d+)?$/.test(env.ERGON_MOTOR_MANAGER_URL) ? env.ERGON_MOTOR_MANAGER_URL : null,
    motorIdleMinutes: int(env.ERGON_MOTOR_IDLE_MINUTES, 120, 10, 7 * 24 * 60),
    motorRenewMinutes: int(env.ERGON_MOTOR_RENEW_MINUTES, 10, 2, 60),
    motorWaitMinutes: int(env.ERGON_MOTOR_WAIT_MINUTES, 30, 1, 24 * 60),
    // o app público do Ergon no Entra (qualquer conta Microsoft, pessoal ou de empresa) já vem embutido: identificador
    // de app público não é segredo (PKCE, sem senha). Outro app: ERGON_MS_CLIENT_ID=<id>; desligar: ERGON_MS_CLIENT_ID=off
    msClientId: env.ERGON_MS_CLIENT_ID === 'off' ? null : env.ERGON_MS_CLIENT_ID && /^[0-9a-f-]{36}$/i.test(env.ERGON_MS_CLIENT_ID) ? env.ERGON_MS_CLIENT_ID : ERGON_MS_APP,
    ...google(env),
    ...zoho(env),
    oauthRedirectBase: env.ERGON_OAUTH_REDIRECT_BASE && /^https?:\/\/[\w.:-]+$/.test(env.ERGON_OAUTH_REDIRECT_BASE) ? env.ERGON_OAUTH_REDIRECT_BASE : null,
    bridgeToken: secret(env.ERGON_BRIDGE_TOKEN, 24, 'ERGON_BRIDGE_TOKEN'),
    agentToken: secret(env.ERGON_AGENT_TOKEN, 24, 'ERGON_AGENT_TOKEN'),
    // conversas não entram no limite; processos seguem a escolha do usuário (padrão: pela memória da máquina)
    maxConcurrentRuns: int(env.ERGON_MAX_CONCURRENT_RUNS, 0, 0, 64),
    runTimeoutSeconds: int(env.ERGON_RUN_TIMEOUT_SECONDS, 180, 5, 3600),
    longRunTimeoutSeconds: int(env.ERGON_LONG_RUN_TIMEOUT_SECONDS, 600, 5, 3600),
    maxRunAttempts: int(env.ERGON_MAX_RUN_ATTEMPTS, 2, 1, 5),
    // 0 = sem limite (padrão: roda na máquina da pessoa; ela limita em Configurações se quiser)
    dailyRunLimit: int(env.ERGON_DAILY_RUN_LIMIT, 0, 0, 100000),
    maxInputChars: int(env.ERGON_MAX_INPUT_CHARS, 200_000, 100, 4_000_000),
    maxContextChars: int(env.ERGON_MAX_CONTEXT_CHARS, 200_000, 1000, 4_000_000),
    maxDocumentChars: int(env.ERGON_MAX_DOCUMENT_CHARS, 400_000, 4000, 8_000_000),
    maxConversationMessages: int(env.ERGON_MAX_CONVERSATION_MESSAGES, 400, 10, 100000),
    slotsPerFloor: int(env.ERGON_SLOTS_PER_FLOOR, 6, 1, 50), // 6 = as mesas de cada planta da Stoa
    reviewMaxRounds: int(env.ERGON_REVIEW_MAX_ROUNDS, 2, 1, 5),
    maxFloors: int(env.ERGON_MAX_FLOORS, 12, 1, 40), // teto técnico por prédio; cada tipo tem o seu máximo (shared/city.ts)
    maxAgents: int(env.ERGON_MAX_AGENTS, 0, 0, 10000),
    autoGrow: bool(env.ERGON_AUTOGROW, mode === 'local'),
    maxUploadBytes: int(env.ERGON_MAX_UPLOAD_BYTES, 50 * 1024 * 1024, 1024, 500 * 1024 * 1024),
    maxStorageBytes: int(env.ERGON_MAX_STORAGE_MB, 0, 0, 10_000_000) * 1024 * 1024,
    teamsRelayUrl: env.ERGON_TEAMS_RELAY_URL?.trim() || null,
    teamsRelayOficial: env.ERGON_TEAMS_RELAY_URL === undefined ? DEFAULT_TEAMS_RELAY_URL : null,
    simulatedDelayMs: int(env.ERGON_SIMULATED_DELAY_MS, 1200, 0, 60000),
    workerTickMs: int(env.ERGON_WORKER_TICK_MS, 500, 20, 60000),
    leaseSeconds: int(env.ERGON_LEASE_SECONDS, 30, 2, 600),
  };
  // nuvem: nada de recurso só-local nem de padrão inseguro — falha ao subir, dizendo o que ajustar
  if (mode === 'cloud') {
    const fix: string[] = [];
    if (!publicUrl.startsWith('https://')) fix.push('ERGON_PUBLIC_URL com https://');
    if (!cfg.cookieSecure) fix.push('ERGON_COOKIE_SECURE=true');
    if (!cfg.setupToken || cfg.setupToken.length < 24) fix.push('ERGON_SETUP_TOKEN com 24+ caracteres (ninguém de fora cria o proprietário)');
    if (fix.length) throw new Error(`modo nuvem: ajuste ${fix.join('; ')}`);
  }
  return { ...cfg, ...overrides };
}
