/**
 * rc.51 (decisão do fundador de 03/12): tudo o que a comunidade toca na Ponte sai em inglês por padrão (`/bridge/v1`),
 * e o português continua funcionando (`/ponte/v1`). Por dentro nada muda: a tradução é só na borda, e o conteúdo da
 * pessoa (mensagens, títulos) nunca é traduzido.
 */
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { throttle } from '../src/security/factors.ts';
import { caminhoEmPortugues, paraIngles, paraPortugues } from '../src/services/ponte/ingles.ts';
import { harness, req, setupOwner, type Harness, type Session } from './helpers.ts';

let h: Harness; let s: Session; let host: string;
const na = (metodo: 'GET' | 'POST' | 'PUT', url: string, token?: string, corpo?: unknown, extra: Record<string, string> = {}) =>
  h.ponte.app.inject({ method: metodo, url, payload: corpo === undefined ? undefined : JSON.stringify(corpo),
    headers: { host, ...(token ? { authorization: `Bearer ${token}` } : {}), ...(corpo !== undefined ? { 'content-type': 'application/json' } : {}), ...extra } });

describe('a Ponte em inglês (o português segue valendo)', () => {
  before(async () => { throttle.reset(); h = await harness(); s = await setupOwner(h); host = `127.0.0.1:${h.cfg.pontePort}`; });
  after(async () => { await h.ponte.app.close(); await h.close(); });

  test('os caminhos: cada trecho inglês vira o português; ids e o resto ficam', () => {
    assert.equal(caminhoEmPortugues('/bridge/v1/approvals/crt_abcdefgh/decide?since=3').url, '/ponte/v1/cartoes/crt_abcdefgh/decidir?since=3');
    assert.equal(caminhoEmPortugues('/bridge/v1/body/calls/pch_abcdefgh').url, '/ponte/v1/corpo/chamadas/pch_abcdefgh');
    assert.deepEqual(caminhoEmPortugues('/ponte/v1/estado'), { url: '/ponte/v1/estado', ingles: false });
    assert.deepEqual(caminhoEmPortugues('/api/bridge/v1/state'), { url: '/api/bridge/v1/state', ingles: false }, 'só a Ponte');
  });

  test('o conteúdo nunca é traduzido; o que a ponte declara (JSON Schema, resultado) passa como veio', () => {
    const fora = paraIngles({ tipo: 'tarefa', titulo: 'estado', texto: 'agente.disse', argumentos: { tipo: 'jogo', texto: 'x' } }) as Record<string, unknown>;
    assert.deepEqual(fora, { type: 'task', title: 'estado', text: 'agente.disse', arguments: { tipo: 'jogo', texto: 'x' } });
    const dentro = paraPortugues({ tools: [{ name: 'abrir', parameters: { type: 'object', properties: { text: { type: 'string' } } }, class: 'read' }] }) as { ferramentas: Array<Record<string, unknown>> };
    assert.deepEqual(dentro.ferramentas[0], { nome: 'abrir', parametros: { type: 'object', properties: { text: { type: 'string' } } }, classe: 'leitura' });
    assert.deepEqual(paraPortugues({ type: 'robot' }, { tipoDaPonte: true }), { tipo: 'robo' });
    assert.deepEqual(paraPortugues({ type: 'robot' }), { tipo: 'robot' }, 'fora do pareamento, o tipo é livre (o evento do corpo)');
    assert.deepEqual(paraPortugues({ texto: 'pt', text: 'en' }), { texto: 'pt' }, 'as duas línguas no mesmo pedido: vale a portuguesa');
  });

  test('do pareamento aos eventos, em inglês; o mesmo token fala português', async () => {
    const c = (await req(h, 'POST', '/api/pontes/codigo', s)).json;
    const par = await na('POST', '/bridge/v1/pair', undefined, { code: c.codigo, name: 'Village', type: 'game', keyboard: true });
    assert.equal(par.statusCode, 200, par.body);
    const { token, bridge } = par.json();
    assert.equal(bridge.type, 'game'); assert.equal(bridge.critical_auth, 'pin'); assert.equal(bridge.level, 'full');
    assert.ok(bridge.scopes.includes('state:read') && bridge.faces.includes('events'));

    const compat = (await na('GET', '/bridge/v1/compat')).json();
    assert.equal(compat.api, 'bridge'); assert.equal(compat.version, 1); assert.equal(compat.faces.events, true); assert.ok(compat.features.includes('say'));

    const me = (await na('GET', '/bridge/v1/me', token)).json();
    assert.equal(me.bridge.name, 'Village'); assert.ok(me.person.name);
    const pt = (await na('GET', '/ponte/v1/eu', token)).json();
    assert.equal(pt.ponte.tipo, 'jogo', 'o português segue respondendo em português');

    const st = (await na('GET', '/bridge/v1/state', token)).json();
    assert.ok(Array.isArray(st.agents) && st.agents.length > 0);
    assert.ok(['idle', 'working', 'waiting_for_you', 'away', 'embodied'].includes(st.agents[0].state));
    assert.ok(Array.isArray(st.board.cards) && Array.isArray(st.waiting_for_you));
    assert.equal(st.city.buildings[0].meaning, 'team work (where the agents work)');

    const ini = (await na('GET', '/bridge/v1/events', token)).json().next;
    const card = await na('POST', '/bridge/v1/cards', token, { title: 'Comprar café' });
    assert.equal(card.statusCode, 200, card.body);
    const evs = (await na('GET', `/bridge/v1/events?since=${ini}&limit=50`, token)).json();
    const mudou = evs.events.find((e: { type: string }) => e.type === 'task.changed');
    assert.ok(mudou && typeof mudou.data === 'object' && mudou.at, JSON.stringify(evs));
    const ptEvs = (await na('GET', `/ponte/v1/eventos?desde=${ini}`, token)).json();
    assert.ok(ptEvs.eventos.some((e: { tipo: string }) => e.tipo === 'tarefa.mudou'));

    // pedido misturado (campo inglês pelo caminho português) também vale
    assert.equal((await na('POST', '/ponte/v1/cards', token, { title: 'Ligar para o banco' })).statusCode, 200);
  });

  test('os erros em inglês: código e mensagem; valor fora da lista é recusado', async () => {
    const semToken = (await na('GET', '/bridge/v1/state')).json();
    assert.equal(semToken.error, 'token'); assert.match(semToken.message, /Send the bridge token/);
    const c = (await req(h, 'POST', '/api/pontes/codigo', s)).json;
    const { token } = (await na('POST', '/bridge/v1/pair', undefined, { code: c.codigo, name: 'Robo', type: 'robot', keyboard: true })).json();
    assert.equal((await req(h, 'PATCH', `/api/pontes/${(await na('GET', '/bridge/v1/me', token)).json().bridge.id}`, s, { escopos: ['estado:ler'] })).status, 200);
    const escopo = (await na('POST', '/bridge/v1/say', token, { text: 'oi' })).json();
    assert.deepEqual(escopo, { error: 'scope', message: 'This bridge does not have the "conversation" scope. The person who paired it changes that in Ergon (Connections › Bridges).' });
    assert.equal((await na('POST', '/ponte/v1/falar', token, { texto: 'oi' })).json().error, 'escopo', 'o português segue em português');
    assert.equal((await na('POST', '/bridge/v1/pair', undefined, { code: 'XXXXXXXX', name: 'x', type: 'spaceship' })).json().error, 'validation');
    const codigo = (await na('POST', '/bridge/v1/pair', undefined, { code: 'XXXXXXXX', name: 'x', type: 'game' })).json();
    assert.deepEqual(codigo, { error: 'code', message: 'Invalid or expired code: generate another one in Ergon (Connections › Bridges).' });
  });
});
