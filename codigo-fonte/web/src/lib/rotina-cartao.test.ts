// rc.51 (padronização, ponto 6): o cartão de rotina com modelo (gatilho com ícone, quando, de onde lê, para onde entrega,
// a última execução com o selo do dicionário, os ajustes em lista) e o histórico como linha do tempo.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ajustesDaRotina, diaLocal, estadoDaUltima, iconeDoGatilho, porDia } from './rotina-cartao.ts';
import { PATHS } from './icones.ts';
import pt from '../i18n/pt/rotinas.ts';
import en from '../i18n/en/rotinas.ts';

const tela = readFileSync(new URL('../views/RotinasView.tsx', import.meta.url), 'utf8');

test('o gatilho tem ícone do catálogo: no horário, o relógio; quando você pede, o play', () => {
  assert.equal(iconeDoGatilho({ kind: 'schedule', days: [1], time: '08:00' }), 'clock');
  assert.equal(iconeDoGatilho({ kind: 'manual' }), 'play');
  for (const k of ['clock', 'play', 'k-rotina', 'k-ajuste', 'search', 'send', 'activity']) assert.ok(PATHS[k], k);
});

test('a última execução: rodando agora é andamento; senão, a palavra do dicionário', () => {
  assert.equal(estadoDaUltima({ running: true, last: { status: 'failed' } }), 'andamento');
  assert.equal(estadoDaUltima({ last: { status: 'succeeded' } }), 'feito');
  assert.equal(estadoDaUltima({ last: { status: 'failed' } }), 'falhou');
  assert.equal(estadoDaUltima({ last: { status: 'queued' } }), 'fila');
  assert.equal(estadoDaUltima({ last: { status: 'skipped' } }), 'cancelado');
  assert.equal(estadoDaUltima({ last: null }), null);
});

test('os ajustes em lista; a rotina de antes (um texto só) vira um item', () => {
  assert.deepEqual(ajustesDaRotina({ ajustes: [{ texto: ' a ' }, { texto: '' }, { texto: 'b' }], extra: 'velho' }), ['a', 'b']);
  assert.deepEqual(ajustesDaRotina({ extra: 'só um' }), ['só um']);
  assert.deepEqual(ajustesDaRotina({}), []);
});

test('o histórico por dia, na ordem em que veio', () => {
  const r = (id: string, em: string) => ({ id, created_at: em, started_at: null });
  const dias = porDia([r('a', '2026-12-03T15:00:00'), r('b', '2026-12-03T09:00:00'), r('c', '2026-12-02T20:00:00'), r('d', 'quebrada')]);
  assert.deepEqual(dias.map((g) => [g.dia, g.itens.map((x) => x.id).join('')]), [['2026-12-03', 'ab'], ['2026-12-02', 'c'], ['', 'd']]);
  assert.equal(diaLocal(null), '');
});

test('a tela: cartão com os quatro fatos, selo do dicionário, histórico em linha do tempo e erros no modelo comum', () => {
  const cartao = tela.slice(tela.indexOf('function RoutineCard('), tela.indexOf('/** "escreve: o objetivo"'));
  const fatos = ['rotinas.cartao.quando', 'rotinas.cartao.leDe', 'rotinas.cartao.entrega', 'rotinas.cartao.ultima'].map((k) => cartao.indexOf(`t('${k}')`));
  assert.ok(fatos.every((x, i) => x > 0 && (i === 0 || x > fatos[i - 1])), `na ordem: ${fatos}`);
  assert.match(cartao, /<Icon name=\{iconeDoGatilho\(r\.trigger\)\}/);
  assert.match(cartao, /<Estado e=\{ultima\} \/>/);
  assert.match(cartao, /ajustesDaRotina\(r\.config\)/);
  assert.doesNotMatch(tela, /STATUS\[/, 'o selo da execução vem do dicionário');
  assert.match(tela, /porDia\(runs\.data\)/);
  assert.doesNotMatch(tela, /className="error"|className=\{[^}]*'error'/);
  assert.doesNotMatch(tela.replace(/setMsg\(errMsg\(e\)\)/g, ''), /errMsg\(e\)\)/, 'só a busca de arquivos guarda o texto (é aviso, não erro de tela)');
  for (const k of ['cartao.quando', 'cartao.leDe', 'cartao.entrega', 'cartao.ultima', 'erro.executar', 'erro.execucao'] as const) {
    assert.ok(pt[k].length <= 30 && en[k].length <= 30, k);
  }
});
