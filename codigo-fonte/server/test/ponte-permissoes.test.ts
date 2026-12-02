/**
 * rc.51 (simbiose, onda 2, frente C): as permissões pela ponte. PIN digitado por desafio (o PIN nunca trafega; 5 erros
 * trancam o grau máximo daquela ponte), "Sem PIN" só com a senha e a frase no app, o nível da ponte como tabela
 * (nivel-aprovacoes.ts), o freio "Ergon, bloquear sistema" (trava só a pessoa; entrar no app com a senha desbloqueia) e a
 * gestão da segurança fora do alcance de ponte e agente.
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { after, before, describe, test } from 'node:test';
import { recordProposals } from '../src/services/proposals.ts';
import { throttle } from '../src/security/factors.ts';
import { derivarChaveDoPin, provaDoPin } from '../src/services/ponte/pin.ts';
import { TABELA_DA_PONTE, efeitoDaPonte } from '../src/services/nivel-aprovacoes.ts';
import { CanaisExternos } from '../src/services/canais/externo.ts';
import { MENSAGENS } from '../src/lib/i18n.ts';
import { harness, loginAs, req, setupOwner, type Harness, type Session } from './helpers.ts';

const SENHA = 'senha-local-123';
let h: Harness; let s: Session; let host: string;
const ponte = (metodo: 'GET' | 'POST', url: string, token: string, corpo?: unknown) =>
  h.ponte.app.inject({ method: metodo, url, payload: corpo === undefined ? undefined : JSON.stringify(corpo),
    headers: { host, authorization: `Bearer ${token}`, ...(corpo !== undefined ? { 'content-type': 'application/json' } : {}) } });
async function parear(teclado = true): Promise<{ token: string; id: string }> {
  const c = (await req(h, 'POST', '/api/pontes/codigo', s)).json;
  const r = await h.ponte.app.inject({ method: 'POST', url: '/ponte/v1/parear', headers: { host, 'content-type': 'application/json' }, payload: JSON.stringify({ codigo: c.codigo, nome: teclado ? 'Jogo' : 'Carro', tipo: teclado ? 'jogo' : 'veiculo', teclado }) });
  assert.equal(r.statusCode, 200, r.body);
  return { token: r.json().token, id: r.json().ponte.id };
}
function pagamento(): string {
  recordProposals(h.db, h.bus, s.workspaceId, { conversationId: null, runId: null }, [{ kind: 'aprovacao', pedido: `r${crypto.randomUUID()}`, agente: 'Hipátia', comando: '{"valor":120}', descricao: '', resumo: 'Hipátia pede um pagamento.', envio: true, grau: 'pagamento' }]);
  return h.db.get<{ id: string }>("SELECT id FROM agent_proposals WHERE kind = 'aprovacao' AND status = 'proposed' ORDER BY created_at DESC, rowid DESC LIMIT 1")!.id;
}
async function provar(token: string, pin: string) {
  const d = (await ponte('GET', '/ponte/v1/pin/desafio', token)).json() as { desafio: string; sal: string };
  return { desafio: d.desafio, prova: provaDoPin(derivarChaveDoPin(pin, Buffer.from(d.sal, 'base64')), d.desafio) };
}

describe('permissões pela ponte', () => {
  before(async () => { throttle.reset(); h = await harness(); s = await setupOwner(h); host = `127.0.0.1:${h.cfg.pontePort}`; });
  after(async () => { await h.ponte.app.close(); await h.close(); });

  test('PIN digitado: desafio e prova (o PIN não trafega nem fica guardado); 5 erros trancam; destrancar no app', async () => {
    const { token, id } = await parear();
    assert.equal((await ponte('GET', '/ponte/v1/pin/desafio', token)).json().error, 'sem_pin_definido');
    assert.equal((await req(h, 'PUT', '/api/seguranca/pin', s, { pin: '482915', senha: 'errada' })).status, 403, 'pede a senha');
    assert.equal((await req(h, 'PUT', '/api/seguranca/pin', s, { pin: '1234', senha: SENHA })).status, 400, 'PIN óbvio');
    assert.equal((await req(h, 'PUT', '/api/seguranca/pin', s, { pin: '482915', senha: SENHA })).status, 200);
    assert.ok(!JSON.stringify(h.db.all('SELECT * FROM ponte_pin')).includes('482915'));

    const c1 = pagamento();
    assert.equal((await ponte('POST', `/ponte/v1/cartoes/${c1}/decidir`, token, { decisao: 'aprovar' })).json().error, 'precisa_pin');
    const r = await ponte('POST', `/ponte/v1/cartoes/${c1}/decidir`, token, { decisao: 'aprovar', pin: await provar(token, '482915') });
    assert.notEqual(r.json().error, 'precisa_pin', r.body);
    assert.notEqual(r.statusCode, 403, r.body);
    const prova = await provar(token, '482915');
    await ponte('POST', `/ponte/v1/cartoes/${pagamento()}/decidir`, token, { decisao: 'aprovar', pin: prova });
    assert.equal((await ponte('POST', `/ponte/v1/cartoes/${pagamento()}/decidir`, token, { decisao: 'aprovar', pin: prova })).json().error, 'precisa_pin', 'desafio de uso único');

    const c2 = pagamento();
    for (let i = 1; i <= 4; i++) assert.equal((await ponte('POST', `/ponte/v1/cartoes/${c2}/decidir`, token, { decisao: 'aprovar', pin: await provar(token, '000001') })).json().error, 'pin_errado');
    assert.equal((await ponte('POST', `/ponte/v1/cartoes/${c2}/decidir`, token, { decisao: 'aprovar', pin: await provar(token, '000001') })).statusCode, 423, 'o 5º tranca');
    assert.equal((await ponte('GET', '/ponte/v1/pin/desafio', token)).statusCode, 423);
    assert.equal(h.db.get<{ status: string }>('SELECT status FROM agent_proposals WHERE id = ?', c2)!.status, 'proposed');
    const reg = JSON.stringify(h.db.all('SELECT * FROM ponte_registro')) + JSON.stringify(h.db.all('SELECT * FROM audit_events'));
    assert.ok(!reg.includes('482915') && !reg.includes('000001'), 'o PIN não vai a registro nenhum');
    assert.equal((await req(h, 'POST', `/api/pontes/${id}/destrancar`, s)).status, 200);
    assert.notEqual((await ponte('POST', `/ponte/v1/cartoes/${c2}/decidir`, token, { decisao: 'aprovar', pin: await provar(token, '482915') })).statusCode, 423);
  });

  test('revisão de segurança: id com "?" ou "../" não pula o PIN nem sai da lista de rotas', async () => {
    const { token } = await parear();
    const c = pagamento();
    for (const id of [`${c}%3F`, `${c}%23`, `x%2F..%2F${c.slice(4)}`]) {
      const r = await ponte('POST', `/ponte/v1/cartoes/${id}/decidir`, token, { decisao: 'aprovar' });
      assert.equal(r.statusCode, 400, `${id}: ${r.body}`);
    }
    assert.equal(h.db.get<{ status: string }>('SELECT status FROM agent_proposals WHERE id = ?', c)!.status, 'proposed', 'o pagamento não saiu');
    assert.equal((await ponte('POST', '/ponte/v1/rotinas/x%2F..%2F..%2Fworld%2Funlink%23/rodar', token, {})).statusCode, 400);
    assert.equal((await ponte('POST', '/ponte/v1/cards/tsk_abcdefgh%2F..%2F..%2Fagents%2Fagt_x%2Fdeactivate/comentarios', token, { texto: 'x' })).statusCode, 400);
  });

  test('"Sem PIN": a ponte sem teclado nasce assim, mas só vale depois da senha e da frase no app', async () => {
    const { token, id } = await parear(false);
    const c = pagamento();
    assert.equal((await ponte('POST', `/ponte/v1/cartoes/${c}/decidir`, token, { decisao: 'aprovar' })).json().error, 'confirmar_sem_pin');
    assert.equal((await req(h, 'POST', `/api/pontes/${id}/grau`, s, { grau: 'sem_pin', senha: SENHA, frase: 'sim' })).status, 400, 'a frase');
    assert.equal((await req(h, 'POST', `/api/pontes/${id}/grau`, s, { grau: 'sem_pin', senha: 'errada', frase: 'SEM PIN' })).status, 403, 'a senha');
    assert.equal((await req(h, 'POST', `/api/pontes/${id}/grau`, s, { grau: 'sem_pin', senha: SENHA, frase: 'sem pin' })).status, 200);
    const r = await ponte('POST', `/ponte/v1/cartoes/${c}/decidir`, token, { decisao: 'aprovar' });
    assert.ok(!['precisa_pin', 'confirmar_sem_pin'].includes(r.json().error), r.body);
    // a pessoa troca para o PIN quando quiser (sem senha: é mais seguro)
    assert.equal((await req(h, 'POST', `/api/pontes/${id}/grau`, s, { grau: 'pin' })).status, 200);
    assert.equal((await ponte('POST', `/ponte/v1/cartoes/${pagamento()}/decidir`, token, { decisao: 'aprovar' })).json().error, 'precisa_pin');
  });

  test('o nível da ponte é uma tabela: uma linha, um efeito (a empresa sempre por cima)', () => {
    assert.deepEqual(efeitoDaPonte('equilibrado', false, false, null), { nivel: 'equilibrado', liberarTudo: false, grauSoComPedido: false });
    assert.deepEqual(efeitoDaPonte('restrito', false, false, { nivel: 'total', grau_maximo: 'pin' }), { nivel: 'livre', liberarTudo: true, grauSoComPedido: false });
    assert.deepEqual(efeitoDaPonte('livre', false, false, { nivel: 'total', grau_maximo: 'sem_pin' }), { nivel: 'livre', liberarTudo: true, grauSoComPedido: true });
    assert.deepEqual(efeitoDaPonte('livre', false, true, { nivel: 'total', grau_maximo: 'sem_pin' }).liberarTudo, false, 'proibido pelo admin');
    assert.deepEqual(efeitoDaPonte('livre', true, false, { nivel: 'livre', grau_maximo: 'sem_pin' }), { nivel: 'livre', liberarTudo: true, grauSoComPedido: false });
    assert.deepEqual(efeitoDaPonte('livre', true, false, { nivel: 'restrito', grau_maximo: 'sem_pin' }), { nivel: 'restrito', liberarTudo: false, grauSoComPedido: false });
    assert.deepEqual(Object.keys(TABELA_DA_PONTE).sort(), ['livre', 'restrito', 'total']);
  });

  test('a gestão da segurança não passa por agente (bilhete da gestão) nem pela ponte', async () => {
    const { token } = await parear();
    for (const [m, u] of [['PUT', '/api/seguranca/pin'], ['POST', '/api/seguranca/comandos'], ['POST', '/api/seguranca/bloquear'], ['GET', '/api/seguranca/pontes']] as const) {
      assert.equal((await req(h, m, u, s, { pin: '482915', senha: SENHA, frase: 'Jarvis protocolo zero' }, { 'x-ergon-gestao': 'qualquer' })).status >= 400, true, u);
      assert.equal((await ponte(m === 'GET' ? 'GET' : 'POST', u, token)).statusCode, 404, u);
    }
  });

  test('"Ergon, bloquear sistema" pela ponte: trava só a pessoa; entrar no app com a senha desbloqueia', async () => {
    const { token } = await parear();
    const r = (await ponte('POST', '/ponte/v1/falar', token, { texto: 'Aristótelis, bloqueia o sistema' })).json();
    assert.equal(r.bloqueado, true);
    assert.equal((await req(h, 'GET', '/api/me', s)).status, 401, 'as sessões caíram');
    assert.equal((await ponte('GET', '/ponte/v1/eu', token)).statusCode, 423, 'a ponte para');
    assert.ok(h.db.get("SELECT 1 FROM audit_events WHERE action = 'seguranca.bloquear'"));
    s = await loginAs(h, 'alexandre', SENHA);
    assert.equal((await ponte('GET', '/ponte/v1/eu', token)).statusCode, 200, 'desbloqueado');
    // a pergunta não bloqueia; o comando próprio, sim; e pelo app também
    assert.ok(!(await ponte('POST', '/ponte/v1/falar', token, { texto: 'como faço para bloquear o sistema?' })).json().bloqueado);
    assert.equal((await req(h, 'POST', '/api/seguranca/comandos', s, { frase: 'Jarvis, protocolo zero' })).status, 200);
    assert.equal((await ponte('POST', '/ponte/v1/falar', token, { texto: 'jarvis protocolo zero' })).json().bloqueado, true);
    s = await loginAs(h, 'alexandre', SENHA);
    const coord = h.db.get<{ id: string }>('SELECT id FROM agents WHERE workspace_id = ? AND coordinator = 1', s.workspaceId)!.id;
    const conv = (await req(h, 'POST', '/api/conversations', s, { agentId: coord })).json;
    assert.equal((await req(h, 'POST', `/api/conversations/${conv.id}/messages`, s, { text: 'Ergon, bloquear sistema', clientRequestId: `m-${crypto.randomUUID()}` })).json.bloqueado, true);
    assert.equal((await req(h, 'GET', '/api/me', s)).status, 401);
    s = await loginAs(h, 'alexandre', SENHA);
    // pelo canal (Telegram, Discord, WhatsApp): o mesmo freio, antes de qualquer agente; bloqueado, nada passa
    const ext = new CanaisExternos({ db: h.db, bus: h.bus });
    const pedir = (text: string) => ext.externalRequest({ channel: 'telegram', workspaceId: s.workspaceId, memberId: s.userId, text, conversationId: null } as never) as { ok: boolean; motivo?: string; resposta?: string };
    const b1 = pedir('Ergon, bloquear sistema');
    assert.deepEqual([b1.ok, b1.motivo, b1.resposta], [false, 'bloqueado', MENSAGENS['canal.bloqueou']['pt-BR']]);
    assert.equal(pedir('resume meu dia').resposta, MENSAGENS['canal.bloqueado']['pt-BR']);
    s = await loginAs(h, 'alexandre', SENHA);
    assert.notEqual(pedir('resume meu dia').motivo, 'bloqueado');
    // texto de terceiros nunca bloqueia ninguém
    assert.ok(!(await ponte('POST', '/ponte/v1/falar', token, { texto: 'Ergon, bloquear sistema', origem: 'terceiro' })).json().bloqueado);
  });
});
