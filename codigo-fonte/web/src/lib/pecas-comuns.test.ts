/**
 * As peças comuns da padronização (rc.51; protótipo aprovado: ergon-world/docs/mockups/pecas-comuns.html): o dicionário
 * de estados, o modelo de erro, "O que muda" e as abas do painel de detalhes.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { proximaAba } from './abas.ts';
import { erroNaTela } from './erro-tela.ts';
import { CODIGOS, ESTADOS, TOM_DO_ESTADO, estadoDe, iconeDoEstado, pedeAcao } from './estados.ts';
import { PATHS } from './icones.ts';
import { compararCampos, resumoDaMudanca } from './o-que-muda.ts';
import en from '../i18n/en/geral.ts';
import pt from '../i18n/pt/geral.ts';
import hi from '../i18n/hi/geral.ts';
import zh from '../i18n/zh-CN/geral.ts';

test('estados: onze palavras, cada uma com ícone desenhado e texto nas quatro línguas', () => {
  assert.equal(ESTADOS.length, 11);
  for (const e of ESTADOS) {
    assert.ok(PATHS[iconeDoEstado(e)], `ícone de ${e}`);
    for (const [lingua, d] of [['pt', pt], ['en', en], ['hi', hi], ['zh-CN', zh]] as const) {
      assert.ok((d as Record<string, string>)[`estados.${e}`], `${lingua}: estados.${e}`);
    }
  }
});

test('estados: só "Esperando você" pede ação e usa o amarelo; só "Falhou" usa o vermelho', () => {
  assert.deepEqual(ESTADOS.filter(pedeAcao), ['voce']);
  assert.deepEqual(ESTADOS.filter((e) => TOM_DO_ESTADO[e] === 'atencao'), ['voce']);
  assert.deepEqual(ESTADOS.filter((e) => TOM_DO_ESTADO[e] === 'perigo'), ['falhou']);
});

test('estados: os códigos do servidor viram uma palavra do dicionário (ou nenhum selo, de propósito)', () => {
  for (const [area, mapa] of Object.entries(CODIGOS)) {
    for (const [codigo, e] of Object.entries(mapa)) assert.ok(e === null || ESTADOS.includes(e), `${area}.${codigo}`);
  }
  // todos os estados de execução de rotina têm palavra (RoutineRunStatus)
  for (const c of ['queued', 'gathering', 'running', 'succeeded', 'skipped', 'failed', 'cancelled', 'missed']) assert.ok(estadoDe('execucao', c), c);
  assert.equal(estadoDe('cartao', 'proposed'), 'voce');
  assert.equal(estadoDe('agente', 'waiting_user'), 'voce');
  assert.equal(estadoDe('rotina', 'active'), null, 'rotina ligada: vale o selo da última execução');
  assert.equal(estadoDe('execucao', 'desconhecido'), null);
  assert.equal(estadoDe('execucao', null), null);
});

const erroDaApi = (status: number, code: string, message: string) => Object.assign(new Error(message), { status, code });

test('erro: a frase do servidor em palavras de gente vai como está; o código vai para o técnico', () => {
  const e = erroNaTela(erroDaApi(409, 'nao_desfez', 'Esta ação não dá mais para desfazer.'));
  assert.equal(e.porque, 'Esta ação não dá mais para desfazer.');
  assert.equal(e.tecnico, '409 · nao_desfez');
  assert.equal(e.acao, null);
});

test('erro: o técnico nunca vai para a tela; vira a frase do código, e o original fica recolhido', () => {
  const servidor = erroNaTela(erroDaApi(500, 'internal', 'TypeError: Cannot read properties of undefined'));
  assert.equal(servidor.porque, null);
  assert.equal(servidor.porqueCodigo, 'servidor');
  assert.equal(servidor.acao, 'tentarDeNovo');
  assert.match(servidor.tecnico ?? '', /Cannot read properties/);
  const rede = erroNaTela(new TypeError('Failed to fetch'));
  assert.deepEqual([rede.porque, rede.porqueCodigo, rede.acao], [null, 'semConexao', 'tentarDeNovo']);
  const defeito = erroNaTela(new TypeError('x.map is not a function'));
  assert.equal(defeito.porqueCodigo, 'generico', 'um TypeError que não é de rede não diz "sem conexão"');
  assert.equal(defeito.porque, null);
  assert.equal(erroNaTela(erroDaApi(401, 'unauthenticated', 'faça login')).acao, 'entrar');
  assert.equal(erroNaTela(erroDaApi(429, 'rate', 'Too many requests')).porqueCodigo, 'devagar');
  assert.equal(erroNaTela(erroDaApi(400, 'x', '{"error":"bad"}')).porque, null, 'JSON cru não é frase');
});

test('o que muda: muda, entra, sai e igual, na ordem dos rótulos; listas viram texto', () => {
  const linhas = compararCampos(
    { quando: 'seg a sex, 16:00', entrega: ['Teams › Vendas'], le: 'Planner', velho: 'x' },
    { quando: 'seg a sex, 04:00 e 16:00', entrega: ['Teams › Vendas', 'e-mail da Ana'], le: 'Planner', regra: 'Boleto nunca vira tarefa' },
    { quando: 'Quando', entrega: 'Entrega', regra: 'Regra', le: 'Lê de' });
  assert.deepEqual(linhas.map((l) => [l.rotulo, l.tipo]), [['Quando', 'muda'], ['Entrega', 'muda'], ['Regra', 'nova'], ['Lê de', 'igual'], ['velho', 'sai']]);
  assert.equal(linhas[1].depois, 'Teams › Vendas, e-mail da Ana');
  assert.deepEqual(resumoDaMudanca(linhas), { muda: 2, nova: 1, sai: 1 });
  assert.deepEqual(compararCampos({ a: '' }, { a: null }), [{ campo: 'a', rotulo: 'a', antes: null, depois: null, tipo: 'igual' }], 'vazio e nulo são o mesmo');
});

test('abas: setas dão a volta, Home e End vão às pontas, outras teclas não mudam nada', () => {
  assert.equal(proximaAba(3, 'ArrowRight', 4), 0);
  assert.equal(proximaAba(0, 'ArrowLeft', 4), 3);
  assert.equal(proximaAba(2, 'Home', 4), 0);
  assert.equal(proximaAba(0, 'End', 4), 3);
  assert.equal(proximaAba(1, 'a', 4), null);
  assert.equal(proximaAba(0, 'ArrowRight', 0), null);
});
