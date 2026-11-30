/**
 * rc.50, item 8: Ctrl+Z desfaz ações do Ergon. A pilha é por pessoa e por 24 h; desfazer roda a mesma rota com o "antes"
 * (as mesmas validações); refazer, com o "depois"; uma ação nova apaga o refazer; o que um agente fez a pedido da pessoa
 * pela gestão também entra; o que não tem volta (e-mail enviado) nem entra.
 */
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { throttle } from '../src/security/factors.ts';
import { harness, req, setupOwner, type Harness, type Session } from './helpers.ts';

describe('desfazer e refazer', () => {
  let h: Harness; let s: Session;
  before(async () => { throttle.reset(); h = await harness(); s = await setupOwner(h); });
  after(async () => { await h.close(); });
  const titulo = (id: string) => h.db.get<{ title: string }>('SELECT title FROM tasks WHERE id = ?', id)!.title;

  test('mudar o nome de um card: Ctrl+Z volta, Ctrl+Shift+Z refaz; nada mais na pilha diz "nada"', async () => {
    const t = (await req(h, 'POST', '/api/tasks', s, { title: 'Relatório' })).json.id as string;
    assert.equal((await req(h, 'PATCH', `/api/tasks/${t}`, s, { title: 'Relatório de vendas' })).status, 200);
    const d = await req(h, 'POST', '/api/desfazer', s);
    assert.equal(d.status, 200, JSON.stringify(d.json));
    assert.deepEqual({ tipo: d.json.tipo, campos: d.json.campos }, { tipo: 'tarefa', campos: ['title'] });
    assert.match(d.json.nome, /^#\d+ Relatório/, 'o card pelo número e pelo nome');
    assert.equal(titulo(t), 'Relatório');
    assert.equal((await req(h, 'POST', '/api/refazer', s)).status, 200);
    assert.equal(titulo(t), 'Relatório de vendas');
    // desfazer de novo e então fazer outra coisa: o refazer some
    await req(h, 'POST', '/api/desfazer', s);
    await req(h, 'PATCH', `/api/tasks/${t}`, s, { title: 'Outro nome' });
    assert.equal((await req(h, 'POST', '/api/refazer', s)).json.nada, true);
    await req(h, 'POST', '/api/desfazer', s);
    assert.equal(titulo(t), 'Relatório');
    assert.equal((await req(h, 'POST', '/api/desfazer', s)).json.nada, true, 'o desfazer não entra na pilha como ação nova');
  });

  test('pausar uma rotina: desfazer volta a ligar; o histórico lista o que dá para desfazer', async () => {
    const r = (await req(h, 'POST', '/api/routines', s, { template: 'briefing-diario' })).json;
    assert.equal((await req(h, 'PATCH', `/api/routines/${r.id}`, s, { status: 'paused' })).status, 200);
    const lista = (await req(h, 'GET', '/api/desfazer', s)).json as Array<{ tipo: string; estado: string; campos: string[] }>;
    assert.deepEqual({ tipo: lista[0].tipo, estado: lista[0].estado, campos: lista[0].campos }, { tipo: 'rotina', estado: 'feito', campos: ['status'] });
    await req(h, 'POST', '/api/desfazer', s);
    assert.equal(h.db.get<{ status: string }>('SELECT status FROM routines WHERE id = ?', r.id)!.status, 'active');
  });

  test('mudança que não muda nada não entra; o que a rota recusa não entra', async () => {
    const t = (await req(h, 'POST', '/api/tasks', s, { title: 'Igual' })).json.id as string;
    const antes = (await req(h, 'GET', '/api/desfazer', s)).json.length;
    await req(h, 'PATCH', `/api/tasks/${t}`, s, { title: 'Igual' });
    await req(h, 'PATCH', `/api/tasks/${t}`, s, { columnId: `col_${'0'.repeat(32)}` });
    assert.equal((await req(h, 'GET', '/api/desfazer', s)).json.length, antes);
  });
});
