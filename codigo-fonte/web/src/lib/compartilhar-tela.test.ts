import assert from 'node:assert/strict';
import { test } from 'node:test';
import { quemVaiVer, rotuloDoCampo } from './compartilhar-tela.ts';

const d = {
  salas: [{ id: 'cnv_a', pessoas: 3, agentes: 2, topicos: [{ id: 'cnv_t', pessoas: 2, agentes: 1 }] }],
  pessoas: [{ chave: 'usr_b', nome: 'Bia' }],
  conversas: [{ id: 'cnv_c', agente: 'Atena' }],
  agentes: [{ id: 'agt_1', nome: 'Hera' }],
};

test('quem vai ver: os outros do lugar (sem quem compartilha) ou o nome de quem recebe', () => {
  assert.deepEqual(quemVaiVer({ tipo: 'sala', id: 'cnv_a' }, d), { pessoas: 2, agentes: 2 });
  assert.deepEqual(quemVaiVer({ tipo: 'sala', id: 'cnv_t' }, d), { pessoas: 1, agentes: 1 });
  assert.deepEqual(quemVaiVer({ tipo: 'topico', sala: 'cnv_a', nome: 'x' }, d), { pessoas: 2, agentes: 2 });
  assert.equal(quemVaiVer({ tipo: 'particular', chave: 'usr_b' }, d)?.nome, 'Bia');
  assert.equal(quemVaiVer({ tipo: 'conversa', id: 'cnv_c' }, d)?.nome, 'Atena');
  assert.equal(quemVaiVer({ tipo: 'agente', agentId: 'agt_1' }, d)?.nome, 'Hera');
  assert.equal(quemVaiVer({ tipo: 'sala', id: 'cnv_x' }, d), null);
});

test('campo do quadro mostra o próprio nome; campo conhecido passa pelo dicionário', () => {
  assert.equal(rotuloDoCampo('campo:Cliente', (k) => k), 'Cliente');
  assert.equal(rotuloDoCampo('prazo', (k) => `[${k}]`), '[conversas.compartilhado.campo.prazo]');
  assert.equal(rotuloDoCampo('desconhecido', (k) => `[${k}]`), 'desconhecido');
});
