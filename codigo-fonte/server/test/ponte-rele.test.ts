/**
 * rc.51 (simbiose, frente F): a ponte pelo relé do Ergon World. O canal selado (o pareamento com a chave do código, que só
 * aparece no app, e depois a chave combinada X25519): o World só repassa bytes; envelope repetido ou mexido é recusado.
 * O cliente do relé no app: liga pela tela (só com plano), busca os pedidos e devolve as respostas.
 */
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { throttle } from '../src/security/factors.ts';
import { FakeWorld } from './fake-world.ts';
import { harness, req, setupOwner, type Harness, type Session } from './helpers.ts';

const { Bridge } = await import(path.join(import.meta.dirname, '..', '..', 'ponte', 'sdk', 'js', 'ergon-bridge.mjs')) as { Bridge: any }; // eslint-disable-line @typescript-eslint/no-explicit-any

describe('o canal selado', () => {
  let h: Harness; let s: Session; let porta: number;
  before(async () => { throttle.reset(); porta = 20000 + Math.floor(Math.random() * 20000); h = await harness({ pontePort: porta }); s = await setupOwner(h); });
  after(async () => { await h.ponte.app.close(); await h.close(); });

  test('parear selado e conversar cifrado; o que passa no meio não se lê nem se repete', async () => {
    const codigo = (await req(h, 'POST', '/api/pontes/codigo', s)).json.codigo as string;
    for (let i = 0; i < 50 && !h.ponte.app.server.listening; i++) await new Promise((ok) => setTimeout(ok, 50));
    const base = `http://127.0.0.1:${porta}`;
    // o que o relé veria: guardamos os corpos que passam
    const vistos: string[] = [];
    const real = globalThis.fetch;
    globalThis.fetch = (async (u: string, init: RequestInit = {}) => { if (init.body) vistos.push(String(init.body)); const r = await real(u, init); const t = await r.clone().text(); vistos.push(t); return r; }) as typeof fetch;
    try {
      const { bridge: ponte, token, sealed: selado, info } = await Bridge.pairSealed(base, codigo, { name: 'Robô do quarto', type: 'robot' });
      assert.match(token, /^ergp_/); assert.ok(selado.kid && selado.key);
      assert.equal(info.type, 'robot', 'o pareamento selado também fala inglês');
      assert.ok((await ponte.state()).agents.length > 0);
      assert.ok((await ponte.say('oi')).conversation);
      const tudo = vistos.join('\n');
      assert.ok(!tudo.includes(token) && !tudo.includes(codigo) && !tudo.includes('Robô do quarto') && !tudo.includes('agents'), 'nada em claro no meio');
      // repetir um envelope que passou: recusado
      const envelope = vistos.find((v) => v.includes('"k"'))!;
      const r = await real(`${base}/bridge/v1/sealed`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: envelope });
      assert.equal(r.status, 401);
      // mexido: recusado
      const mexido = JSON.parse(envelope); mexido.c = Buffer.from('x'.repeat(40)).toString('base64');
      assert.equal((await real(`${base}/ponte/v1/selado`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(mexido) })).status, 401);
      // o código já foi usado: não pareia de novo
      await assert.rejects(() => Bridge.parearSelado(base, codigo, { nome: 'De novo', tipo: 'robo' }));
      // removida no app: o canal para
      await req(h, 'DELETE', `/api/pontes/${selado.kid}`, s);
      await assert.rejects(() => ponte.state());
    } finally { globalThis.fetch = real; }
  });
});

describe('o canal selado no SDK Python (com o pacote opcional cryptography)', () => {
  const temPython = (() => { try { execFileSync('python3', ['-c', 'import cryptography'], { stdio: 'ignore' }); return true; } catch { return false; } })();
  let h: Harness; let s: Session; let porta: number;
  before(async () => { if (!temPython) return; throttle.reset(); porta = 20000 + Math.floor(Math.random() * 20000); h = await harness({ pontePort: porta }); s = await setupOwner(h); });
  after(async () => { if (!temPython) return; await h.ponte.app.close(); await h.close(); });

  test('parear selado e ler o estado pelo Python', { skip: !temPython && 'sem python3 com cryptography nesta máquina' }, async () => {
    const codigo = (await req(h, 'POST', '/api/pontes/codigo', s)).json.codigo as string;
    for (let i = 0; i < 50 && !h.ponte.app.server.listening; i++) await new Promise((ok) => setTimeout(ok, 50));
    const sdk = path.join(import.meta.dirname, '..', '..', 'ponte', 'sdk', 'python');
    const script = `import sys, json; sys.path.insert(0, ${JSON.stringify(sdk)}); from ergon_bridge import Bridge
b, token, sealed = Bridge.pair_sealed(sys.argv[1], sys.argv[2], name="Pi", type="robot")
print(json.dumps({"token": token[:5], "agents": len(b.state()["agents"]), "kid": sealed["kid"]}))`;
    const out = await new Promise<string>((ok, nok) => execFile('python3', ['-I', '-c', script, `http://127.0.0.1:${porta}`, codigo], (e, so, se) => (e ? nok(new Error(se || e.message)) : ok(so))));
    const r = JSON.parse(out.trim().split('\n').at(-1)!);
    assert.equal(r.token, 'ergp_'); assert.ok(r.agents > 0);
    assert.ok(h.db.get('SELECT 1 FROM pontes WHERE id = ? AND e2e_chave IS NOT NULL', r.kid), 'a chave combinada ficou guardada');
  });
});

describe('o cliente do relé', () => {
  let world: FakeWorld; let pc: Harness; let ana: Session;
  before(async () => { world = await new FakeWorld().start(); process.env.ERGON_WORLD_URL = world.url; pc = await harness(); ana = await setupOwner(pc, 'ana', 'senha-da-ana-123'); });
  after(async () => { process.env.ERGON_WORLD_URL = ''; await pc?.close(); await world.stop(); });

  test('liga só com plano; os pedidos da ponte rodam na Ponte local e a resposta volta; desligar para', async () => {
    assert.equal((await req(pc, 'GET', '/api/pontes/rele', ana)).json.disponivel, false);
    assert.equal((await req(pc, 'POST', '/api/world/connect', ana, { mode: 'signup', email: 'ana@exemplo.test', password: 'senha-do-world-123', displayName: 'Ana' })).status, 200);
    const sws = (await req(pc, 'POST', '/api/world/bind', ana, {})).json.syncWorkspaceId as string;
    assert.equal((await req(pc, 'POST', '/api/pontes/rele', ana, { ligar: true })).status, 403, 'sem plano');
    world.activate(sws, 'world_pro');
    const l = await req(pc, 'POST', '/api/pontes/rele', ana, { ligar: true });
    assert.equal(l.status, 200, JSON.stringify(l.json));
    assert.match(l.json.endereco, /^https:\/\/ponte\.exemplo\/ponte\/rel_/);
    assert.ok((await req(pc, 'POST', '/api/pontes/rele', ana, { ligar: true }, { 'x-ergon-gestao': 'x' })).status >= 400, 'só pela tela');

    world.releFila.push({ id: 'p1', metodo: 'GET', caminho: '/ponte/v1/compat', cabecalhos: {}, corpo: null });
    world.releFila.push({ id: 'p2', metodo: 'GET', caminho: '/.well-known/oauth-authorization-server', cabecalhos: {}, corpo: null });
    for (let i = 0; i < 60 && world.releRespostas.length < 2; i++) await new Promise((ok) => setTimeout(ok, 100));
    const r1 = world.releRespostas.find((x) => x.id === 'p1')!;
    assert.equal(r1.status, 200);
    assert.equal(JSON.parse(Buffer.from(r1.corpo!, 'base64').toString()).api, 'ponte');
    const r2 = JSON.parse(Buffer.from(world.releRespostas.find((x) => x.id === 'p2')!.corpo!, 'base64').toString());
    assert.equal(r2.issuer, l.json.endereco, 'o OAuth pelo relé usa o endereço público');

    assert.equal((await req(pc, 'POST', '/api/pontes/rele', ana, { ligar: false })).json.ligado, false);
    assert.equal(world.releLigado, null);
  });
});
