/**
 * Compartilhar (rc.55, capilaridade): leva qualquer conteúdo do órgão — tarefa, rotina, execução, documento, entrega,
 * aprovação, decisão, mensagens, agente — para uma sala, um tópico (novo ou não), uma conversa particular ou a conversa
 * com um agente, como um cartão que quem recebe abre ali mesmo.
 *
 * - A tela manda o QUE (tipo + id) e PARA ONDE; o cartão é montado aqui (cartao-compartilhado.ts), do banco, com a regra
 *   de acesso de quem compartilha. Fora da lista de tipos, nada sai (conexões, credenciais, segurança, configurações).
 * - Antes de mandar, a tela mostra quem vai ver (destinos traz pessoas e agentes de cada lugar).
 * - O cartão fica vivo: este aparelho confere o original de tempos em tempos e, se mudou, grava a versão nova (a sala
 *   leva aos outros aparelhos). Retirado, ou sumido o original, para de conferir.
 * - Auditoria: cada compartilhamento e cada retirada.
 */
import crypto from 'node:crypto';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { Db } from '../../db/db.ts';
import { S, idParams } from '../../lib/schemas.ts';
import { HttpError, clip, now } from '../../lib/util.ts';
import type { AuthContext } from '../auth.ts';
import { audit, type Bus } from '../bus.ts';
import { createConversation, getConversation, sendMessage } from '../chat.ts';
import type { RunExecutor } from '../runs.ts';
import { MENSAGENS_MAX, TIPOS_CARTAO, cartaoRetirado, lerCartao, montarCartao, type AlvoCartao, type Cartao } from './cartao-compartilhado.ts';
import type { Salas } from './servico.ts';

export type Destino =
  | { tipo: 'sala'; id: string }
  | { tipo: 'topico'; sala: string; nome?: string; visibilidade?: 'compartilhado' | 'privado' }
  | { tipo: 'particular'; chave: string }
  | { tipo: 'conversa'; id: string }
  | { tipo: 'agente'; agentId: string };

/** cartões vivos conferidos por rodada e de quanto em quanto tempo cada um */
const POR_RODADA = 200;
const CONFERIR_MS = 60_000;
/** cartão vivo por até este tempo (depois fica como estava) */
const VIVO_MS = 90 * 86_400_000;
const COMENTARIO_MAX = 4000;

const sha = (x: string) => crypto.createHash('sha256').update(x).digest('hex');
/** o conteúdo do cartão sem a hora em que foi montado (é o que diz se o original mudou) */
const resumo = (c: Cartao) => { const { em: _em, ...resto } = c; return sha(JSON.stringify(resto)); };

interface Deps { db: Db; bus: Bus; salas: Salas; executor: RunExecutor; maxMessages: number; maxChars: number }

export class Compartilhar {
  readonly db: Db; readonly bus: Bus; readonly salas: Salas; readonly executor: RunExecutor; readonly maxMessages: number; readonly maxChars: number;
  agora: () => number = Date.now;
  constructor(d: Deps) { this.db = d.db; this.bus = d.bus; this.salas = d.salas; this.executor = d.executor; this.maxMessages = d.maxMessages; this.maxChars = d.maxChars; }

  /** O cartão como vai sair (a prévia da janela de compartilhar). */
  previa(ws: string, userId: string, alvo: AlvoCartao): Cartao {
    return montarCartao({ db: this.db, ws, userId, podeLerConversa: this.salas.podeLer(ws, userId), agora: () => new Date(this.agora()).toISOString() }, alvo);
  }

  /**
   * Para onde dá para levar: as salas e os tópicos em que a pessoa está (com quem vai ver), as conversas particulares,
   * as pessoas do workspace (para abrir uma particular) e as conversas recentes com agentes.
   */
  async destinos(ws: string, userId: string) {
    const salas = this.salas.listar(ws, userId).filter((s) => !s.arquivada).map((s) => {
      const membros = this.salas.membros(s.id);
      const topicos = this.salas.topicosVisiveis(ws, userId, s.id).filter((t) => !t.arquivado).slice(0, 30).map((t) => {
        const tm = this.salas.membros(t.id);
        return { id: t.id, nome: t.nome, privado: t.privado, pessoas: tm.filter((m) => m.tipo === 'pessoa').length, agentes: tm.filter((m) => m.tipo === 'agente').length };
      });
      return { id: s.id, nome: s.nome, pessoas: membros.filter((m) => m.tipo === 'pessoa').length, agentes: membros.filter((m) => m.tipo === 'agente').length, topicos };
    });
    const gov = this.salas.governanca(ws);
    const particulares = this.salas.listarParticulares(ws, userId).filter((p) => p.com).map((p) => ({ id: p.id, com: p.com! }));
    const disp = gov.particular ? await this.salas.disponiveis(ws, userId) : { pessoas: [], agentes: [] };
    const conversas = this.db.all<{ id: string; title: string; agent_id: string; nome: string; last_at: string | null }>(
      `SELECT c.id, c.title, c.agent_id, a.name AS nome, (SELECT MAX(m.created_at) FROM messages m WHERE m.conversation_id = c.id) AS last_at
         FROM conversations c JOIN agents a ON a.id = c.agent_id WHERE c.workspace_id = ? AND c.owner_user_id = ? AND c.sala = 0 AND c.archived_at IS NULL AND a.status = 'active'
        ORDER BY COALESCE(last_at, c.created_at) DESC LIMIT 20`, ws, userId).map((c) => ({ id: c.id, nome: c.title, agentId: c.agent_id, agente: c.nome }));
    const agentes = this.db.all<{ id: string; name: string; role: string }>("SELECT id, name, role FROM agents WHERE workspace_id = ? AND status = 'active' ORDER BY coordinator DESC, name LIMIT 200", ws)
      .map((a) => ({ id: a.id, nome: a.name, papel: a.role }));
    return { salas, particulares, pessoas: disp.pessoas.filter((p) => !p.eu).map((p) => ({ chave: p.chave, nome: p.nome })), conversas, agentes, particular: gov.particular };
  }

  /**
   * Compartilha: monta o cartão, leva ao destino (criando o tópico, a conversa particular ou a conversa com o agente se
   * preciso) e deixa o cartão vivo. Volta onde foi parar (a tela abre lá).
   */
  async compartilhar(ws: string, userId: string, b: { alvo: AlvoCartao; destino: Destino; comentario?: string; clientRequestId: string }): Promise<{ messageId: string; conversa: string; sala: boolean; replayed?: boolean }> {
    const comentario = clip((b.comentario ?? '').trim(), COMENTARIO_MAX);
    const cartao = this.previa(ws, userId, b.alvo);
    // o documento vai junto como anexo (quem recebe baixa quando quiser, pela sincronia, como os anexos de sempre); o que
    // não foi a pessoa que enviou (feito por um agente, por exemplo) é ligado depois, direto
    const doc = cartao.tipo === 'documento' ? this.db.get<{ owner_user_id: string }>('SELECT owner_user_id FROM artifacts WHERE id = ?', cartao.ref) : undefined;
    const anexos = doc && doc.owner_user_id === userId ? [cartao.ref] : undefined;
    const d = b.destino;
    let conversa: string; let sala = true; let messageId: string; let replayed = false;
    if (d.tipo === 'sala' || d.tipo === 'topico' || d.tipo === 'particular') {
      conversa = d.tipo === 'sala' ? d.id
        : d.tipo === 'particular' ? (await this.salas.abrirParticular(ws, userId, d.chave)).id
        : this.salas.criarTopico(ws, userId, d.sala, { nome: d.nome?.trim() || cartao.titulo.slice(0, 80) || undefined, visibilidade: d.visibilidade ?? 'compartilhado' }).id;
      const r = this.salas.enviar(ws, userId, conversa, { texto: comentario, clientRequestId: b.clientRequestId, cartao, attachments: anexos });
      messageId = r.messageId; replayed = r.replayed;
    } else {
      sala = false;
      conversa = d.tipo === 'conversa' ? getConversation(this.db, ws, userId, d.id).id : createConversation(this.db, ws, userId, d.agentId, cartao.titulo.slice(0, 80)).id;
      const r = sendMessage(this.db, this.bus, this.executor, ws, userId, conversa, comentario, b.clientRequestId, this.maxMessages, this.maxChars, { cartao, attachments: anexos, queue: true });
      messageId = r.messageId; replayed = r.replayed;
    }
    if (replayed) return { messageId, conversa, sala, replayed: true };
    if (doc && !anexos) this.db.run('INSERT OR IGNORE INTO message_attachments (message_id, artifact_id, workspace_id) VALUES (?, ?, ?)', messageId, cartao.ref, ws);
    // vivo: as mensagens trazidas são uma foto (não mudam); o resto acompanha o original
    if (cartao.tipo !== 'mensagens') {
      this.db.run('INSERT OR IGNORE INTO cartoes_vivos (message_id, workspace_id, conversation_id, tipo, ref, extra, por_user_id, hash, created_at, conferido_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        messageId, ws, conversa, cartao.tipo, cartao.ref, b.alvo.conversa ?? null, userId, resumo(cartao), now(), now());
    }
    audit(this.db, this.bus, { workspaceId: ws, actorType: 'user', actorId: userId, action: 'cartao.compartilhado', targetType: 'conversation', targetId: conversa,
      evidence: { tipo: cartao.tipo, destino: d.tipo, mensagens: cartao.mensagens?.length ?? 0 }, result: `${cartao.tipo} compartilhado` });
    return { messageId, conversa, sala };
  }

  /** Retirar um cartão que a pessoa compartilhou (na sala, a sincronia tira dos outros aparelhos). */
  retirar(ws: string, userId: string, messageId: string): void {
    const m = this.db.get<{ conversation_id: string; sala: number; owner_user_id: string; cartao: string | null; author_user_id: string | null }>(
      "SELECT m.conversation_id, c.sala, c.owner_user_id, m.cartao, m.author_user_id FROM messages m JOIN conversations c ON c.id = m.conversation_id WHERE m.id = ? AND m.workspace_id = ? AND m.role = 'user'", messageId, ws);
    if (!m) throw new HttpError(404, 'not_found', 'cartão não encontrado');
    if (Number(m.sala)) return this.salas.retirarCartao(ws, userId, m.conversation_id, messageId);
    getConversation(this.db, ws, userId, m.conversation_id);
    const c = lerCartao(m.cartao);
    if (!c) throw new HttpError(404, 'not_found', 'cartão não encontrado');
    if (c.retirado) return;
    const at = now();
    this.db.tx(() => {
      this.db.run('UPDATE messages SET cartao = ?, cartao_at = ? WHERE id = ?', this.db.seal(ws, JSON.stringify(cartaoRetirado(c, at))), at, messageId);
      this.db.run('UPDATE cartoes_vivos SET parado_em = ? WHERE message_id = ?', at, messageId);
      if (c.tipo === 'documento') this.db.run('DELETE FROM message_attachments WHERE message_id = ? AND artifact_id = ?', messageId, c.ref);
    });
    audit(this.db, this.bus, { workspaceId: ws, actorType: 'user', actorId: userId, action: 'cartao.retirado', targetType: 'conversation', targetId: m.conversation_id, evidence: { tipo: c.tipo, mensagem: messageId }, result: 'cartão compartilhado retirado' });
    this.bus.publish(ws, 'messages.changed', { conversationId: m.conversation_id });
  }

  /** Onde este conteúdo foi compartilhado (a tarefa mostra "Em discussão em…"): só os lugares que a pessoa lê. */
  onde(ws: string, userId: string, tipo: string, ref: string) {
    const podeLer = this.salas.podeLer(ws, userId);
    return this.db.all<{ message_id: string; conversation_id: string; created_at: string; title: string; sala: number; sala_pai: string | null; particular: number }>(
      `SELECT v.message_id, v.conversation_id, v.created_at, c.title, c.sala, c.sala_pai, c.particular FROM cartoes_vivos v JOIN conversations c ON c.id = v.conversation_id
        WHERE v.workspace_id = ? AND v.tipo = ? AND v.ref = ? AND v.parado_em IS NULL ORDER BY v.created_at DESC LIMIT 20`, ws, tipo, ref)
      .filter((v) => podeLer(v.conversation_id))
      .map((v) => {
        const pai = v.sala_pai ? this.db.get<{ title: string }>('SELECT title FROM conversations WHERE id = ?', v.sala_pai)?.title ?? null : null;
        const com = Number(v.particular) ? this.salas.detalhe(ws, userId, v.conversation_id).nome : null;
        return { conversa: v.conversation_id, messageId: v.message_id, em: v.created_at, nome: com ?? v.title, sala: v.sala_pai ?? (Number(v.sala) ? v.conversation_id : null), salaNome: pai,
          lugar: Number(v.particular) ? 'particular' : v.sala_pai ? 'topico' : Number(v.sala) ? 'sala' : 'conversa' };
      });
  }

  /**
   * Os cartões vivos que nasceram aqui: monta de novo e, se o original mudou, grava a versão nova; sumido (apagado, sem
   * acesso), o cartão fica como estava, marcado. Uma rodada confere até POR_RODADA, os mais antigos primeiro.
   */
  conferir(): number {
    const antes = new Date(this.agora() - CONFERIR_MS).toISOString();
    const limite = new Date(this.agora() - VIVO_MS).toISOString();
    this.db.run('UPDATE cartoes_vivos SET parado_em = ? WHERE parado_em IS NULL AND created_at < ?', now(), limite);
    let mudaram = 0;
    for (const v of this.db.all<{ message_id: string; workspace_id: string; tipo: string; ref: string; extra: string | null; por_user_id: string; hash: string }>(
      `SELECT message_id, workspace_id, tipo, ref, extra, por_user_id, hash FROM cartoes_vivos WHERE parado_em IS NULL AND (conferido_em IS NULL OR conferido_em < ?) ORDER BY conferido_em LIMIT ${POR_RODADA}`, antes)) {
      const atual = lerCartao(this.db.get<{ cartao: string | null }>('SELECT cartao FROM messages WHERE id = ?', v.message_id)?.cartao);
      if (!atual || atual.retirado) { this.db.run('UPDATE cartoes_vivos SET parado_em = ? WHERE message_id = ?', now(), v.message_id); continue; }
      let novo: Cartao | null = null; let sumiu = false;
      try { novo = this.previa(v.workspace_id, v.por_user_id, { tipo: v.tipo as AlvoCartao['tipo'], ref: v.ref, conversa: v.extra }); }
      catch (e) { if (e instanceof HttpError && e.status === 404) sumiu = true; else { this.db.run('UPDATE cartoes_vivos SET conferido_em = ? WHERE message_id = ?', now(), v.message_id); continue; } }
      if (sumiu) {
        this.salas.atualizarCartao(v.workspace_id, v.message_id, { ...atual, sumiu: true, em: new Date(this.agora()).toISOString() });
        this.db.run('UPDATE cartoes_vivos SET parado_em = ?, conferido_em = ? WHERE message_id = ?', now(), now(), v.message_id);
        mudaram++; continue;
      }
      const h = resumo(novo!);
      if (h !== v.hash) { this.salas.atualizarCartao(v.workspace_id, v.message_id, novo!); mudaram++; }
      this.db.run('UPDATE cartoes_vivos SET hash = ?, conferido_em = ? WHERE message_id = ?', h, now(), v.message_id);
    }
    return mudaram;
  }
}

// ------------------------------------------------------------------------------------------------ rotas
const CHAVE = { type: 'string', minLength: 3, maxLength: 200 };
const ID_GERAL = { type: 'string', pattern: '^[a-z]{3}_[A-Za-z0-9]{8,64}$' };
const alvoSchema = {
  type: 'object', additionalProperties: false, required: ['tipo', 'ref'], properties: {
    tipo: { enum: [...TIPOS_CARTAO] }, ref: ID_GERAL, conversa: S.id('cnv'), ids: { type: 'array', minItems: 1, maxItems: MENSAGENS_MAX, items: S.id('msg') },
  },
};
const destinoSchema = {
  oneOf: [
    { type: 'object', additionalProperties: false, required: ['tipo', 'id'], properties: { tipo: { const: 'sala' }, id: S.id('cnv') } },
    { type: 'object', additionalProperties: false, required: ['tipo', 'sala'], properties: { tipo: { const: 'topico' }, sala: S.id('cnv'), nome: S.str(80), visibilidade: { enum: ['compartilhado', 'privado'] } } },
    { type: 'object', additionalProperties: false, required: ['tipo', 'chave'], properties: { tipo: { const: 'particular' }, chave: CHAVE } },
    { type: 'object', additionalProperties: false, required: ['tipo', 'id'], properties: { tipo: { const: 'conversa' }, id: S.id('cnv') } },
    { type: 'object', additionalProperties: false, required: ['tipo', 'agentId'], properties: { tipo: { const: 'agente' }, agentId: S.id('agt') } },
  ],
};

export function registerCompartilharRoutes(app: FastifyInstance, d: { comp: Compartilhar; salas: Salas; auth: (req: FastifyRequest) => AuthContext; aplicarAjuste: (ws: string, userId: string, rotina: string, texto: string) => void; ehDono: (req: FastifyRequest) => AuthContext }): void {
  const { comp, salas, auth } = d;
  app.get('/api/compartilhar/destinos', async (req) => { const a = auth(req); return comp.destinos(a.workspaceId, a.userId); });
  app.post('/api/compartilhar/previa', { schema: { body: { type: 'object', additionalProperties: false, required: ['alvo'], properties: { alvo: alvoSchema } } } },
    async (req) => { const a = auth(req); return comp.previa(a.workspaceId, a.userId, (req.body as { alvo: AlvoCartao }).alvo); });
  app.post('/api/compartilhar', {
    schema: { body: { type: 'object', additionalProperties: false, required: ['alvo', 'destino', 'clientRequestId'], properties: {
      alvo: alvoSchema, destino: destinoSchema, comentario: S.str(COMENTARIO_MAX), clientRequestId: S.str(64, 8) } } },
  }, async (req, reply) => {
    const a = auth(req);
    const r = await comp.compartilhar(a.workspaceId, a.userId, req.body as { alvo: AlvoCartao; destino: Destino; comentario?: string; clientRequestId: string });
    return reply.status(r.replayed ? 200 : 201).send(r);
  });
  app.delete('/api/compartilhar/:id', { schema: { params: idParams('msg') } }, async (req) => { const a = auth(req); comp.retirar(a.workspaceId, a.userId, (req.params as { id: string }).id); return { ok: true }; });
  app.get('/api/compartilhar/onde', {
    schema: { querystring: { type: 'object', additionalProperties: false, required: ['tipo', 'ref'], properties: { tipo: { enum: [...TIPOS_CARTAO] }, ref: ID_GERAL } } },
  }, async (req) => { const a = auth(req); const q = req.query as { tipo: string; ref: string }; return comp.onde(a.workspaceId, a.userId, q.tipo, q.ref); });

  // conversa particular: abrir com uma pessoa, a lista, e tirar da lista (só aqui)
  app.get('/api/salas/particulares', async (req) => { const a = auth(req); return { particulares: salas.listarParticulares(a.workspaceId, a.userId), ligada: salas.governanca(a.workspaceId).particular }; });
  app.post('/api/salas/particulares', { schema: { body: { type: 'object', additionalProperties: false, required: ['chave'], properties: { chave: CHAVE } } } },
    async (req) => { const a = auth(req); return salas.abrirParticular(a.workspaceId, a.userId, (req.body as { chave: string }).chave); });
  app.post('/api/salas/:id/ocultar', { schema: { params: idParams('cnv') } }, async (req) => { const a = auth(req); salas.ocultarParticular(a.workspaceId, a.userId, (req.params as { id: string }).id); return { ok: true }; });

  // o ajuste de rotina que um agente propôs na sala: o dono da rotina aplica, no aparelho dele
  app.post('/api/salas/:id/mensagens/:msg/ajuste', {
    schema: { params: { type: 'object', required: ['id', 'msg'], properties: { id: S.id('cnv'), msg: S.id('msg') } } },
  }, async (req) => {
    const a = d.ehDono(req); const p = req.params as { id: string; msg: string };
    return salas.aplicarAjuste(a.workspaceId, a.userId, p.id, p.msg, (rotina, texto) => d.aplicarAjuste(a.workspaceId, a.userId, rotina, texto));
  });
}
