/**
 * rc.51: tema da plataforma. Cores da empresa viram uma paleta completa (claro e escuro) com contraste garantido; o
 * pacote que tenta mudar a marca é recusado; o da empresa é um .ergon (Desfazer em Pacotes); exportar e importar
 * devolvem o mesmo tema; quem administra decide se cada pessoa pode trocar o próprio.
 */
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { contrast } from '../../shared/contraste.ts';
import { CORES_DO_TEMA, FABRICA, temaDaEmpresa, validarTemaPlataforma, variaveisDoTema } from '../../shared/tema-plataforma.ts';
import { buildPackage } from '../src/services/ergon-package.ts';
import { throttle } from '../src/security/factors.ts';
import { harness, req, setupOwner, type Harness, type Session } from './helpers.ts';

describe('tema da plataforma: o núcleo', () => {
  test('cores da empresa viram a paleta inteira, legível nos dois modos', () => {
    for (const cores of [['#e30613'], ['#ffd400', '#003399'], ['#00a19a', '#f39200', '#1d1d1b'], ['#f5f5f5']]) {
      const t = temaDaEmpresa(cores, 'Empresa');
      for (const modo of ['claro', 'escuro'] as const) {
        for (const k of CORES_DO_TEMA) assert.match(t[modo][k] ?? '', /^#[0-9a-f]{6}$/, `${modo}.${k}`);
        const c = (k: (typeof CORES_DO_TEMA)[number]) => t[modo][k] ?? FABRICA[modo][k];
        assert.ok(contrast(c('ink'), c('bg')) >= 4.5, `${cores} ${modo} texto`);
        assert.ok(contrast(c('marca-sobre'), c('marca-cheio')) >= 4.5, `${cores} ${modo} botão`);
        assert.ok(contrast(c('marca-texto'), c('marca-suave')) >= 4.5, `${cores} ${modo} marca suave`);
      }
    }
  });
  test('cor fraca é corrigida e a pessoa vê o porquê; a marca não muda', () => {
    const v = validarTemaPlataforma({ claro: { ink: '#dddddd', bg: '#ffffff' } });
    assert.ok(v.ok);
    if (v.ok) { assert.ok(contrast(v.tema.claro.ink!, '#ffffff') >= 4.5); assert.ok(v.ajustes.some((a) => a.cor === 'ink' && a.antes === '#dddddd')); }
    for (const ruim of [{ logo: 'x.png', claro: {} }, { fonteDaMarca: 'Comic', claro: {} }, { claro: { marca: '#ff0000' } }, { claro: { bg: 'red' } }, { raio: 99 }]) {
      assert.equal(validarTemaPlataforma(ruim).ok, false, JSON.stringify(ruim));
    }
    const vars = variaveisDoTema({ claro: { link: '#123456' }, escuro: {}, fonte: 'serifa', raio: 4 }, 'claro');
    assert.equal(vars['--teal'], '#123456'); assert.match(vars['--font']!, /Georgia/); assert.equal(vars['--radius'], '4px');
    assert.ok(!Object.keys(vars).some((k) => /logo|brand|marca-fonte/.test(k)));
  });
});

describe('tema da plataforma: no app', () => {
  let h: Harness; let s: Session;
  before(async () => { throttle.reset(); h = await harness(); s = await setupOwner(h); });
  after(async () => { await h.close(); });

  test('o da empresa vira pacote (com Desfazer); o pessoal fica na conta; quem administra decide', async () => {
    const gerado = (await req(h, 'POST', '/api/aparencia/da-empresa', s, { cores: ['#e30613', '#003399'], nome: 'Acme' })).json.tema;
    const emp = await req(h, 'PUT', '/api/aparencia/empresa', s, { tema: gerado });
    assert.equal(emp.status, 200, JSON.stringify(emp.json));
    let ap = (await req(h, 'GET', '/api/aparencia', s)).json;
    assert.equal(ap.empresa.tema.claro['marca-cheio'], gerado.claro['marca-cheio']);
    assert.ok((await req(h, 'GET', '/api/packages', s)).json.some((p: { kind: string; active: boolean }) => p.kind === 'tema-plataforma' && p.active));

    assert.equal((await req(h, 'PUT', '/api/aparencia/pessoal', s, { tema: { claro: { link: '#0b6e4f' }, escuro: {} } })).status, 200);
    assert.equal((await req(h, 'GET', '/api/aparencia', s)).json.pessoal.claro.link, '#0b6e4f');
    assert.equal((await req(h, 'PUT', '/api/aparencia/pessoal', s, { tema: { logo: 'x' } })).status, 400, 'a marca não muda');
    await req(h, 'PUT', '/api/aparencia/permissao', s, { pessoal: false });
    assert.equal((await req(h, 'PUT', '/api/aparencia/pessoal', s, { tema: { claro: {}, escuro: {} } })).status, 403);
    assert.equal((await req(h, 'GET', '/api/aparencia', s)).json.pessoal, null);

    await req(h, 'DELETE', `/api/packages/${emp.json.id}`, s);
    ap = (await req(h, 'GET', '/api/aparencia', s)).json;
    assert.equal(ap.empresa, null, 'Desfazer volta ao de fábrica');
  });

  test('exportar e importar devolvem o mesmo tema; pacote que muda a marca é recusado', async () => {
    const tema = { nome: 'Verde', claro: { 'marca-cheio': '#0b6e4f', link: '#0b6e4f' }, escuro: {}, fonte: 'humanista', densidade: 'compacto' };
    const r = await h.app.inject({ method: 'POST', url: '/api/aparencia/exportar', headers: { cookie: s.cookie, 'x-csrf-token': s.csrf, 'content-type': 'application/json' }, payload: JSON.stringify({ tema }) });
    assert.equal(r.statusCode, 200);
    const inst = await h.app.inject({ method: 'POST', url: '/api/packages/install', headers: { cookie: s.cookie, 'x-csrf-token': s.csrf, 'content-type': 'application/x-ergon' }, payload: r.rawPayload });
    assert.equal(inst.statusCode, 200, inst.body);
    const volta = (await req(h, 'GET', '/api/aparencia', s)).json.empresa.tema;
    assert.deepEqual({ ...volta, claro: volta.claro }, { ...tema, claro: tema.claro });
    const ruim = await buildPackage({ package_id: 'teste.ana.marca', version: '1.0.0', title: 'Marca', summary: 'muda a marca', creator_id: 'ana', license: 'CC-BY-4.0', ergon: { min: '0.2.0' }, kind: 'tema-plataforma' },
      { tema: { claro: {}, escuro: {}, logo: 'outra.png' } as never });
    const recusa = await h.app.inject({ method: 'POST', url: '/api/packages/install', headers: { cookie: s.cookie, 'x-csrf-token': s.csrf, 'content-type': 'application/x-ergon' }, payload: ruim });
    assert.equal(recusa.statusCode, 400); assert.match(recusa.body, /logo/);
  });
});
