/**
 * rc.51 (simbiose, onda 3, frente H): o kit de quem cria pontes. O SDK JavaScript faz o mesmo roteiro contra o Ergon de
 * verdade e contra o Ergon falso (o falso não pode se desviar do contrato); o catálogo de pontes passa no conferidor.
 */
import assert from 'node:assert/strict';
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { throttle } from '../src/security/factors.ts';
import { recordProposals } from '../src/services/proposals.ts';
import { harness, loginAs, req, setupOwner, type Harness, type Session } from './helpers.ts';

const PONTE = path.join(import.meta.dirname, '..', '..', 'ponte');
const { Ponte } = await import(path.join(PONTE, 'sdk', 'js', 'ergon-ponte.mjs')) as { Ponte: any }; // eslint-disable-line @typescript-eslint/no-explicit-any

/** O roteiro de uma ponte com corpo: parear, falar esperando, declarar, encarnar, atender uma chamada, decidir com PIN. */
async function roteiro(endereco: string, codigo: string, x: { pin: string; chamar: (ferramenta: string) => Promise<void>; respondeu: () => Promise<boolean>; pagamento: () => Promise<string> }) {
  assert.equal((await Ponte.compat(endereco)).api, 'ponte');
  const { ponte } = await Ponte.parear(endereco, codigo, { nome: 'Teste do SDK', tipo: 'jogo' });
  assert.ok((await ponte.eu()).ponte.id);
  assert.ok((await ponte.estado()).agentes.length > 0);
  const f = await ponte.falar('oi', { esperar: false });
  assert.ok(f.conversa);
  await ponte.declararFerramentas([{ nome: 'seguir', descricao: 'segue', classe: 'escrita' }]);
  await ponte.encarnar('Hipátia');
  const parar = new AbortController();
  const atendendo = ponte.atenderCorpo(async (ferramenta: string) => ({ fiz: ferramenta }), { sinal: parar.signal });
  await new Promise((ok) => setTimeout(ok, 300));
  await x.chamar('seguir');
  for (let i = 0; i < 60 && !(await x.respondeu()); i++) await new Promise((ok) => setTimeout(ok, 100));
  assert.ok(await x.respondeu(), 'o SDK respondeu a chamada do corpo');
  parar.abort();
  await atendendo.catch(() => undefined);
  const cartao = await x.pagamento();
  await assert.rejects(() => ponte.decidir(cartao, 'aprovar'), (e: { codigo: string }) => e.codigo === 'precisa_pin');
  await assert.rejects(() => ponte.decidir(cartao, 'aprovar', { pin: '000000' }), (e: { codigo: string }) => e.codigo === 'pin_errado');
  const ok = await ponte.decidir(cartao, 'aprovar', { pin: x.pin });
  assert.ok(ok);
  assert.equal((await ponte.falar('Ergon, bloquear sistema')).bloqueado, true);
}

describe('o kit das pontes', () => {
  let h: Harness; let s: Session; let porta: number; let falso: ChildProcess; let portaFalso: number;
  before(async () => {
    throttle.reset();
    porta = 20000 + Math.floor(Math.random() * 20000);
    h = await harness({ pontePort: porta });
    s = await setupOwner(h);
    portaFalso = porta + 1;
    falso = spawn(process.execPath, [path.join(PONTE, 'falso', 'ergon-falso.mjs'), String(portaFalso)], { stdio: ['ignore', 'pipe', 'inherit'] });
    await new Promise<void>((ok) => falso.stdout!.on('data', (b) => { if (String(b).includes('Ergon falso em')) ok(); }));
  });
  after(async () => { falso.kill(); await h.ponte.app.close(); await h.close(); });

  test('o SDK contra o Ergon de verdade', async () => {
    assert.equal((await req(h, 'PUT', '/api/seguranca/pin', s, { pin: '482915', senha: 'senha-local-123' })).status, 200);
    const codigo = (await req(h, 'POST', '/api/pontes/codigo', s)).json.codigo as string;
    for (let i = 0; i < 50 && !h.ponte.app.server.listening; i++) await new Promise((ok) => setTimeout(ok, 50));
    const hipatia = h.db.get<{ id: string }>("SELECT id FROM agents WHERE workspace_id = ? AND name = 'Hipátia'", s.workspaceId)!.id;
    await roteiro(`http://127.0.0.1:${porta}`, codigo, {
      pin: '482915',
      // o agente chama a ferramenta (o que o motor faria pela rota interna)
      chamar: async (ferramenta) => { const p = h.ponte.pontes.ponte(h.db.get<{ id: string }>('SELECT id FROM pontes WHERE corpo_agente = ?', hipatia)!.id)!; void h.ponte.corpos.chamar(p, hipatia, ferramenta, {}); },
      respondeu: async () => !!h.db.get("SELECT 1 FROM ponte_chamadas WHERE estado = 'feita'"),
      pagamento: async () => {
        recordProposals(h.db, h.bus, s.workspaceId, { conversationId: null, runId: null }, [{ kind: 'aprovacao', pedido: `r${crypto.randomUUID()}`, agente: 'Hipátia', comando: '{"valor":120}', descricao: '', resumo: 'Pagamento.', envio: true, grau: 'pagamento' }]);
        return h.db.get<{ id: string }>("SELECT id FROM agent_proposals WHERE kind = 'aprovacao' AND status = 'proposed' ORDER BY created_at DESC, rowid DESC LIMIT 1")!.id;
      },
    });
  });

  test('o mesmo roteiro contra o Ergon falso', async () => {
    const base = `http://127.0.0.1:${portaFalso}`;
    await roteiro(base, 'TEST-2345', {
      pin: '4826',
      chamar: async (ferramenta) => { await fetch(`${base}/falso/chamar`, { method: 'POST', body: JSON.stringify({ ferramenta, argumentos: {} }) }); },
      respondeu: async () => ((await (await fetch(`${base}/falso/respostas`)).json()) as { respostas: unknown[] }).respostas.length > 0,
      pagamento: async () => 'prp_falso_pagamento',
    });
  });

  test('Loja › Pontes: o catálogo, não verificado', async () => {
    s = await loginAs(h, 'alexandre', 'senha-local-123'); // o roteiro termina bloqueando o sistema
    const r = (await req(h, 'GET', '/api/loja/pontes', s)).json as { pontes: Array<{ id: string; verificada: boolean; repositorio: string }> };
    assert.ok(r.pontes.some((p) => p.id === 'corpo-simulado'));
    assert.ok(r.pontes.every((p) => p.verificada === false && p.repositorio.startsWith('https://')));
  });

  test('o catálogo de pontes passa no conferidor', () => {
    assert.match(execFileSync(process.execPath, [path.join(PONTE, 'conferir-catalogo.mjs')]).toString(), /tudo certo/);
  });
});
