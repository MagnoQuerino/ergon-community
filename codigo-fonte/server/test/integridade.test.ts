/**
 * rc.51 (simbiose §3, frente E): o selo da build (manifesto assinado, conferido arquivo a arquivo), o modo limpo (desliga
 * pontes, pacotes não verificados, competências enviadas, aplicativos da pessoa e liberdade total, sem apagar nada) e o
 * cabeçalho informativo Ergon-Client nas chamadas ao World.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import type { HermesClient, ModelOptions, RemoteRun, StartRun } from '../src/services/hermes.ts';
import { MANIFESTO_DA_BUILD, conferirBuild, gerarManifesto, idDaChave } from '../src/services/build.ts';
import { acessoTotalDaEquipe } from '../src/services/characters.ts';
import { fxOptions } from '../src/services/agent-fx.ts';
import { setSetting } from '../src/services/sectors.ts';
import { informarCliente } from '../src/world/link.ts';
import { throttle } from '../src/security/factors.ts';
import { harness, req, setupOwner, type Harness, type Session } from './helpers.ts';

function app(): string {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'ergon-build-'));
  for (const [f, c] of Object.entries({ 'package.json': '{"version":"1.1.0-rc.51"}', 'server/src/index.ts': 'export {};', 'shared/a.ts': 'x', 'web/dist/index.html': '<html>' })) {
    fs.mkdirSync(path.dirname(path.join(raiz, f)), { recursive: true }); fs.writeFileSync(path.join(raiz, f), c);
  }
  return raiz;
}
const parDeChaves = () => {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
  const spki = publicKey.export({ format: 'der', type: 'spki' }).toString('base64');
  return { pem: privateKey.export({ format: 'pem', type: 'pkcs8' }).toString(), chaves: { [idDaChave(spki)]: spki } };
};

describe('o selo da build', () => {
  test('oficial com o manifesto assinado; um arquivo mexido, a mais ou faltando = modificada, dizendo qual', () => {
    const raiz = app(); const k = parDeChaves();
    fs.writeFileSync(path.join(raiz, MANIFESTO_DA_BUILD), JSON.stringify(gerarManifesto(raiz, '1.1.0-rc.51+abc1234', k.pem)));
    assert.deepEqual(conferirBuild(raiz, k.chaves), { estado: 'oficial', versao: '1.1.0-rc.51+abc1234', motivo: null, diferentes: [] });
    fs.writeFileSync(path.join(raiz, 'shared/a.ts'), 'y');
    fs.writeFileSync(path.join(raiz, 'server/src/mod.ts'), 'mod');
    fs.rmSync(path.join(raiz, 'web/dist/index.html'));
    const r = conferirBuild(raiz, k.chaves);
    assert.equal(r.estado, 'modificada');
    assert.deepEqual(r.diferentes.sort(), ['server/src/mod.ts', 'shared/a.ts', 'web/dist/index.html']);
  });

  test('manifesto alterado, chave desconhecida, sem manifesto e sem chave no app', () => {
    const raiz = app(); const k = parDeChaves();
    const m = gerarManifesto(raiz, 'v', k.pem);
    fs.writeFileSync(path.join(raiz, MANIFESTO_DA_BUILD), JSON.stringify({ ...m, arquivos: { ...m.arquivos, 'shared/a.ts': '0'.repeat(64) } }));
    assert.equal(conferirBuild(raiz, k.chaves).motivo, 'assinatura_nao_confere', 'mexer nas somas quebra a assinatura');
    fs.writeFileSync(path.join(raiz, MANIFESTO_DA_BUILD), JSON.stringify(m));
    assert.equal(conferirBuild(raiz, parDeChaves().chaves).estado, 'modificada', 'assinada por outra chave');
    assert.equal(conferirBuild(raiz, {}).estado, 'sem_verificacao', 'o app sem chave nunca diz "oficial"');
    fs.rmSync(path.join(raiz, MANIFESTO_DA_BUILD));
    assert.deepEqual(conferirBuild(raiz, k.chaves), { estado: 'sem_verificacao', versao: null, motivo: 'sem_manifesto', diferentes: [] });
  });

  test('o script da release gera o mesmo manifesto que o app confere; sem a chave, não grava nada', () => {
    const raiz = app(); const k = parDeChaves();
    const pem = path.join(raiz, '..', `chave-${crypto.randomUUID()}.pem`);
    const script = path.join(import.meta.dirname, '..', '..', 'scripts', 'manifesto-build.mjs');
    execFileSync(process.execPath, [script, raiz, path.join(raiz, 'nao-existe.pem'), 'abc1234']);
    assert.ok(!fs.existsSync(path.join(raiz, MANIFESTO_DA_BUILD)));
    fs.writeFileSync(pem, k.pem);
    execFileSync(process.execPath, [script, raiz, pem, 'abc1234']);
    fs.rmSync(pem);
    assert.deepEqual(conferirBuild(raiz, k.chaves), { estado: 'oficial', versao: '1.1.0-rc.51+abc1234', motivo: null, diferentes: [] });
  });
});

const TOKEN = 'token-da-ponte-de-teste-limpo-0123456789';
class Motor implements HermesClient {
  n = 0; runs = new Map<string, RemoteRun>();
  async health() { return { ok: true, detail: 'teste' }; }
  async startRun(_p: StartRun) { const runId = `run_limpo${String(++this.n).padStart(6, '0')}`; this.runs.set(runId, { status: 'running', output: null, error: null, sessionId: `sessao-${runId}`, usage: null, model: null }); return { runId, replayed: false }; }
  async getRun(id: string) { return this.runs.get(id)!; }
  async stop() { return { accepted: true, detail: 'ok' }; }
  async toolsets() { return ['skills', 'todo'].map((name) => ({ name, label: name, enabled: true, configured: true, tools: [] })); }
  async modelOptions(): Promise<ModelOptions> { return { model: 'nous/teste-1', provider: 'nous', providers: [] }; }
}

describe('o modo limpo', () => {
  let h: Harness; let s: Session;
  before(async () => { throttle.reset(); h = await harness({ executor: 'hermes', hermesApiKey: 'chave-de-teste-123', bridgeToken: TOKEN }, { hermes: new Motor() }); s = await setupOwner(h); });
  after(async () => { await h.ponte.app.close(); await h.close(); });

  test('desliga tudo da lista sem apagar nada; desligar devolve como estava', async () => {
    const agente = h.db.get<{ id: string }>("SELECT id FROM agents WHERE workspace_id = ? AND status = 'active' AND coordinator = 0 ORDER BY created_at LIMIT 1", s.workspaceId)!.id;
    h.db.run('UPDATE agents SET tools = ?, hermes_skills = ? WHERE id = ?', JSON.stringify(['habilidades', 'conectores']), JSON.stringify(['docx', 'minha-enviada']), agente);
    h.db.run("INSERT INTO mcp_proprios (workspace_id, nome, app, chave_app, transporte, created_at, updated_at) VALUES (?, 'meu_banco', 'Meu banco', 'meu_banco', 'http', ?, ?)", s.workspaceId, new Date().toISOString(), new Date().toISOString());
    setSetting(h.db, s.workspaceId, 'acesso_total', '1');
    setSetting(h.db, s.workspaceId, `computador.modo:${s.userId}`, 'total');
    const c = (await req(h, 'POST', '/api/pontes/codigo', s)).json;
    const token = (await h.ponte.app.inject({ method: 'POST', url: '/ponte/v1/parear', headers: { host: `127.0.0.1:${h.cfg.pontePort}`, 'content-type': 'application/json' }, payload: JSON.stringify({ codigo: c.codigo, nome: 'Jogo', tipo: 'jogo' }) })).json().token as string;
    const naPonte = () => h.ponte.app.inject({ method: 'GET', url: '/ponte/v1/eu', headers: { host: `127.0.0.1:${h.cfg.pontePort}`, authorization: `Bearer ${token}` } });
    const conv = (await req(h, 'POST', '/api/conversations', s, { agentId: agente })).json;
    await req(h, 'POST', `/api/conversations/${conv.id}/messages`, s, { text: 'oi', clientRequestId: `m-${crypto.randomUUID()}` });
    for (let i = 0; i < 3; i++) await h.executor.tick();
    const sessao = h.db.get<{ hermes_session_id: string }>('SELECT hermes_session_id FROM runs WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 1', conv.id)!.hermes_session_id;
    const politica = async () => (await req(h, 'POST', '/internal/bridge/v1/tool-policy', null, { session_id: sessao }, { 'x-ergon-bridge-token': TOKEN })).json as { skills: string[]; conectores: { fora?: string[] } };

    let i = (await req(h, 'GET', '/api/suporte/integridade', s)).json;
    assert.equal(i.modo_limpo.ligado, false);
    assert.equal(i.pontes_ativas, 1);
    assert.ok(['oficial', 'modificada', 'sem_verificacao'].includes(i.build.estado));
    assert.ok(acessoTotalDaEquipe(h.db, s.workspaceId));
    assert.deepEqual((await politica()).skills.sort(), ['docx', 'minha-enviada']);
    assert.equal((await politica()).conectores.fora, undefined);
    assert.equal((await naPonte()).statusCode, 200);

    // ligar: só a pessoa, pela tela (a gestão não liga nem desliga)
    assert.equal((await req(h, 'POST', '/api/suporte/modo-limpo', s, { ligado: true })).status, 200);
    i = (await req(h, 'GET', '/api/suporte/integridade', s)).json;
    assert.equal(i.modo_limpo.ligado, true);
    assert.equal(acessoTotalDaEquipe(h.db, s.workspaceId), false, 'liberdade total desligada');
    assert.equal(h.computador.modo(s.workspaceId, s.userId), 'cada_acao', 'o computador volta a pedir a cada ação');
    const p = await politica();
    assert.deepEqual(p.skills, ['docx'], 'só as de fábrica');
    assert.deepEqual(p.conectores.fora, ['meu_banco'], 'o aplicativo da pessoa fica de fora no motor');
    const r = await naPonte();
    assert.equal(r.statusCode, 503); assert.equal(r.json().error, 'modo_limpo');
    assert.equal((await req(h, 'POST', '/api/pontes/codigo', s)).status, 409, 'não pareia no modo limpo');

    // desligar: tudo volta (nada foi apagado)
    assert.equal((await req(h, 'POST', '/api/suporte/modo-limpo', s, { ligado: false })).status, 200);
    assert.ok(acessoTotalDaEquipe(h.db, s.workspaceId));
    assert.equal(h.computador.modo(s.workspaceId, s.userId), 'total');
    assert.deepEqual((await politica()).skills.sort(), ['docx', 'minha-enviada']);
    assert.equal((await naPonte()).statusCode, 200);
  });

  test('pacotes não verificados param no modo limpo (continuam instalados)', async () => {
    const ws = s.workspaceId;
    const tema = (verificado: number) => h.db.run(`INSERT INTO installed_packages (id, workspace_id, package_id, version, kind, title, verified, sha256, manifest, data, status, installed_by, installed_at)
      VALUES (?, ?, ?, '1.0.0', 'fx', 'Brilho', ?, ?, '{}', ?, 'active', ?, ?)`, `pkg_${crypto.randomBytes(8).toString('hex')}`, ws, `p${verificado}`, verificado, crypto.randomBytes(16).toString('hex'), JSON.stringify({ effects: [{ effect: 'glow', color: '#ffcc00', intensity: 1, target: 'agent' }] }), s.userId, new Date().toISOString());
    tema(0); tema(1);
    const contar = () => fxOptions(h.db, ws).length;
    assert.equal(contar(), 2);
    await req(h, 'POST', '/api/suporte/modo-limpo', s, { ligado: true });
    assert.equal(contar(), 1);
    assert.equal(h.db.all("SELECT id FROM installed_packages WHERE workspace_id = ? AND status = 'active'", ws).length, 2, 'nada desinstalado');
    await req(h, 'POST', '/api/suporte/modo-limpo', s, { ligado: false });
  });

  test('o relato leva build, pontes ativas e modo limpo; o World recebe o Ergon-Client', async () => {
    const d = (await req(h, 'POST', '/api/relatos/previa', s, { categoria: 'erro', titulo: 'Algo quebrou', descricao: 'Descrição longa do problema', dadosTecnicos: true })).json.relato.diagnostico;
    assert.equal(d.pontesAtivas, 1); assert.equal(d.modoLimpo, false); assert.ok(['oficial', 'modificada', 'sem_verificacao'].includes(d.build));
    let visto: string | null = null;
    const { WorldClient } = await import('../src/world/link.ts');
    const w = new WorldClient({ url: 'https://world.example' } as never, (async (_u: string, init: RequestInit) => { visto = new Headers(init.headers).get('ergon-client'); return new Response('{}', { status: 200 }); }) as never);
    await w.call('GET', '/v1/qualquer');
    assert.match(visto ?? '', /^community\/[0-9A-Za-z.+-]+; build=(oficial|modificada|sem_verificacao); pontes=1; liberdade_total=1; modo_limpo=0$/);
    informarCliente(() => 'linha\nquebrada');
    await w.call('GET', '/v1/qualquer');
    assert.equal(visto, null, 'valor fora do formato não vai');
  });
});
