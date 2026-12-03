/**
 * rc.51 (simbiose §4): Ajuda › Falar com o suporte e Meus chamados. O app repassa ao World com a sessão do aparelho; o
 * direito (plano) é do World; os dados técnicos só vão se a pessoa marcar, e são os mesmos do relato.
 */
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { FakeWorld } from './fake-world.ts';
import { harness, req, setupOwner, type Harness, type Session } from './helpers.ts';

describe('suporte pelo Ergon World', () => {
  let world: FakeWorld; let pc: Harness; let ana: Session;
  before(async () => {
    world = await new FakeWorld().start(); process.env.ERGON_WORLD_URL = world.url;
    pc = await harness(); ana = await setupOwner(pc, 'ana', 'senha-da-ana-123');
  });
  after(async () => { process.env.ERGON_WORLD_URL = ''; await pc?.close(); await world.stop(); });

  test('sem World ligado: indisponível, nada sai do aparelho', async () => {
    assert.deepEqual((await req(pc, 'GET', '/api/suporte/chamados', ana)).json, { disponivel: false, chamados: [] });
    assert.equal((await req(pc, 'POST', '/api/suporte/chamados', ana, { assunto: 'Não sincroniza', texto: 'Desde ontem não sincroniza.' })).status, 409);
  });

  test('com plano: abrir, conversar, fechar; os dados técnicos só com a marca', async () => {
    assert.equal((await req(pc, 'POST', '/api/world/connect', ana, { mode: 'signup', email: 'ana@exemplo.test', password: 'senha-do-world-123', displayName: 'Ana' })).status, 200);
    const sws = (await req(pc, 'POST', '/api/world/bind', ana, {})).json.syncWorkspaceId as string;
    const sem = await req(pc, 'POST', '/api/suporte/chamados', ana, { assunto: 'Não sincroniza', texto: 'Desde ontem não sincroniza.' });
    assert.equal(sem.status, 403); assert.equal(sem.json.error, 'suporte_sem_plano');
    world.activate(sws, 'world_pro');
    const r = await req(pc, 'POST', '/api/suporte/chamados', ana, { assunto: 'Não sincroniza', texto: 'Desde ontem não sincroniza.', dadosTecnicos: true });
    assert.equal(r.status, 200, JSON.stringify(r.json));
    const id = r.json.chamado.id as string;
    const diag = world.chamados.get(id)!.diagnostico as Record<string, unknown>;
    assert.deepEqual(Object.keys(diag).sort(), ['build', 'idioma', 'modoLimpo', 'pontesAtivas', 'versaoMotor']);
    assert.equal((await req(pc, 'GET', '/api/suporte/dados-tecnicos', ana)).json.build, diag.build, 'a prévia é o que vai');
    const r2 = await req(pc, 'POST', '/api/suporte/chamados', ana, { assunto: 'Outra coisa', texto: 'Sem os dados técnicos desta vez.' });
    assert.equal(world.chamados.get(r2.json.chamado.id)!.diagnostico, null);
    assert.equal((await req(pc, 'GET', '/api/suporte/chamados', ana)).json.chamados.length, 2);
    assert.equal((await req(pc, 'POST', `/api/suporte/chamados/${id}/mensagens`, ana, { texto: 'Mais um detalhe.' })).json.mensagens.length, 2);
    assert.equal((await req(pc, 'POST', `/api/suporte/chamados/${id}/fechar`, ana)).json.chamado.estado, 'fechado');
    assert.equal((await req(pc, 'GET', '/api/suporte/chamados/nao-e-id', ana)).status, 404);
  });
});
