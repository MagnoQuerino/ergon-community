/**
 * rc.50: recusa de validação em português, com o campo, o tamanho atual e o limite (o caso de 23/11: "body/extra must
 * NOT have more than 600 characters" chegava assim ao agente e à pessoa).
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { explicarErro, explicarValidacao } from '../src/lib/validacao-legivel.ts';

test('tamanho: diz o campo, quantos caracteres tem e o máximo', () => {
  const t = explicarValidacao([{ instancePath: '/extra', keyword: 'maxLength', params: { limit: 600 } }], { extra: 'x'.repeat(620) });
  assert.equal(t, 'O pedido não foi aceito: o campo "extra" tem 620 caracteres; o máximo é 600 caracteres.');
  assert.doesNotMatch(t, /must|body\//);
});

test('campos aninhados, obrigatório, desconhecido, opções e tipo', () => {
  assert.equal(explicarErro({ instancePath: '/ajustes/2/texto', keyword: 'minLength', params: { limit: 1 } }), 'o campo "ajustes › item 3 › texto" não pode ficar vazio');
  assert.equal(explicarErro({ instancePath: '', keyword: 'required', params: { missingProperty: 'title' } }), 'falta o campo "title"');
  assert.equal(explicarErro({ instancePath: '', keyword: 'additionalProperties', params: { additionalProperty: 'cor' } }), 'o campo "cor" não existe nesta ação');
  assert.equal(explicarErro({ instancePath: '/status', keyword: 'enum', params: { allowedValues: ['active', 'paused'] } }), 'o campo "status" só aceita: "active", "paused"');
  assert.equal(explicarErro({ instancePath: '/staleDays', keyword: 'type', params: { type: 'integer' } }), 'o campo "staleDays" precisa ser número inteiro');
  assert.equal(explicarErro({ instancePath: '/x', keyword: 'maxItems', params: { limit: 5 } }), 'a lista "x" aceita até 5 itens');
});

test('várias recusas iguais viram uma; sem detalhe, uma frase genérica', () => {
  const e = { instancePath: '/a', keyword: 'pattern', params: {} };
  assert.equal(explicarValidacao([e, e]), 'O pedido não foi aceito: o campo "a" não está no formato esperado.');
  assert.match(explicarValidacao([]), /algum campo está fora do esperado/);
});
