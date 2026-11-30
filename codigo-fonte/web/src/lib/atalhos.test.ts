/**
 * rc.50, item 8: atalhos configuráveis. Nenhum padrão repete nem bate com os reservados (Windows/Linux e macOS, nos três
 * conjuntos); o validador recusa reservado e conflito no mesmo escopo; letra pelo teclado da pessoa (ABNT2) e pela
 * posição no Mac; importar mostra os conflitos antes de aplicar.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ACOES, comboDe, conflitosDe, mapaDe, PREF_PADRAO, validar, type Conjunto } from './atalhos.ts';

const tecla = (key: string, o: Partial<{ code: string; ctrlKey: boolean; altKey: boolean; shiftKey: boolean; metaKey: boolean }> = {}) =>
  ({ key, code: o.code ?? '', ctrlKey: !!o.ctrlKey, altKey: !!o.altKey, shiftKey: !!o.shiftKey, metaKey: !!o.metaKey });

test('nenhum padrão se repete nem é reservado, nos três conjuntos, no Windows/Linux e no Mac', () => {
  for (const mac of [false, true]) {
    for (const conjunto of ['padrao', 'minimo', 'lista'] as Conjunto[]) {
      const mapa = mapaDe({ ...PREF_PADRAO, conjunto }, mac);
      const vistos = new Map<string, string>();
      for (const [id, c] of mapa) {
        const outro = vistos.get(c);
        const escopo = ACOES.find((a) => a.id === id)!.escopo;
        if (outro) assert.notEqual(ACOES.find((a) => a.id === outro)!.escopo === 'global' || escopo === 'global', true, `${c} repete: ${id} e ${outro} (${conjunto}, mac=${mac})`);
        vistos.set(c, id);
        const v = validar(c, id, mapa);
        assert.equal(v.ok, true, `${id}: ${c} recusado (${conjunto}, mac=${mac}): ${JSON.stringify(v)}`);
      }
    }
  }
});

test('o padrão nunca usa Ctrl+Alt fora do Mac (é o AltGr de muitos teclados) nem letra sozinha', () => {
  for (const [id, c] of mapaDe(PREF_PADRAO, false)) {
    assert.ok(!/^Ctrl\+Alt\+/.test(c), `${id}: ${c}`);
    assert.ok(/\+/.test(c) || /^F\d+$/.test(c) || c === '?', `${id}: ${c} é tecla sozinha`);
  }
});

test('validador: reservado recusado; conflito no mesmo escopo recusado com quem é; escopos que não se sobrepõem aceitos; avisos', () => {
  const mapa = mapaDe(PREF_PADRAO, false);
  assert.deepEqual(validar('Ctrl+C', 'nav.cidade', mapa), { ok: false, motivo: 'reservado' });
  assert.deepEqual(validar('F5', 'nav.cidade', mapa), { ok: false, motivo: 'reservado' });
  assert.deepEqual(validar('Ctrl+Z', 'nav.cidade', mapa), { ok: false, motivo: 'reservado' }, 'Ctrl+Z só para o desfazer');
  assert.deepEqual(validar('F4', 'nav.cidade', mapa), { ok: false, motivo: 'conflito', com: 'nav.fluxos' });
  assert.deepEqual(validar('Alt+F', 'nav.cidade', mapa), { ok: true, aviso: 'navegador' });
  assert.deepEqual(validar('Alt+S', 'nav.cidade', mapa), { ok: true, aviso: 'firefox' });
  assert.deepEqual(validar('Ctrl+Alt+J', 'nav.cidade', mapa), { ok: true, aviso: 'altgr' });
  assert.deepEqual(validar('J', 'nav.cidade', mapa), { ok: true, aviso: 'tecla' });
  assert.deepEqual(validar('Alt+Shift+Y', 'nav.cidade', mapa), { ok: true });
});

test('a tecla lida: letra do teclado da pessoa; no Mac, a posição (Option+C digita ç)', () => {
  assert.equal(comboDe(tecla('c', { altKey: true, code: 'KeyC' }), false), 'Alt+C');
  assert.equal(comboDe(tecla('ç', { altKey: true, code: 'KeyC' }), true), 'Alt+C');
  assert.equal(comboDe(tecla('ArrowLeft', { altKey: true }), false), 'Alt+←');
  assert.equal(comboDe(tecla('?', { shiftKey: true, code: 'Slash' }), false), '?');
  assert.equal(comboDe(tecla('K', { ctrlKey: true, shiftKey: true, code: 'KeyK' }), false), 'Ctrl+Shift+K');
  assert.equal(comboDe(tecla('Shift', { shiftKey: true }), false), null);
  // ABNT2: o Ç tem tecla própria; Alt+Ç é Alt+Ç
  assert.equal(comboDe(tecla('ç', { altKey: true, code: 'Semicolon' }), false), 'Alt+Ç');
});

test('os atalhos da pessoa valem; desligar tira; Mínimo só tem o essencial', () => {
  assert.equal(mapaDe({ ...PREF_PADRAO, meus: { 'nav.cidade': 'Alt+Shift+Y' } }, false).get('nav.cidade'), 'Alt+Shift+Y');
  assert.equal(mapaDe({ ...PREF_PADRAO, meus: { 'nav.cidade': null } }, false).has('nav.cidade'), false);
  assert.equal(mapaDe({ ...PREF_PADRAO, desligados: true }, false).size, 0);
  assert.deepEqual([...mapaDe({ ...PREF_PADRAO, conjunto: 'minimo' }, false).keys()].sort(), ['desfazer', 'nav.ajuda', 'paleta', 'refazer']);
  assert.equal(mapaDe(PREF_PADRAO, true).get('nav.cidade'), 'Ctrl+Alt+H', 'no Mac, Alt vira Ctrl+Option');
});

test('importar: os conflitos aparecem antes de aplicar', () => {
  const c = conflitosDe({ 'nav.cidade': 'F4', 'nav.tarefas': 'Ctrl+V', 'nao.existe': 'Alt+J', 'nav.rotinas': 'Alt+Shift+Y' }, PREF_PADRAO);
  assert.deepEqual(c.map((x) => [x.acao, x.motivo]).sort(), [['nao.existe', 'desconhecida'], ['nav.cidade', 'conflito'], ['nav.tarefas', 'reservado']]);
});
