/**
 * As faces da Ponte além do REST (rc.51, simbiose §1.1): WebSocket de eventos, servidor MCP (HTTP "streamable") e a API
 * compatível com a OpenAI. Um núcleo, várias faces: cada uma é só outro jeito de chamar as rotas REST da ponte, por dentro,
 * com o mesmo token — os mesmos escopos, o mesmo freio, o mesmo PIN, o mesmo registro. Cada face liga e desliga sozinha
 * em Conexões › Pontes (rest e eventos vêm ligadas).
 *
 *   WebSocket  /ponte/v1/ws?desde=<cursor>          eventos (o mesmo vocabulário do SSE), reconexão pelo cursor
 *   MCP        POST /ponte/v1/mcp                   JSON-RPC 2.0: initialize, tools/list, tools/call, resources/*, ping
 *   OpenAI     GET  /ponte/v1/openai/models         cada agente é um "modelo" (ergon/equipe = a coordenação)
 *              POST /ponte/v1/openai/chat/completions  a resposta é a do agente (memória, ferramentas, aprovações), com stream
 */
import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import crypto from 'node:crypto';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { WebSocketServer } from 'ws';
import { semAcento } from '../../../../shared/nomes-falados.ts';
import { HttpError } from '../../lib/util.ts';
import { estaBloqueado } from '../freio.ts';
import { publica, type Face, type PonteRow, type Pontes } from './nucleo.ts';

export const MCP_VERSOES = ['2025-06-18', '2025-03-26', '2024-11-05'] as const;
const slug = (nome: string) => semAcento(nome).replace(/\s+/g, '-');

export interface DepsFaces {
  pontes: Pontes;
  hosts: readonly string[];
  limpo: () => boolean;
  /** quanto esperar pela resposta do agente (MCP e OpenAI); padrão 90 s */
  esperaMs: number;
  versao: string;
}

export function exigirFace(p: PonteRow, face: Face): void {
  if (!publica(p).faces.includes(face)) throw new HttpError(403, 'face', `A face "${face}" está desligada nesta ponte. Quem pareou liga no Ergon (Conexões › Pontes).`);
}

/** Chama uma rota REST da própria ponte, com o token de quem pediu (assim tudo passa pelo mesmo caminho). */
async function chamar(app: FastifyInstance, d: DepsFaces, auth: string, metodo: 'GET' | 'POST', url: string, corpo?: unknown): Promise<{ status: number; json: Record<string, unknown> }> {
  const r = await app.inject({ method: metodo, url, headers: { host: d.hosts[0], authorization: auth, ...(corpo !== undefined ? { 'content-type': 'application/json' } : {}) }, payload: corpo === undefined ? undefined : JSON.stringify(corpo) });
  let json: Record<string, unknown> = {};
  try { json = r.body ? JSON.parse(r.body) : {}; } catch { json = {}; }
  return { status: r.statusCode, json };
}

// ---------------------------------------------------------------- MCP: as ferramentas são as ações da ponte
interface FerramentaMcp { name: string; description: string; inputSchema: Record<string, unknown>; chamar: (args: Record<string, unknown>) => { metodo: 'GET' | 'POST'; url: string; corpo?: unknown } }
const str = (max: number, descricao?: string) => ({ type: 'string', maxLength: max, ...(descricao ? { description: descricao } : {}) });
const obj = (props: Record<string, unknown>, req: string[] = []) => ({ type: 'object', properties: props, required: req, additionalProperties: false });
const enc = (x: unknown) => encodeURIComponent(String(x ?? ''));
export const FERRAMENTAS_MCP: FerramentaMcp[] = [
  { name: 'ergon_estado', description: 'O retrato da equipe agora: agentes (quem trabalha, quem espera você), o quadro, o que espera a pessoa e as rotinas.', inputSchema: obj({}),
    chamar: () => ({ metodo: 'GET', url: '/ponte/v1/estado' }) },
  { name: 'ergon_falar', description: 'Falar com um agente da equipe (sem agente: a coordenação) e esperar a resposta. É a pessoa falando, com as permissões dela.',
    inputSchema: obj({ texto: str(4000), agente: str(80, 'id ou nome do agente'), voz: { type: 'boolean', description: 'a resposta vai ser falada (curta)' } }, ['texto']),
    chamar: (a) => ({ metodo: 'POST', url: '/ponte/v1/falar', corpo: { texto: a.texto, ...(a.agente ? { agente: a.agente } : {}), ...(a.voz ? { voz: true } : {}), esperar: true } }) },
  { name: 'ergon_criar_card', description: 'Criar um card no quadro da equipe.', inputSchema: obj({ titulo: str(200), descricao: str(8000), agente: str(40, 'id do agente responsável') }, ['titulo']),
    chamar: (a) => ({ metodo: 'POST', url: '/ponte/v1/cards', corpo: { titulo: a.titulo, ...(a.descricao ? { descricao: a.descricao } : {}), ...(a.agente ? { agente: a.agente } : {}) } }) },
  { name: 'ergon_comentar_card', description: 'Comentar num card.', inputSchema: obj({ card: str(40), texto: str(240) }, ['card', 'texto']),
    chamar: (a) => ({ metodo: 'POST', url: `/ponte/v1/cards/${enc(a.card)}/comentarios`, corpo: { texto: a.texto } }) },
  { name: 'ergon_decidir', description: 'Aprovar ou recusar um cartão de "Aguardando você". Grau máximo (pagamento, senha, apagar de vez) só com o PIN digitado na ponte ou com a ponte "Sem PIN".',
    inputSchema: obj({ cartao: str(40), decisao: { type: 'string', enum: ['aprovar', 'recusar'] } }, ['cartao', 'decisao']),
    chamar: (a) => ({ metodo: 'POST', url: `/ponte/v1/cartoes/${enc(a.cartao)}/decidir`, corpo: { decisao: a.decisao } }) },
  { name: 'ergon_responder', description: 'Responder a pergunta de um agente (um cartão de pergunta).', inputSchema: obj({ cartao: str(40), resposta: str(300) }, ['cartao', 'resposta']),
    chamar: (a) => ({ metodo: 'POST', url: `/ponte/v1/cartoes/${enc(a.cartao)}/responder`, corpo: { resposta: a.resposta } }) },
  { name: 'ergon_rodar_rotina', description: 'Rodar uma rotina agora.', inputSchema: obj({ rotina: str(40) }, ['rotina']),
    chamar: (a) => ({ metodo: 'POST', url: `/ponte/v1/rotinas/${enc(a.rotina)}/rodar` }) },
  { name: 'ergon_desfazer', description: 'Desfazer a última ação do Ergon desta pessoa.', inputSchema: obj({}), chamar: () => ({ metodo: 'POST', url: '/ponte/v1/desfazer' }) },
  { name: 'ergon_refazer', description: 'Refazer o que foi desfeito.', inputSchema: obj({}), chamar: () => ({ metodo: 'POST', url: '/ponte/v1/refazer' }) },
];

type RpcId = string | number | null;
const rpcOk = (id: RpcId, result: unknown) => ({ jsonrpc: '2.0', id, result });
const rpcErro = (id: RpcId, code: number, message: string) => ({ jsonrpc: '2.0', id, error: { code, message } });

export function registrarFaces(app: FastifyInstance, d: DepsFaces, quem: (req: FastifyRequest) => { p: PonteRow }): void {
  // ---------- MCP (HTTP "streamable", sem fluxo do servidor: cada pedido, uma resposta JSON)
  app.get('/ponte/v1/mcp', async (_req, reply) => reply.status(405).header('allow', 'POST').send({ error: 'metodo', message: 'Use POST (JSON-RPC 2.0).' }));
  app.post('/ponte/v1/mcp', { bodyLimit: 64 * 1024 }, async (req, reply) => {
    const { p } = quem(req);
    exigirFace(p, 'mcp');
    const auth = String(req.headers.authorization);
    const lote = Array.isArray(req.body);
    const pedidos = (lote ? req.body : [req.body]) as Array<{ jsonrpc?: string; id?: RpcId; method?: string; params?: Record<string, unknown> }>;
    const respostas: unknown[] = [];
    for (const m of pedidos.slice(0, 20)) {
      const rid = m && (typeof m.id === 'string' || typeof m.id === 'number') ? m.id : null;
      const notificacao = !m || m.id === undefined;
      if (!m || m.jsonrpc !== '2.0' || typeof m.method !== 'string') { respostas.push(rpcErro(rid, -32600, 'pedido JSON-RPC inválido')); continue; }
      const r = await atenderMcp(app, d, p, auth, m.method, m.params ?? {}, rid);
      if (!notificacao && r) respostas.push(r);
    }
    if (!respostas.length) return reply.status(202).send();
    if (pedidos.some((m) => m?.method === 'initialize')) reply.header('mcp-session-id', crypto.randomUUID());
    return lote ? respostas : respostas[0];
  });

  // ---------- compatível com a OpenAI
  const modelos = (p: PonteRow) => {
    const ativos = d.pontes.agentes(p.workspace_id);
    return [{ id: 'ergon/equipe', agente: ativos.find((a) => a.coordinator) ?? ativos[0] }, ...ativos.map((a) => ({ id: `ergon/${slug(a.name)}`, agente: a }))].filter((m) => m.agente);
  };
  app.get('/ponte/v1/openai/models', async (req) => {
    const { p } = quem(req);
    exigirFace(p, 'openai');
    return { object: 'list', data: modelos(p).map((m) => ({ id: m.id, object: 'model', created: 0, owned_by: 'ergon', name: m.agente!.name })) };
  });
  app.post('/ponte/v1/openai/chat/completions', { bodyLimit: 256 * 1024 }, async (req, reply) => {
    const { p } = quem(req);
    exigirFace(p, 'openai');
    const b = (req.body ?? {}) as { model?: string; messages?: Array<{ role?: string; content?: unknown }>; stream?: boolean };
    const m = modelos(p).find((x) => x.id === b.model) ?? modelos(p)[0];
    if (!m) throw new HttpError(404, 'model', 'Esta equipe não tem agentes ativos.');
    // a conversa do Ergon tem memória própria: vale a última fala da pessoa (o histórico que o cliente reenvia não vira ordem)
    const ultima = [...(b.messages ?? [])].reverse().find((x) => x?.role === 'user');
    const texto = typeof ultima?.content === 'string' ? ultima.content
      : Array.isArray(ultima?.content) ? (ultima!.content as Array<{ type?: string; text?: string }>).filter((x) => x?.type === 'text').map((x) => x.text ?? '').join('\n') : '';
    if (!texto.trim()) throw new HttpError(400, 'messages', 'Mande ao menos uma mensagem com role "user".');
    const r = await chamar(app, d, String(req.headers.authorization), 'POST', '/ponte/v1/falar', { texto: texto.slice(0, 4000), agente: m.agente!.id, esperar: true });
    if (r.status >= 300) return reply.status(r.status).send({ error: { message: String(r.json.message ?? 'O Ergon recusou o pedido.'), type: String(r.json.error ?? 'ergon'), code: String(r.json.error ?? 'ergon') } });
    const conteudo = r.json.bloqueado ? String(r.json.mensagem) : typeof r.json.resposta === 'string' ? r.json.resposta
      : 'Estou trabalhando nisso; a resposta completa chega no Ergon assim que eu terminar.';
    const idc = `chatcmpl-${crypto.randomBytes(12).toString('hex')}`;
    const criado = Math.floor(Date.now() / 1000);
    if (!b.stream) {
      return { id: idc, object: 'chat.completion', created: criado, model: m.id, choices: [{ index: 0, message: { role: 'assistant', content: conteudo }, finish_reason: 'stop' }],
        usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 } };
    }
    reply.hijack();
    const res = reply.raw;
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' });
    const pedaco = (delta: Record<string, unknown>, fim: string | null = null) => res.write(`data: ${JSON.stringify({ id: idc, object: 'chat.completion.chunk', created: criado, model: m.id, choices: [{ index: 0, delta, finish_reason: fim }] })}\n\n`);
    pedaco({ role: 'assistant', content: '' });
    // frase a frase (a voz de quem lê o stream começa antes)
    for (const f of conteudo.match(/[^.!?\n]+[.!?\n]*\s*/g) ?? [conteudo]) pedaco({ content: f });
    pedaco({}, 'stop');
    res.end('data: [DONE]\n\n');
  });
}

async function atenderMcp(app: FastifyInstance, d: DepsFaces, p: PonteRow, auth: string, metodo: string, params: Record<string, unknown>, rid: RpcId): Promise<unknown> {
  switch (metodo) {
    case 'initialize': {
      const pedida = String(params.protocolVersion ?? '');
      return rpcOk(rid, {
        protocolVersion: (MCP_VERSOES as readonly string[]).includes(pedida) ? pedida : MCP_VERSOES[0],
        capabilities: { tools: { listChanged: false }, resources: { listChanged: false, subscribe: false } },
        serverInfo: { name: 'ergon-ponte', title: 'Ergon (equipe de IA)', version: d.versao },
        instructions: `Ergon: a equipe de IA de ${publica(p).nome}. Use ergon_falar para pedir à equipe; o que for trabalho vira card no quadro. Pagamento, senha e apagar de vez pedem o PIN ou a aprovação da pessoa.`,
      });
    }
    case 'notifications/initialized': case 'notifications/cancelled': return null;
    case 'ping': return rpcOk(rid, {});
    case 'tools/list': return rpcOk(rid, { tools: FERRAMENTAS_MCP.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })) });
    case 'tools/call': {
      const f = FERRAMENTAS_MCP.find((x) => x.name === params.name);
      if (!f) return rpcErro(rid, -32602, `ferramenta desconhecida: ${String(params.name ?? '').slice(0, 60)}`);
      const args = (params.arguments && typeof params.arguments === 'object' ? params.arguments : {}) as Record<string, unknown>;
      const c = f.chamar(args);
      const r = await chamar(app, d, auth, c.metodo, c.url, c.corpo);
      const texto = f.name === 'ergon_falar' && r.status < 300
        ? (r.json.bloqueado ? String(r.json.mensagem) : typeof r.json.resposta === 'string' ? r.json.resposta : 'O agente ainda está trabalhando; a resposta chega no Ergon.')
        : JSON.stringify(r.json);
      return rpcOk(rid, { content: [{ type: 'text', text: texto }], isError: r.status >= 300, ...(r.status < 300 && f.name !== 'ergon_falar' ? { structuredContent: r.json } : {}) });
    }
    case 'resources/list':
      return rpcOk(rid, { resources: [{ uri: 'ergon://estado', name: 'estado', title: 'A equipe agora', description: 'agentes, quadro, o que espera a pessoa e rotinas', mimeType: 'application/json' }] });
    case 'resources/read': {
      if (params.uri !== 'ergon://estado') return rpcErro(rid, -32002, 'recurso desconhecido');
      const r = await chamar(app, d, auth, 'GET', '/ponte/v1/estado');
      if (r.status >= 300) return rpcErro(rid, -32001, String(r.json.message ?? 'recusado'));
      return rpcOk(rid, { contents: [{ uri: 'ergon://estado', mimeType: 'application/json', text: JSON.stringify(r.json) }] });
    }
    default: return rpcErro(rid, -32601, `método desconhecido: ${metodo.slice(0, 60)}`);
  }
}

// ---------------------------------------------------------------- WebSocket de eventos
/**
 * Liga o WebSocket de eventos ao servidor da ponte. Mesmo cuidado das outras faces: Host conferido, pedido de página da
 * web recusado, token no cabeçalho Authorization. Fecha sozinho quando a ponte é revogada, a pessoa bloqueia o sistema
 * ou o modo limpo liga.
 */
export function ligarWebSocket(app: FastifyInstance, d: DepsFaces): void {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 4 * 1024, perMessageDeflate: false });
  // desligar o Ergon (ou a ponte) fecha as conexões abertas: o servidor não espera por elas
  const abertas = new Set<{ terminate(): void }>();
  app.addHook('onClose', async () => { for (const c of abertas) c.terminate(); abertas.clear(); });
  const recusar = (socket: Duplex, status: number, motivo: string) => { try { socket.end(`HTTP/1.1 ${status} ${motivo}\r\nconnection: close\r\ncontent-length: 0\r\n\r\n`); } catch { /* já fechou */ } };
  app.server.on('upgrade', (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    const url = new URL(req.url ?? '/', 'http://ponte');
    if (url.pathname !== '/ponte/v1/ws') return recusar(socket, 404, 'Not Found');
    if (!d.hosts.includes(String(req.headers.host ?? '').toLowerCase()) || req.headers.origin) return recusar(socket, 403, 'Forbidden');
    if (d.limpo()) return recusar(socket, 503, 'Service Unavailable');
    let p: PonteRow;
    try { p = d.pontes.autenticar(req.headers.authorization, 'local'); d.pontes.exigir(p, 'eventos:ler'); exigirFace(p, 'websocket'); }
    catch (e) { return recusar(socket, e instanceof HttpError ? e.status : 401, 'Unauthorized'); }
    const desde = Number.parseInt(url.searchParams.get('desde') ?? '', 10);
    let fechar: () => void;
    try { fechar = d.pontes.abrirFluxo(p.id); } catch { return recusar(socket, 429, 'Too Many Requests'); }
    wss.handleUpgrade(req, socket, head, (ws) => {
      let cursor = Number.isFinite(desde) && desde >= 0 ? desde : d.pontes.eventos(p.workspace_id, p.user_id, null).proximo;
      const tick = () => {
        const agora = d.pontes.aindaVale(req.headers.authorization);
        if (!agora) return ws.close(4401, estaBloqueado(d.pontes.db, p.user_id) ? 'bloqueado' : 'revogada');
        if (d.limpo()) return ws.close(4503, 'modo limpo');
        if (!publica(agora).faces.includes('websocket')) return ws.close(4403, 'face desligada');
        const r = d.pontes.eventos(p.workspace_id, p.user_id, cursor, 200);
        for (const e of r.eventos) ws.send(JSON.stringify(e));
        cursor = r.proximo;
      };
      abertas.add(ws);
      ws.send(JSON.stringify({ tipo: 'ponte.conectada', dados: { cursor, ponte: publica(p).nome } }));
      tick();
      const t = setInterval(() => { try { tick(); } catch { ws.close(1011, 'erro'); } }, 500);
      ws.on('message', (raw) => { if (String(raw) === 'ping') ws.send('pong'); });
      ws.on('close', () => { clearInterval(t); abertas.delete(ws); fechar(); });
      ws.on('error', () => { clearInterval(t); fechar(); });
    });
  });
}
