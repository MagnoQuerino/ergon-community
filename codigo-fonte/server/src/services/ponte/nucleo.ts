/**
 * A Ponte (rc.51, simbiose, frente A): o núcleo. Pareamento por código mostrado no app, tokens `ergp_…` (só o hash),
 * escopos com o teto da ponte, ritmo por token, o registro de atividade completo e os eventos com cursor.
 *
 * Princípio (decisões do fundador de 30/11 e 02/12): usar o Ergon pela ponte é usar o Ergon. A ponte age como a pessoa
 * que a pareou, com as permissões dela; a gestão da segurança nunca passa por aqui. A liberdade é o padrão: ponte nova
 * nasce com liberdade total e o grau máximo (pagamento, senha, apagar de vez) pede o PIN digitado, ou nada, se a
 * plataforma não tem teclado e a pessoa confirmar no app ("Sem PIN", frente C).
 */
import crypto from 'node:crypto';
import type { Db } from '../../db/db.ts';
import { HttpError, id, now } from '../../lib/util.ts';
import { audit, type Bus, type BusEvent } from '../bus.ts';
import { estaBloqueado } from '../freio.ts';
import { abrir, chaveCombinada, chaveDoCodigo } from './selado.ts';
import { readLang } from '../prefs.ts';
import { trechoParaFalar } from '../../../../shared/voz-curta.ts';

export const TIPOS_DE_PONTE = ['jogo', 'robo', 'veiculo', 'assistente', 'outro'] as const;
export type TipoPonte = (typeof TIPOS_DE_PONTE)[number];
export const ESCOPOS = ['estado:ler', 'eventos:ler', 'conversa', 'quadro', 'aprovar', 'rotinas', 'desfazer', 'corpo'] as const;
export type EscopoPonte = (typeof ESCOPOS)[number];

export interface PonteRow {
  id: string; workspace_id: string; user_id: string; nome: string; tipo: TipoPonte; teclado: number;
  nivel: 'restrito' | 'livre' | 'total'; grau_maximo: 'pin' | 'sem_pin'; escopos: string; created_at: string;
  revogada_em: string | null; ultimo_uso: string | null; ultimo_de: string | null;
  pin_erros: number; grau_trancado_em: string | null; sem_pin_confirmado_em: string | null; faces: string;
  corpo_agente: string | null; orcamento_hora: number; orcamento_dia: number; e2e_chave: string | null;
}
/** As faces de uma ponte (rest e eventos vêm ligadas; as outras ligam no app). */
export const FACES = ['rest', 'eventos', 'websocket', 'mcp', 'openai', 'webhooks'] as const;
export type Face = (typeof FACES)[number];
export interface PontePublica {
  id: string; nome: string; tipo: TipoPonte; nivel: PonteRow['nivel']; grau_maximo: PonteRow['grau_maximo']; escopos: EscopoPonte[]; teclado: boolean;
  /** "Sem PIN" só vale depois de confirmado no app com a senha e a frase; antes disso, o grau máximo espera */
  sem_pin_confirmado: boolean; grau_trancado: boolean; faces: Face[];
}

/** Para ouvir: sem a marcação de texto (negrito, títulos, listas, código, links viram só o texto). */
export const semMarcacao = (t: string) => t.replace(/```[\s\S]*?```/g, ' ').replace(/`([^`]*)`/g, '$1').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
  .replace(/^\s{0,3}(#{1,6}|[-*+]|\d+[.)])\s+/gm, '').replace(/(\*\*|__|\*|_|~~)(\S[^*_~]*?\S|\S)\1/g, '$2').replace(/\|/g, ' ');
const CODIGO_MS = 5 * 60_000;
const EVENTOS_MS = 24 * 3600_000;
const EVENTOS_MAX = 20_000;
/** letras e números sem os que se confundem (0/O, 1/I/L) */
const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const sha = (s: string) => crypto.createHash('sha256').update(s).digest('hex');
const normalizarCodigo = (c: string) => String(c ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

export const publica = (p: PonteRow): PontePublica => ({
  id: p.id, nome: p.nome, tipo: p.tipo, nivel: p.nivel, grau_maximo: p.grau_maximo, teclado: !!p.teclado,
  escopos: (JSON.parse(p.escopos) as string[]).filter((e): e is EscopoPonte => (ESCOPOS as readonly string[]).includes(e)),
  sem_pin_confirmado: !!p.sem_pin_confirmado_em, grau_trancado: !!p.grau_trancado_em,
  faces: (() => { try { return (JSON.parse(p.faces) as string[]).filter((f): f is Face => (FACES as readonly string[]).includes(f)); } catch { return ['rest', 'eventos'] as Face[]; } })(),
});
/** O grau máximo desta ponte sai só com o pedido? ("Sem PIN" confirmado no app) */
export const semPinValendo = (p: PonteRow) => p.grau_maximo === 'sem_pin' && !!p.sem_pin_confirmado_em;

/** Ritmo por token: protege o Ergon de um mod com defeito em laço (não é limite de uso: um jogo manda bastante). */
class Ritmo {
  private janelas = new Map<string, number[]>();
  private readonly max: number; private readonly janelaMs: number;
  constructor(max = 120, janelaMs = 10_000) { this.max = max; this.janelaMs = janelaMs; }
  passa(chave: string, agora = Date.now()): boolean {
    const l = (this.janelas.get(chave) ?? []).filter((t) => agora - t < this.janelaMs);
    if (l.length >= this.max) { this.janelas.set(chave, l); return false; }
    l.push(agora); this.janelas.set(chave, l);
    return true;
  }
}

export interface DepsPontes {
  db: Db; bus: Bus;
  /** os cartões que esperam a pessoa agora, com o modelo (para os eventos aprovacao.*) */
  pendentes: (ws: string) => Array<{ id: string; tipo: string; titulo: string; grau: string | null }>;
}

export class Pontes {
  private readonly d: DepsPontes;
  private readonly ritmo = new Ritmo();
  private readonly ouvindo = new Map<string, () => void>();
  private readonly pendentesVistos = new Map<string, Set<string>>();
  private readonly ditas = new Map<string, Set<string>>();
  /** as conversas em que a pessoa falou por voz pela ponte (a resposta leva o trecho para falar) */
  private readonly porVoz = new Set<string>();
  /** os códigos vivos (5 min) com a chave derivada: o pareamento selado pelo relé acha o que abre o envelope */
  private readonly codigosVivos = new Map<string, { chave: Buffer; expira: number }>();
  marcarVoz(conversa: string, voz: boolean): void { if (voz) this.porVoz.add(conversa); else this.porVoz.delete(conversa); if (this.porVoz.size > 2000) this.porVoz.clear(); }
  constructor(d: DepsPontes) { this.d = d; }
  get db(): Db { return this.d.db; }
  /** Os agentes ativos (as faces OpenAI e MCP escolhem por id ou nome). */
  agentes(ws: string): Array<{ id: string; name: string; coordinator: number }> {
    return this.d.db.all<{ id: string; name: string; coordinator: number }>("SELECT id, name, coordinator FROM agents WHERE workspace_id = ? AND status = 'active' ORDER BY coordinator DESC, created_at", ws);
  }

  // ---------- pareamento (o código nasce no app; a ponte troca pelo token)
  gerarCodigo(ws: string, userId: string): { codigo: string; expira_em: string } {
    const bytes = crypto.randomBytes(8);
    const c = [...bytes].map((b) => ALFABETO[b % ALFABETO.length]).join('');
    const expira = new Date(Date.now() + CODIGO_MS).toISOString();
    this.d.db.run('DELETE FROM ponte_pareamentos WHERE expira_em < ?', now());
    this.d.db.run('INSERT INTO ponte_pareamentos (codigo_hash, workspace_id, user_id, expira_em) VALUES (?, ?, ?, ?)', sha(c), ws, userId, expira);
    const agora = Date.now();
    for (const [k, v] of this.codigosVivos) if (v.expira < agora) this.codigosVivos.delete(k);
    this.codigosVivos.set(c, { chave: chaveDoCodigo(c), expira: agora + CODIGO_MS });
    return { codigo: `${c.slice(0, 4)}-${c.slice(4)}`, expira_em: expira };
  }

  parear(x: { codigo: string; nome: string; tipo: TipoPonte; teclado?: boolean }, de: string): { token: string; ponte: PontePublica } {
    const c = normalizarCodigo(x.codigo);
    const p = this.d.db.get<{ workspace_id: string; user_id: string; expira_em: string; usado_em: string | null }>('SELECT * FROM ponte_pareamentos WHERE codigo_hash = ?', sha(c));
    if (!p || p.usado_em || p.expira_em < now()) throw new HttpError(400, 'codigo', 'Código inválido ou vencido: gere outro no Ergon (Conexões › Pontes).');
    return this.d.db.tx(() => {
      this.d.db.run('UPDATE ponte_pareamentos SET usado_em = ? WHERE codigo_hash = ?', now(), sha(c));
      return this.criar(p.workspace_id, p.user_id, x, de);
    });
  }

  /**
   * Uma ponte nova da pessoa (pelo código do app ou autorizada por OAuth): liberdade total; o grau máximo pede o PIN
   * digitado; sem teclado (Alexa, carro), nasce "Sem PIN" — que só vale depois que a pessoa confirmar no app, com a
   * senha e a frase (até lá, o grau máximo espera).
   */
  criar(ws: string, userId: string, x: { nome: string; tipo: TipoPonte; teclado?: boolean; faces?: Face[] }, de: string): { token: string; ponte: PontePublica } {
    const pid = id('pnt');
    const token = `ergp_${crypto.randomBytes(32).toString('base64url')}`;
    const teclado = x.teclado !== false;
    this.d.db.tx(() => {
      this.d.db.run(`INSERT INTO pontes (id, workspace_id, user_id, nome, tipo, teclado, nivel, grau_maximo, escopos, created_at, ultimo_uso, ultimo_de, faces)
        VALUES (?, ?, ?, ?, ?, ?, 'total', ?, ?, ?, ?, ?, ?)`, pid, ws, userId, x.nome.trim().slice(0, 60) || 'Ponte', x.tipo, teclado ? 1 : 0,
      teclado ? 'pin' : 'sem_pin', JSON.stringify(ESCOPOS), now(), now(), de, JSON.stringify(x.faces ?? ['rest', 'eventos']));
      this.d.db.run('INSERT INTO ponte_tokens (token_hash, ponte_id, created_at) VALUES (?, ?, ?)', sha(token), pid, now());
    });
    audit(this.d.db, this.d.bus, { workspaceId: ws, actorType: 'user', actorId: userId, action: 'ponte.pareada', targetType: 'ponte', targetId: pid,
      evidence: { tipo: x.tipo, teclado, de }, result: `ponte "${x.nome}" pareada` });
    this.registrar(ws, pid, userId, 'pareamento', { nome: x.nome, tipo: x.tipo, de }, 'ok');
    this.ligar(ws);
    this.d.bus.publish(ws, 'pontes.changed', {});
    return { token, ponte: publica(this.ponte(pid)!) };
  }
  /** Pareamento selado: o código vivo que abre o envelope (e o que veio dentro), ou null. */
  abrirPareamento<T>(env: { n?: string; c?: string }): { codigo: string; chave: Buffer; dado: T } | null {
    const agora = Date.now();
    for (const [codigo, v] of this.codigosVivos) {
      if (v.expira < agora) { this.codigosVivos.delete(codigo); continue; }
      const dado = abrir<T>(v.chave, 'parear', env);
      if (dado) return { codigo, chave: v.chave, dado };
    }
    return null;
  }
  /** Guarda a chave combinada da ponte (X25519 + HKDF) e devolve a pública do app para a ponte. */
  combinarChave(pid: string, publicaDaPonte: string): string {
    const { privateKey, publicKey } = crypto.generateKeyPairSync('x25519');
    const chave = chaveCombinada(privateKey, publicaDaPonte, pid);
    const p = this.ponte(pid)!;
    this.d.db.run('UPDATE pontes SET e2e_chave = ? WHERE id = ?', this.d.db.seal(p.workspace_id, chave.toString('base64')), pid);
    return publicKey.export({ format: 'der', type: 'spki' }).toString('base64');
  }
  chaveSelada(pid: string): Buffer | null {
    const p = this.ponte(pid);
    return p && !p.revogada_em && p.e2e_chave ? Buffer.from(p.e2e_chave, 'base64') : null;
  }
  /** Um token novo para a ponte, sem registro de troca (a renovação do OAuth); o anterior para na hora. */
  renovarToken(pid: string): string {
    const token = `ergp_${crypto.randomBytes(32).toString('base64url')}`;
    this.d.db.tx(() => {
      this.d.db.run('UPDATE ponte_tokens SET revogado_em = ? WHERE ponte_id = ? AND revogado_em IS NULL', now(), pid);
      this.d.db.run('INSERT INTO ponte_tokens (token_hash, ponte_id, created_at) VALUES (?, ?, ?)', sha(token), pid, now());
    });
    return token;
  }

  ponte(pid: string): PonteRow | undefined { return this.d.db.get<PonteRow>('SELECT * FROM pontes WHERE id = ?', pid); }

  /** O token do pedido: a ponte (viva) e o ritmo. `de`: local, túnel ou relé (o cartão da ponte mostra o último). */
  autenticar(header: string | undefined, de: string): PonteRow {
    const m = /^Bearer\s+(ergp_[A-Za-z0-9_-]{20,80})$/.exec(String(header ?? ''));
    if (!m) throw new HttpError(401, 'token', 'Mande o token da ponte: Authorization: Bearer ergp_…');
    const t = this.d.db.get<{ ponte_id: string; revogado_em: string | null }>('SELECT ponte_id, revogado_em FROM ponte_tokens WHERE token_hash = ?', sha(m[1]));
    const p = t && !t.revogado_em ? this.ponte(t.ponte_id) : undefined;
    if (!p || p.revogada_em) throw new HttpError(401, 'token', 'Token desconhecido ou revogado: pareie de novo pelo Ergon.');
    if (!this.d.db.get('SELECT 1 AS x FROM memberships WHERE workspace_id = ? AND user_id = ?', p.workspace_id, p.user_id)) throw new HttpError(401, 'token', 'Quem pareou esta ponte não está mais no workspace.');
    if (estaBloqueado(this.d.db, p.user_id)) throw new HttpError(423, 'bloqueado', 'O Ergon está bloqueado para esta pessoa (bloquear sistema). Ela desbloqueia entrando no app, com a senha.');
    if (!this.ritmo.passa(p.id)) throw new HttpError(429, 'ritmo', 'Muitos pedidos seguidos: espere alguns segundos.');
    this.d.db.run('UPDATE pontes SET ultimo_uso = ?, ultimo_de = ? WHERE id = ?', now(), de, p.id);
    return p;
  }
  /** Fluxo aberto (SSE, WebSocket): o token ainda vale? Sem ritmo e sem gravar uso; revogado, renovado, fora do
   * workspace ou bloqueado: não. */
  aindaVale(header: string | undefined): PonteRow | null {
    const m = /^Bearer\s+(ergp_[A-Za-z0-9_-]{20,80})$/.exec(String(header ?? ''));
    const t = m ? this.d.db.get<{ ponte_id: string; revogado_em: string | null }>('SELECT ponte_id, revogado_em FROM ponte_tokens WHERE token_hash = ?', sha(m[1]!)) : undefined;
    const p = t && !t.revogado_em ? this.ponte(t.ponte_id) : undefined;
    if (!p || p.revogada_em || estaBloqueado(this.d.db, p.user_id)) return null;
    return this.d.db.get('SELECT 1 AS x FROM memberships WHERE workspace_id = ? AND user_id = ?', p.workspace_id, p.user_id) ? p : null;
  }
  /** Fluxos abertos por ponte (revisão de segurança: um token não segura conexões sem fim). */
  private fluxos = new Map<string, number>();
  abrirFluxo(pid: string, max = 4): () => void {
    const n = this.fluxos.get(pid) ?? 0;
    if (n >= max) throw new HttpError(429, 'fluxos', 'Conexões abertas demais para esta ponte.');
    this.fluxos.set(pid, n + 1);
    let fechado = false;
    return () => { if (fechado) return; fechado = true; const k = (this.fluxos.get(pid) ?? 1) - 1; if (k > 0) this.fluxos.set(pid, k); else this.fluxos.delete(pid); };
  }
  exigir(p: PonteRow, escopo: EscopoPonte): void {
    if (!publica(p).escopos.includes(escopo)) throw new HttpError(403, 'escopo', `Esta ponte não tem o escopo "${escopo}". Quem pareou muda no Ergon (Conexões › Pontes).`);
  }

  // ---------- no app (só lá: é gestão da segurança)
  listar(ws: string, userId: string): Array<PontePublica & { created_at: string; ultimo_uso: string | null; ultimo_de: string | null }> {
    return this.d.db.all<PonteRow>('SELECT * FROM pontes WHERE workspace_id = ? AND user_id = ? AND revogada_em IS NULL ORDER BY created_at', ws, userId)
      .map((p) => ({ ...publica(p), created_at: p.created_at, ultimo_uso: p.ultimo_uso, ultimo_de: p.ultimo_de }));
  }
  revogar(ws: string, userId: string, pid: string): void {
    const p = this.ponte(pid);
    if (!p || p.workspace_id !== ws || p.user_id !== userId || p.revogada_em) throw new HttpError(404, 'not_found', 'ponte não encontrada');
    this.d.db.run('UPDATE pontes SET revogada_em = ? WHERE id = ?', now(), pid);
    this.d.db.run('UPDATE ponte_tokens SET revogado_em = ? WHERE ponte_id = ? AND revogado_em IS NULL', now(), pid);
    audit(this.d.db, this.d.bus, { workspaceId: ws, actorType: 'user', actorId: userId, action: 'ponte.revogada', targetType: 'ponte', targetId: pid, result: `ponte "${p.nome}" removida` });
    this.d.bus.publish(ws, 'pontes.changed', {});
  }
  /** Trocar o token num clique (o antigo para na hora). */
  trocarToken(ws: string, userId: string, pid: string): { token: string } {
    const p = this.ponte(pid);
    if (!p || p.workspace_id !== ws || p.user_id !== userId || p.revogada_em) throw new HttpError(404, 'not_found', 'ponte não encontrada');
    const token = `ergp_${crypto.randomBytes(32).toString('base64url')}`;
    this.d.db.tx(() => {
      this.d.db.run('UPDATE ponte_tokens SET revogado_em = ? WHERE ponte_id = ? AND revogado_em IS NULL', now(), pid);
      this.d.db.run('INSERT INTO ponte_tokens (token_hash, ponte_id, created_at) VALUES (?, ?, ?)', sha(token), pid, now());
    });
    audit(this.d.db, this.d.bus, { workspaceId: ws, actorType: 'user', actorId: userId, action: 'ponte.token', targetType: 'ponte', targetId: pid, result: `token da ponte "${p.nome}" trocado` });
    return { token };
  }
  /** A ponte desta pessoa, viva (no app). */
  dela(ws: string, userId: string, pid: string): PonteRow {
    const p = this.ponte(pid);
    if (!p || p.workspace_id !== ws || p.user_id !== userId || p.revogada_em) throw new HttpError(404, 'not_found', 'ponte não encontrada');
    return p;
  }
  mudar(ws: string, userId: string, pid: string, x: { nome?: string; escopos?: EscopoPonte[]; nivel?: PonteRow['nivel']; faces?: Face[] }): void {
    const p = this.dela(ws, userId, pid);
    const faces = x.faces ? [...new Set(x.faces)] : publica(p).faces;
    this.d.db.run('UPDATE pontes SET nome = ?, escopos = ?, nivel = ?, faces = ? WHERE id = ?', (x.nome ?? p.nome).trim().slice(0, 60), JSON.stringify(x.escopos ?? publica(p).escopos), x.nivel ?? p.nivel, JSON.stringify(faces), pid);
    audit(this.d.db, this.d.bus, { workspaceId: ws, actorType: 'user', actorId: userId, action: 'ponte.mudou', targetType: 'ponte', targetId: pid, evidence: { escopos: x.escopos ?? null, nivel: x.nivel ?? null, faces: x.faces ?? null }, result: `ponte "${x.nome ?? p.nome}" ajustada` });
    this.d.bus.publish(ws, 'pontes.changed', {});
  }
  /** PIN digitado ou "Sem PIN" (a rota confere a senha e a frase antes de ligar o "Sem PIN"). */
  mudarGrau(ws: string, userId: string, pid: string, grau: PonteRow['grau_maximo']): void {
    const p = this.dela(ws, userId, pid);
    this.d.db.run('UPDATE pontes SET grau_maximo = ?, sem_pin_confirmado_em = ? WHERE id = ?', grau, grau === 'sem_pin' ? now() : null, pid);
    audit(this.d.db, this.d.bus, { workspaceId: ws, actorType: 'user', actorId: userId, action: 'ponte.grau', targetType: 'ponte', targetId: pid, evidence: { grau },
      result: grau === 'sem_pin' ? `ponte "${p.nome}": pagar, usar senhas e apagar de vez saem só com o pedido (Sem PIN, confirmado com a senha)` : `ponte "${p.nome}": grau máximo com o PIN digitado` });
    this.d.bus.publish(ws, 'pontes.changed', {});
  }
  /** A ponte de uma conversa (o nível dela vale para as ações pedidas ali). */
  daConversa(conversationId: string | null): PonteRow | null {
    if (!conversationId) return null;
    return this.d.db.get<PonteRow>('SELECT p.* FROM ponte_conversas pc JOIN pontes p ON p.id = pc.ponte_id WHERE pc.conversation_id = ? AND p.revogada_em IS NULL', conversationId) ?? null;
  }
  temPontes(): boolean { return !!this.d.db.get('SELECT 1 AS x FROM pontes WHERE revogada_em IS NULL LIMIT 1'); }
  /** quantas pontes ativas (o cabeçalho Ergon-Client e o relato levam o número) */
  ativas(): number { return this.d.db.get<{ n: number }>('SELECT COUNT(*) AS n FROM pontes WHERE revogada_em IS NULL')?.n ?? 0; }

  // ---------- o registro de atividade completo (cifrado, só da pessoa)
  registrar(ws: string, pid: string, userId: string, tipo: string, conteudo: unknown, resultado: string): void {
    this.d.db.run('INSERT INTO ponte_registro (id, workspace_id, ponte_id, user_id, tipo, conteudo, resultado, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      id('prg'), ws, pid, userId, tipo, this.d.db.seal(ws, JSON.stringify(conteudo).slice(0, 20_000)), resultado.slice(0, 500), now());
  }
  registro(ws: string, userId: string, pid?: string): Array<{ id: string; ponte_id: string; tipo: string; conteudo: unknown; resultado: string; created_at: string }> {
    return this.d.db.all<{ id: string; ponte_id: string; tipo: string; conteudo: string; resultado: string; created_at: string }>(
      `SELECT id, ponte_id, tipo, conteudo, resultado, created_at FROM ponte_registro WHERE workspace_id = ? AND user_id = ? ${pid ? 'AND ponte_id = ?' : ''} ORDER BY created_at DESC LIMIT 500`,
      ...(pid ? [ws, userId, pid] : [ws, userId]))
      .map((r) => { let c: unknown = null; try { c = JSON.parse(r.conteudo); } catch { /* ilegível */ } return { ...r, conteudo: c }; });
  }

  // ---------- eventos (cursor crescente; 24 h)
  gravarEvento(ws: string, userId: string | null, tipo: string, dados: Record<string, unknown>): void {
    this.d.db.run('INSERT INTO ponte_eventos (workspace_id, user_id, tipo, dados, created_at) VALUES (?, ?, ?, ?, ?)', ws, userId, tipo, this.d.db.seal(ws, JSON.stringify(dados)), now());
  }
  eventos(ws: string, userId: string, desde: number | null, limite = 100): { eventos: Array<{ id: number; tipo: string; dados: unknown; em: string }>; proximo: number } {
    this.d.db.run('DELETE FROM ponte_eventos WHERE created_at < ?', new Date(Date.now() - EVENTOS_MS).toISOString());
    const ultimo = Number(this.d.db.get<{ m: number | null }>('SELECT MAX(id) AS m FROM ponte_eventos WHERE workspace_id = ?', ws)?.m ?? 0);
    // sem cursor: só o que vier daqui em diante
    if (desde === null) return { eventos: [], proximo: ultimo };
    const linhas = this.d.db.all<{ id: number; tipo: string; dados: string; created_at: string }>(
      'SELECT id, tipo, dados, created_at FROM ponte_eventos WHERE workspace_id = ? AND id > ? AND (user_id IS NULL OR user_id = ?) ORDER BY id LIMIT ?', ws, desde, userId, Math.min(200, Math.max(1, limite)));
    return {
      eventos: linhas.map((l) => { let dados: unknown = {}; try { dados = JSON.parse(l.dados); } catch { /* ilegível */ } return { id: Number(l.id), tipo: l.tipo, dados, em: l.created_at }; }),
      proximo: linhas.length ? Number(linhas.at(-1)!.id) : desde,
    };
  }
  private aparar(ws: string): void {
    const n = Number(this.d.db.get<{ n: number }>('SELECT COUNT(*) AS n FROM ponte_eventos WHERE workspace_id = ?', ws)?.n ?? 0);
    if (n > EVENTOS_MAX) this.d.db.run('DELETE FROM ponte_eventos WHERE workspace_id = ? AND id IN (SELECT id FROM ponte_eventos WHERE workspace_id = ? ORDER BY id LIMIT ?)', ws, ws, n - EVENTOS_MAX);
  }

  /** Começa a gravar os eventos do workspace (só quem tem ponte pareada). */
  ligar(ws: string): void {
    if (this.ouvindo.has(ws)) return;
    this.pendentesVistos.set(ws, new Set(this.d.pendentes(ws).map((p) => p.id)));
    this.ouvindo.set(ws, this.d.bus.subscribe(ws, (e) => { try { this.traduzir(ws, e); } catch { /* um evento estragado não para os outros */ } }));
  }
  ligarTodos(): void {
    for (const r of this.d.db.all<{ workspace_id: string }>('SELECT DISTINCT workspace_id FROM pontes WHERE revogada_em IS NULL')) this.ligar(r.workspace_id);
  }
  desligarTodos(): void { for (const f of this.ouvindo.values()) f(); this.ouvindo.clear(); }

  /** Do barramento interno para o vocabulário público (asyncapi.yaml). Só o que a pessoa da ponte pode ver. */
  private traduzir(ws: string, e: BusEvent): void {
    const d = e.data as Record<string, unknown>;
    if (e.type === 'messages.changed' && typeof d.conversationId === 'string') {
      const pc = this.d.db.get<{ ponte_id: string; user_id: string }>('SELECT pc.ponte_id, p.user_id FROM ponte_conversas pc JOIN pontes p ON p.id = pc.ponte_id WHERE pc.conversation_id = ?', d.conversationId);
      if (!pc) return;
      const vistas = this.ditas.get(d.conversationId) ?? new Set<string>();
      const novas = this.d.db.all<{ id: string; content: string; agent_id: string; name: string; comando: string | null }>(
        `SELECT m.id, m.content, c.agent_id, a.name, m.comando FROM messages m JOIN conversations c ON c.id = m.conversation_id JOIN agents a ON a.id = c.agent_id
          WHERE m.conversation_id = ? AND m.role = 'agent' ORDER BY m.created_at DESC, m.rowid DESC LIMIT 5`, d.conversationId).reverse();
      for (const m of novas) {
        if (vistas.has(m.id)) continue;
        vistas.add(m.id);
        const texto = String(m.content ?? '').replace(/\[\[[^\]]*\]\]/g, '').trim();
        if (!texto) continue;
        // pedido por voz (§9, ajuste 1): a resposta vem marcada e com o trecho curto para falar (o mesmo do modo voz do app)
        const voz = this.porVoz.has(d.conversationId) ? { voz: true, fala: trechoParaFalar(semMarcacao(texto), readLang(this.d.db, pc.user_id) ?? 'pt-BR').texto } : {};
        this.gravarEvento(ws, pc.user_id, 'agente.disse', { conversa: d.conversationId, mensagem: m.id, agente: { id: m.agent_id, nome: m.name }, texto, ...voz });
        this.registrar(ws, pc.ponte_id, pc.user_id, 'resposta', { conversa: d.conversationId, agente: m.name, texto: texto.slice(0, 4000) }, 'ok');
      }
      if (vistas.size > 200) this.ditas.set(d.conversationId, new Set([...vistas].slice(-100))); else this.ditas.set(d.conversationId, vistas);
    } else if (e.type === 'initiative.said' && typeof d.conversationId === 'string' && typeof d.messageId === 'string') {
      // o agente puxou conversa: a ponte da pessoa recebe e o corpo fala (só a dona da conversa)
      const m = this.d.db.get<{ content: string; owner_user_id: string; agent_id: string; name: string }>(
        `SELECT m.content, c.owner_user_id, c.agent_id, a.name FROM messages m JOIN conversations c ON c.id = m.conversation_id JOIN agents a ON a.id = c.agent_id WHERE m.id = ?`, d.messageId);
      if (!m) return;
      this.gravarEvento(ws, m.owner_user_id, 'agente.iniciativa', { conversa: d.conversationId, mensagem: d.messageId, agente: { id: m.agent_id, nome: m.name }, texto: String(m.content ?? '').replace(/\[\[[^\]]*\]\]/g, '').trim() });
    } else if (e.type === 'tasks.changed') {
      this.gravarEvento(ws, null, 'tarefa.mudou', { card: typeof d.id === 'string' ? d.id : null });
    } else if (e.type === 'decisions.changed' || e.type === 'proposals.changed') {
      const agora = this.d.pendentes(ws);
      const antes = this.pendentesVistos.get(ws) ?? new Set<string>();
      const ids = new Set(agora.map((p) => p.id));
      for (const p of agora) if (!antes.has(p.id)) this.gravarEvento(ws, null, 'aprovacao.pedida', { cartao: p.id, tipo: p.tipo, titulo: p.titulo, grau: p.grau });
      for (const pid of antes) {
        if (ids.has(pid)) continue;
        const st = this.d.db.get<{ status: string }>('SELECT status FROM agent_proposals WHERE id = ?', pid)?.status;
        this.gravarEvento(ws, null, 'aprovacao.decidida', { cartao: pid, resultado: st === 'applied' ? 'aplicado' : st === 'rejected' ? 'recusado' : 'falhou' });
      }
      if (agora.length !== antes.size || [...ids].some((x) => !antes.has(x))) this.gravarEvento(ws, null, 'aguardando.mudou', { total: agora.length });
      this.pendentesVistos.set(ws, ids);
    } else if (e.type === 'routines.changed') {
      this.gravarEvento(ws, null, 'rotina.mudou', { rotina: typeof d.id === 'string' ? d.id : null });
    } else return;
    this.aparar(ws);
  }
}
