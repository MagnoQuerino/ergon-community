/**
 * rc.50, item 2: no modo voz, a resposta longa é lida até umas três frases e a voz diz que o resto está na tela; a curta
 * é lida inteira. A mesma regra no servidor (voz da equipe) e no navegador (voz do sistema): shared/voz-curta.ts.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FALA_CURTA_MAX, trechoParaFalar } from '../../../shared/voz-curta.ts';

test('resposta curta: lida inteira', () => {
  assert.deepEqual(trechoParaFalar('Pronto, mandei o e-mail.', 'pt-BR'), { texto: 'Pronto, mandei o e-mail.', cortado: false });
});

test('resposta longa: as primeiras frases até o teto e o aviso no idioma da pessoa', () => {
  const longa = Array.from({ length: 20 }, (_, i) => `Esta é a frase número ${i + 1} do relatório de vendas do mês.`).join(' ');
  const r = trechoParaFalar(longa, 'pt-BR');
  assert.equal(r.cortado, true);
  assert.match(r.texto, /^Esta é a frase número 1 do relatório[\s\S]*O resto está na tela\.$/);
  assert.ok(r.texto.length <= FALA_CURTA_MAX + 40, `${r.texto.length} caracteres`);
  assert.ok(!/número 4 /.test(r.texto), 'no máximo três frases');
  assert.match(trechoParaFalar(longa, 'en').texto, /The rest is on the screen\.$/);
  assert.match(trechoParaFalar(longa, 'zh-CN').texto, /其余内容在屏幕上。$/);
});

test('uma frase só, enorme: corta na palavra e avisa', () => {
  const r = trechoParaFalar(`Os itens são ${'maçã, '.repeat(200)}e pera`, 'pt-BR');
  assert.equal(r.cortado, true);
  assert.ok(r.texto.length < FALA_CURTA_MAX * 1.6);
  assert.match(r.texto, /… O resto está na tela\.$/);
});
