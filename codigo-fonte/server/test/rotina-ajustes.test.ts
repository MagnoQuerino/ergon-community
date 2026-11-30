/**
 * rc.50, item 10: os ajustes de uma rotina em lista, sem o teto de 600 caracteres (o caso de 23/11: o Hesíodo tentou
 * quatro vezes ajustar a rotina "Teams + e-mail → tarefas" e a rota recusava, porque o ajuste novo tinha de caber junto
 * com todos os anteriores num campo de 600). Até 4.000 por ajuste, sem teto para a soma; o modelo recebe só a lista
 * atual; o histórico fica nas versões.
 */
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { AJUSTE_MAX, AjusteGrande, ajustesDe, mudarAjustes, textoDosAjustes } from '../src/services/rotina-ajustes.ts';
import { routineProposalsFrom } from '../src/services/routine-proposals.ts';
import { throttle } from '../src/security/factors.ts';
import { harness, req, setupOwner, type Harness, type Session } from './helpers.ts';

describe('lista de ajustes (puro)', () => {
  test('acrescentar, editar, remover e substituir; o mesmo texto não duplica', () => {
    let l = mudarAjustes([], { acrescentar: ['Tarefa só no Planner', 'Ignore marketing'] });
    assert.equal(l.length, 2);
    l = mudarAjustes(l, { acrescentar: ['Ignore marketing'] });
    assert.equal(l.length, 2, 'repetido não entra');
    l = mudarAjustes(l, { editar: [{ id: l[1].id, texto: 'Ignore marketing e newsletters' }], remover: [l[0].id] });
    assert.deepEqual(l.map((a) => a.texto), ['Ignore marketing e newsletters']);
    l = mudarAjustes(l, { substituir: ['A', 'B'] });
    assert.deepEqual(l.map((a) => a.texto), ['A', 'B']);
    assert.match(l[0].id, /^aj_[0-9a-f]{32}$/);
  });
  test('um ajuste acima de 4.000 é recusado com o tamanho; nunca é cortado em silêncio', () => {
    assert.throws(() => mudarAjustes([], { acrescentar: ['x'.repeat(AJUSTE_MAX + 1)] }), (e: unknown) => e instanceof AjusteGrande && e.tamanho === AJUSTE_MAX + 1);
    assert.equal(mudarAjustes([], { acrescentar: ['x'.repeat(AJUSTE_MAX)] })[0].texto.length, AJUSTE_MAX);
  });
  test('rotina de antes (só o texto) vira um item; o texto ao modelo sai da lista', () => {
    assert.deepEqual(ajustesDe({ extra: 'regra antiga' }).map((a) => a.texto), ['regra antiga']);
    assert.deepEqual(ajustesDe({ extra: '' }), []);
    assert.equal(textoDosAjustes(mudarAjustes([], { acrescentar: ['só um'] })), 'só um');
    assert.equal(textoDosAjustes(mudarAjustes([], { acrescentar: ['um', 'dois\ncom linha'] })), '- um\n- dois\n  com linha');
  });
});

describe('ajustes pela tela e pela coordenação', () => {
  let h: Harness; let s: Session;
  before(async () => { throttle.reset(); h = await harness(); s = await setupOwner(h, 'alexandre', 'senha-local-123'); });
  after(async () => { await h.close(); });

  test('vinte ajustes de 3.000 caracteres gravam; o de 4.001 é recusado com o motivo; o modelo recebe só a lista atual', async () => {
    const r = (await req(h, 'POST', '/api/routines', s, { template: 'briefing-diario', extra: 'Regra inicial' })).json;
    assert.deepEqual(r.config.ajustes.map((a: { texto: string }) => a.texto), ['Regra inicial']);
    for (let i = 0; i < 20; i++) {
      const p = await req(h, 'PATCH', `/api/routines/${r.id}`, s, { ajustes: { acrescentar: [`Regra ${i}: ${'detalhe '.repeat(370)}`] } });
      assert.equal(p.status, 200, JSON.stringify(p.json));
    }
    const v = (await req(h, 'GET', '/api/routines', s)).json.find((x: { id: string }) => x.id === r.id);
    assert.equal(v.config.ajustes.length, 21);
    assert.ok(v.config.extra.length > 55_000, 'a soma não tem teto (antes: 600)');
    const grande = await req(h, 'PATCH', `/api/routines/${r.id}`, s, { ajustes: { acrescentar: ['x'.repeat(AJUSTE_MAX + 1)] } });
    assert.equal(grande.status, 400);
    assert.match(grande.json.message, /"ajustes › acrescentar › item 1" tem 4001 caracteres; o máximo é 4000/);
    // tirar um item: ele some do texto do modelo; a versão anterior guarda o histórico
    const inicial = v.config.ajustes[0];
    await req(h, 'PATCH', `/api/routines/${r.id}`, s, { ajustes: { remover: [inicial.id] } });
    const depois = (await req(h, 'GET', '/api/routines', s)).json.find((x: { id: string }) => x.id === r.id);
    assert.ok(!depois.config.extra.includes('Regra inicial'), 'o modelo não recebe o que saiu');
    const versoes = (await req(h, 'GET', `/api/routines/${r.id}/versions`, s)).json;
    assert.ok(versoes.length >= 22, 'cada mudança é uma versão');
    // restaurar a versão 1 devolve a lista daquela versão
    await req(h, 'POST', `/api/routines/${r.id}/restore`, s, { version: 1 });
    const volta = (await req(h, 'GET', '/api/routines', s)).json.find((x: { id: string }) => x.id === r.id);
    assert.deepEqual(volta.config.ajustes.map((a: { texto: string }) => a.texto), ['Regra inicial']);
    assert.equal(volta.config.extra, 'Regra inicial');
  });

  test('"extra" sozinho (a tela de antes) ainda funciona e troca a lista; até 4.000', async () => {
    const r = (await req(h, 'POST', '/api/routines', s, { template: 'radar-noticias' })).json;
    assert.equal((await req(h, 'PATCH', `/api/routines/${r.id}`, s, { extra: 'y'.repeat(3500) })).status, 200);
    const v = (await req(h, 'GET', '/api/routines', s)).json.find((x: { id: string }) => x.id === r.id);
    assert.equal(v.config.ajustes.length, 1); assert.equal(v.config.extra.length, 3500);
  });

  test('o ajuste pedido pela coordenação entra na lista (não apaga os anteriores); substituir="sim" troca', async () => {
    const r = (await req(h, 'POST', '/api/routines', s, { template: 'briefing-diario', extra: 'Tarefa só no Planner' })).json;
    const nome = r.name as string;
    const [p] = routineProposalsFrom(h.db, s.workspaceId, `[[ajustar-rotina rotina="${nome}" ajuste="Pagamento, boleto ou Pix nunca viram tarefa: só avise"]]`, 'chat');
    assert.equal(p.kind, 'routine_edit');
    assert.deepEqual(p.kind === 'routine_edit' && p.changes.ajustes, { acrescentar: ['Pagamento, boleto ou Pix nunca viram tarefa: só avise'] });
    const [t] = routineProposalsFrom(h.db, s.workspaceId, `[[ajustar-rotina rotina="${nome}" ajuste="Só isto" substituir="sim"]]`, 'chat');
    assert.deepEqual(t.kind === 'routine_edit' && t.changes.ajustes, { substituir: ['Só isto'] });
  });
});

describe('ajustes na sincronia entre aparelhos', () => {
  test('a lista viaja: 80 ajustes de 3.000 caracteres passam no esqueleto da sincronia; ajuste inválido é recusado', async () => {
    const { exportBlueprint } = await import('../src/services/blueprint.ts');
    const { validateBlueprint } = await import('../../shared/blueprint.ts');
    const h = await harness();
    const a = await setupOwner(h);
    const r = (await req(h, 'POST', '/api/routines', a, { template: 'supervisor-projetos' })).json;
    for (let i = 0; i < 4; i++) {
      await req(h, 'PATCH', `/api/routines/${r.id}`, a, { ajustes: { acrescentar: Array.from({ length: 20 }, (_, j) => `Regra ${i}-${j}: ${'x'.repeat(3000)}`) } });
    }
    const bp = exportBlueprint(h.db, h.routines, a.workspaceId, { sync: true });
    const v = validateBlueprint(bp, { sync: true });
    assert.equal(v.ok, true, JSON.stringify(!v.ok && v.errors.slice(0, 3)));
    const cfg = (bp.sync!.routines[0] as unknown as { config: { ajustes: unknown[] } }).config;
    assert.equal(cfg.ajustes.length, 80);
    (cfg.ajustes[0] as { texto: string }).texto = 'y'.repeat(4001);
    assert.equal(validateBlueprint(bp, { sync: true }).ok, false);
    await h.close();
  });
});
