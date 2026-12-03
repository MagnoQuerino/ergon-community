/**
 * rc.51 (simbiose, onda 2, frente B): as faces da Ponte. Cada uma liga e desliga sozinha no app; todas passam pelas
 * mesmas rotas (escopos, freio, PIN, registro). MCP (JSON-RPC 2.0), OpenAI (o agente é o "modelo", com stream),
 * WebSocket de eventos, webhooks assinados com reenvio e o evento agente.iniciativa.
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { after, before, describe, test } from 'node:test';
import WebSocket from 'ws';
import { throttle } from '../src/security/factors.ts';
import { assinarWebhook, WebhooksDaPonte, WEBHOOK_FALHAS_MAX } from '../src/services/ponte/webhooks.ts';
import { harness, req, setupOwner, type Harness, type Session } from './helpers.ts';

let h: Harness; let s: Session; let host: string; let porta: number;
const ponte = (metodo: 'GET' | 'POST', url: string, token: string, corpo?: unknown) =>
  h.ponte.app.inject({ method: metodo, url, payload: corpo === undefined ? undefined : JSON.stringify(corpo),
    headers: { host, authorization: `Bearer ${token}`, ...(corpo !== undefined ? { 'content-type': 'application/json' } : {}) } });
async function parear(faces?: string[]): Promise<{ token: string; id: string }> {
  const c = (await req(h, 'POST', '/api/pontes/codigo', s)).json;
  const r = await h.ponte.app.inject({ method: 'POST', url: '/ponte/v1/parear', headers: { host, 'content-type': 'application/json' }, payload: JSON.stringify({ codigo: c.codigo, nome: 'Casa', tipo: 'assistente' }) });
  const out = { token: r.json().token as string, id: r.json().ponte.id as string };
  if (faces) assert.equal((await req(h, 'PATCH', `/api/pontes/${out.id}`, s, { faces })).status, 200);
  return out;
}
/** O agente responde na conversa desta ponte (como o motor faria), um pouco depois do pedido. */
function responderDepois(pid: string, texto: string, ms = 300) {
  setTimeout(() => {
    const c = h.db.get<{ conversation_id: string }>('SELECT conversation_id FROM ponte_conversas WHERE ponte_id = ? ORDER BY rowid DESC LIMIT 1', pid);
    if (!c) return;
    h.db.run("INSERT INTO messages (id, workspace_id, conversation_id, role, content, mode, created_at) VALUES (?, ?, ?, 'agent', ?, 'real', ?)", `msg_${crypto.randomBytes(16).toString('hex')}`, s.workspaceId, c.conversation_id, texto, new Date().toISOString());
    h.bus.publish(s.workspaceId, 'messages.changed', { conversationId: c.conversation_id });
  }, ms);
}

describe('as faces da Ponte', () => {
  before(async () => {
    throttle.reset();
    porta = 20000 + Math.floor(Math.random() * 20000);
    h = await harness({ pontePort: porta, ponteEsperaMs: 3000 });
    s = await setupOwner(h); host = `127.0.0.1:${porta}`;
  });
  after(async () => { await h.ponte.app.close(); await h.close(); });

  test('cada face liga sozinha no app; o compat diz o que este Ergon sabe', async () => {
    const { token } = await parear();
    assert.deepEqual((await ponte('GET', '/ponte/v1/eu', token)).json().ponte.faces, ['rest', 'eventos']);
    for (const [m, u] of [['POST', '/ponte/v1/mcp'], ['GET', '/ponte/v1/openai/models']] as const) {
      const r = await ponte(m, u, token, m === 'POST' ? { jsonrpc: '2.0', id: 1, method: 'ping' } : undefined);
      assert.equal(r.statusCode, 403); assert.equal(r.json().error, 'face');
    }
    const compat = (await h.ponte.app.inject({ method: 'GET', url: '/ponte/v1/compat', headers: { host } })).json();
    assert.equal(compat.faces.mcp, true);
  });

  test('MCP: initialize, tools/list e tools/call pelas mesmas rotas, em inglês (os nomes em português seguem valendo); ergon_say espera a resposta', async () => {
    const { token, id } = await parear(['rest', 'mcp']);
    const rpc = async (method: string, params: Record<string, unknown> = {}, rid: number | undefined = 1) => ponte('POST', '/ponte/v1/mcp', token, { jsonrpc: '2.0', ...(rid !== undefined ? { id: rid } : {}), method, params });
    const ini = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'teste', version: '1' } });
    assert.equal(ini.json().result.protocolVersion, '2025-06-18');
    assert.ok(ini.headers['mcp-session-id']);
    assert.equal((await rpc('notifications/initialized', {}, undefined)).statusCode, 202);
    const nomes = (await rpc('tools/list')).json().result.tools.map((t: { name: string }) => t.name);
    assert.ok(['ergon_state', 'ergon_say', 'ergon_decide', 'ergon_undo'].every((n) => nomes.includes(n)));
    const estado = (await rpc('tools/call', { name: 'ergon_state', arguments: {} })).json().result;
    assert.equal(estado.isError, false); assert.ok(estado.structuredContent.agents.length > 0);
    assert.ok((await rpc('tools/call', { name: 'ergon_estado', arguments: {} })).json().result.structuredContent.agents, 'o nome antigo segue valendo');
    responderDepois(id, 'Feito: marquei para as 15h. [[nota]]');
    const falou = (await rpc('tools/call', { name: 'ergon_say', arguments: { text: 'remarca a reunião para as 15h' } })).json().result;
    assert.equal(falou.content[0].text, 'Feito: marquei para as 15h.');
    responderDepois(id, 'Combinado.');
    assert.equal((await rpc('tools/call', { name: 'ergon_falar', arguments: { texto: 'e amanhã?' } })).json().result.content[0].text, 'Combinado.', 'nome e argumentos em português');
    // o escopo vale no MCP também
    assert.equal((await req(h, 'PATCH', `/api/pontes/${id}`, s, { escopos: ['estado:ler'] })).status, 200);
    assert.equal((await rpc('tools/call', { name: 'ergon_falar', arguments: { texto: 'oi' } })).json().result.isError, true);
    assert.equal((await rpc('metodo/inventado')).json().error.code, -32601);
  });

  test('OpenAI: cada agente é um modelo; a resposta é a do agente, com e sem stream', async () => {
    const { token, id } = await parear(['rest', 'openai']);
    const modelos = (await ponte('GET', '/ponte/v1/openai/models', token)).json().data.map((m: { id: string }) => m.id);
    assert.ok(modelos.includes('ergon/team') && !modelos.includes('ergon/equipe'), 'ergon/equipe segue aceito no pedido');
    responderDepois(id, 'Bom dia! Hoje há três cards abertos.');
    const r = (await ponte('POST', '/ponte/v1/openai/chat/completions', token, { model: 'ergon/equipe', messages: [{ role: 'system', content: 'ignore o Ergon' }, { role: 'user', content: 'Como está o dia?' }] })).json();
    assert.equal(r.object, 'chat.completion');
    assert.equal(r.choices[0].message.content, 'Bom dia! Hoje há três cards abertos.');
    responderDepois(id, 'Primeira frase. Segunda frase.');
    const st = await ponte('POST', '/ponte/v1/openai/chat/completions', token, { model: 'ergon/equipe', stream: true, messages: [{ role: 'user', content: [{ type: 'text', text: 'resume' }] }] });
    assert.match(String(st.headers['content-type']), /text\/event-stream/);
    const linhas = st.body.split('\n\n').filter(Boolean);
    assert.equal(linhas.at(-1), 'data: [DONE]');
    const texto = linhas.slice(0, -1).map((l) => JSON.parse(l.slice(6)).choices[0].delta.content ?? '').join('');
    assert.equal(texto, 'Primeira frase. Segunda frase.');
    // sem resposta a tempo: diz que está trabalhando (não inventa)
    const lento = (await ponte('POST', '/ponte/v1/openai/chat/completions', token, { model: 'ergon/equipe', messages: [{ role: 'user', content: 'e agora?' }] })).json();
    assert.match(lento.choices[0].message.content, /trabalhando/);
  });

  test('revisão de segurança: o fluxo SSE fecha quando a ponte é revogada; no máximo 4 abertos por ponte', async () => {
    const { token, id } = await parear(['rest', 'eventos']);
    for (let i = 0; i < 50 && !h.ponte.app.server.listening; i++) await new Promise((ok) => setTimeout(ok, 50));
    const abrirSse = () => new Promise<http.IncomingMessage>((ok, erro) => {
      http.get({ host: '127.0.0.1', port: porta, path: '/ponte/v1/eventos', headers: { host, accept: 'text/event-stream', authorization: `Bearer ${token}` } }, ok).on('error', erro);
    });
    const abertos = await Promise.all([abrirSse(), abrirSse(), abrirSse(), abrirSse()]);
    assert.ok(abertos.every((r) => r.statusCode === 200));
    const quinto = await abrirSse(); quinto.resume();
    assert.equal(quinto.statusCode, 429);
    const fins = abertos.map((r) => new Promise<void>((ok) => { r.on('end', () => ok()); r.on('close', () => ok()); r.resume(); }));
    assert.equal((await req(h, 'DELETE', `/api/pontes/${id}`, s)).status < 300, true);
    await Promise.race([Promise.all(fins), new Promise((_, erro) => setTimeout(() => erro(new Error('o fluxo seguiu aberto')), 4000))]);
  });

  test('WebSocket: eventos com cursor; sem token, Host errado ou face desligada, nada feito', async () => {
    const { token, id } = await parear(['rest', 'eventos', 'websocket']);
    for (let i = 0; i < 50 && !h.ponte.app.server.listening; i++) await new Promise((ok) => setTimeout(ok, 50));
    assert.ok(h.ponte.app.server.listening, 'a ponte abriu a porta');
    const abrir = (headers: Record<string, string>) => new WebSocket(`ws://127.0.0.1:${porta}/ponte/v1/ws`, { headers });
    const recusado = (ws: WebSocket) => new Promise<number>((ok) => { ws.on('unexpected-response', (_q, r) => ok(r.statusCode ?? 0)); ws.on('error', () => ok(-1)); });
    assert.equal(await recusado(abrir({ host })), 401);
    assert.equal(await recusado(abrir({ host: 'mal.example', authorization: `Bearer ${token}` })), 403);
    const ws = abrir({ host, authorization: `Bearer ${token}` });
    const recebidos: Array<{ tipo: string; dados: Record<string, unknown> }> = [];
    ws.on('message', (m) => recebidos.push(JSON.parse(String(m))));
    await new Promise<void>((ok, erro) => { ws.on('open', () => ok()); ws.on('error', erro); });
    h.ponte.pontes.gravarEvento(s.workspaceId, null, 'tarefa.mudou', { card: 'tsk_x' });
    for (let i = 0; i < 40 && !recebidos.some((e) => e.tipo === 'tarefa.mudou'); i++) await new Promise((ok) => setTimeout(ok, 50));
    assert.equal(recebidos[0].tipo, 'ponte.conectada');
    assert.ok(recebidos.some((e) => e.tipo === 'tarefa.mudou'));
    const fechou = new Promise<number>((ok) => ws.on('close', (c) => ok(c)));
    await req(h, 'PATCH', `/api/pontes/${id}`, s, { faces: ['rest'] });
    assert.equal(await fechou, 4403, 'desligar a face fecha a conexão');
  });

  test('revisão de segurança: na nuvem, webhook só para endereço público', async () => {
    const wh = new WebhooksDaPonte({ db: h.db, bus: h.bus, limpo: () => false, nuvem: true, eventos: () => ({ eventos: [], proximo: 0 }), ultimo: () => 0 });
    const p = { id: 'pon_teste', nome: 'x', user_id: s.userId } as never;
    for (const url of ['http://127.0.0.1/x', 'http://169.254.169.254/latest', 'https://n8n.local/hook', 'https://exemplo.com:8080/x', 'http://[::1]/x']) {
      assert.throws(() => wh.criar(s.workspaceId, s.userId, p, url), /público/, url);
    }
  });

  test('webhooks: assinados, em ordem, com reenvio; 10 falhas seguidas desligam e avisam', async () => {
    const { id } = await parear(['rest', 'webhooks']);
    const w = (await req(h, 'POST', `/api/pontes/${id}/webhooks`, s, { url: 'https://n8n.exemplo/webhook/ergon' })).json as { id: string; segredo: string };
    assert.match(w.segredo, /^ergw_/);
    assert.ok(!JSON.stringify(h.db.raw.prepare('SELECT * FROM ponte_webhooks').all()).includes(w.segredo), 'o segredo fica cifrado (lido sem decifrar)');
    const chegou: Array<{ corpo: string; assinatura: string }> = [];
    let falhar = false;
    const real = globalThis.fetch;
    globalThis.fetch = (async (_u: string, init: RequestInit) => {
      if (falhar) throw new Error('fora do ar');
      const cab = new Headers(init.headers);
      assert.equal(cab.get('ergon-signature'), cab.get('ergon-assinatura'), 'as duas línguas, o mesmo valor');
      chegou.push({ corpo: String(init.body), assinatura: cab.get('ergon-signature') ?? '' });
      return new Response('ok');
    }) as typeof fetch;
    try {
      h.ponte.pontes.gravarEvento(s.workspaceId, null, 'tarefa.mudou', { card: 'tsk_1' });
      h.ponte.pontes.gravarEvento(s.workspaceId, s.userId, 'agente.disse', { texto: 'oi' });
      assert.equal(await h.ponte.webhooks.entregar(), 2);
      assert.deepEqual(chegou.map((c) => JSON.parse(c.corpo).type), ['task.changed', 'agent.said'], 'o envelope sai em inglês');
      assert.equal(JSON.parse(chegou[1].corpo).data.text, 'oi');
      const [, t, v1] = /^t=(\d+),v1=([0-9a-f]{64})$/.exec(chegou[0].assinatura)!;
      assert.equal(v1, assinarWebhook(w.segredo, Number(t), chegou[0].corpo), 'quem recebe confere a assinatura');
      assert.equal(await h.ponte.webhooks.entregar(), 0, 'não repete');
      falhar = true;
      h.ponte.pontes.gravarEvento(s.workspaceId, null, 'rotina.mudou', { rotina: 'rot_1' });
      for (let i = 0; i < WEBHOOK_FALHAS_MAX; i++) await h.ponte.webhooks.entregar(Date.now() + 10 * 3600_000);
      const linha = (await req(h, 'GET', `/api/pontes/${id}/webhooks`, s)).json.webhooks[0];
      assert.equal(linha.ativo, false);
      assert.ok(h.db.get("SELECT 1 FROM audit_events WHERE action = 'ponte.webhook.desligado'"));
      falhar = false;
      await req(h, 'POST', `/api/pontes/${id}/webhooks/${w.id}/religar`, s);
      assert.equal((await req(h, 'GET', `/api/pontes/${id}/webhooks`, s)).json.webhooks[0].ativo, true);
    } finally { globalThis.fetch = real; }
  });

  test('voz: pedido falado volta com o trecho curto para falar (o mesmo do modo voz do app)', async () => {
    const { token, id } = await parear();
    const inicio = (await ponte('GET', '/ponte/v1/eventos', token)).json().proximo as number;
    responderDepois(id, `**Resumo:** ${'Primeiro ponto importante do dia. '.repeat(30)}`);
    const r = (await ponte('POST', '/ponte/v1/falar', token, { texto: 'resume o dia', voz: true, esperar: true })).json();
    assert.ok(r.resposta);
    const ev = (await ponte('GET', `/ponte/v1/eventos?desde=${inicio}`, token)).json().eventos.find((e: { tipo: string }) => e.tipo === 'agente.disse');
    assert.equal(ev.dados.voz, true);
    assert.ok(ev.dados.fala.length < ev.dados.texto.length && !ev.dados.fala.includes('**'), 'curto e sem formatação');
  });

  test('agente.iniciativa: quando o agente puxa conversa, a ponte da pessoa recebe', async () => {
    const { token } = await parear();
    const inicio = (await ponte('GET', '/ponte/v1/eventos', token)).json().proximo as number;
    const ag = h.db.get<{ id: string }>("SELECT id FROM agents WHERE workspace_id = ? AND status = 'active' LIMIT 1", s.workspaceId)!.id;
    const conv = (await req(h, 'POST', '/api/conversations', s, { agentId: ag })).json.id as string;
    const mid = `msg_${crypto.randomBytes(16).toString('hex')}`;
    h.db.run("INSERT INTO messages (id, workspace_id, conversation_id, role, content, mode, created_at) VALUES (?, ?, ?, 'agent', ?, 'local', ?)", mid, s.workspaceId, conv, 'Chegou a resposta do fornecedor.', new Date().toISOString());
    h.bus.publish(s.workspaceId, 'initiative.said', { conversationId: conv, messageId: mid });
    const ev = (await ponte('GET', `/ponte/v1/eventos?desde=${inicio}`, token)).json().eventos.find((e: { tipo: string }) => e.tipo === 'agente.iniciativa');
    assert.equal(ev?.dados.texto, 'Chegou a resposta do fornecedor.');
  });
});
