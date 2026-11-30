/**
 * rc.50, item 13: o modelo fixo do cartão (tipo, título com verbo, até 4 tópicos, selos), montado no servidor. O caso de
 * 23/11: o cartão era um parágrafo com os ids do Planner no meio do texto.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { modeloDoCartao, semIds } from '../src/services/cartao-modelo.ts';

const db = { get: () => undefined } as never;

test('ids saem do texto do cartão (ficam em "Mostrar detalhes")', () => {
  assert.equal(semIds('Concluir a tarefa "Pagar SIMPLES" em planner:KojX5VDThEOuyL3LNgD1jGUAF3cj'), 'Concluir a tarefa "Pagar SIMPLES" em');
  assert.equal(semIds('Quadros: Adm KojX5VDThEOuyL3LNgD1jGUAF3cj (Carlos)'), 'Quadros: Adm (Carlos)');
  assert.equal(semIds('card tsk_0123456789abcdef0123456789abcdef pronto'), 'card pronto');
});

test('gestão: o título é o que o coordenador quer, os campos viram tópicos, "Nada muda" sai; validado', () => {
  const m = modeloDoCartao(db, { kind: 'gestao', summary: 'Aristóteles quer: Criar um agente.\nname: Temístocles\nrole: Vendas\nNada muda até você aplicar.', payload: JSON.stringify({ acao: 'agente.criar' }) });
  assert.equal(m.tipo, 'agente'); assert.equal(m.titulo, 'Criar um agente');
  assert.deepEqual(m.topicos, ['name: Temístocles', 'role: Vendas']); assert.deepEqual(m.selos, ['validado']);
});

test('ação numa conta: o pedido é o título, a conta e o alvo são tópicos, o porquê também; sem ids', () => {
  const m = modeloDoCartao(db, { kind: 'conexao', summary: 'x', payload: JSON.stringify({ conexao: 'Microsoft 365', conta: 'principal', detalhe: 'Quadro: Planner › Atividades · Tarefa: Pagar SIMPLES', resumo: 'Concluir a tarefa "Pagar SIMPLES" em planner:KojX5VDThEOuyL3LNgD1jGUAF3cj', porque: 'o pedido chegou por um canal externo' }) });
  assert.equal(m.tipo, 'conta'); assert.equal(m.titulo, 'Concluir a tarefa "Pagar SIMPLES" em');
  assert.deepEqual(m.topicos, ['Microsoft 365 · principal', 'Quadro: Planner › Atividades', 'Tarefa: Pagar SIMPLES', 'Pede porque o pedido chegou por um canal externo']);
});

test('ajuste de rotina: tipo rotina, título curto, as partes viram tópicos; título nunca passa de 90', () => {
  const m = modeloDoCartao(db, { kind: 'routine_edit', summary: 'Ajustar a rotina Teams + e-mail — quando: Seg a sex às 04:00 · novo ajuste: Pagamento nunca vira tarefa', payload: null });
  assert.equal(m.tipo, 'rotina'); assert.equal(m.titulo, 'Ajustar a rotina Teams + e-mail');
  assert.deepEqual(m.topicos, ['quando: Seg a sex às 04:00', 'novo ajuste: Pagamento nunca vira tarefa']);
  const longo = modeloDoCartao(db, { kind: 'task', summary: 'Revisar o contrato de fornecimento '.repeat(10), payload: null });
  assert.ok(longo.titulo.length <= 90 && longo.titulo.endsWith('…'));
});

test('apagar de vez: tipo apagar, selos apaga e grau máximo; tópicos no máximo 4', () => {
  const m = modeloDoCartao(db, { kind: 'purge', summary: 'Apagar de vez 3 cards\na\nb\nc\nd\ne', payload: null });
  assert.equal(m.tipo, 'apagar'); assert.deepEqual(m.selos, ['apaga', 'grauMaximo']); assert.equal(m.topicos.length, 4);
});
