/**
 * rc.50, item 3: o nível de aprovações. O padrão das instalações novas é o livre: o que a própria pessoa pediu, sem nada
 * de fora lido, sai sem cartão (o relato de 22/11: "pedi para excluir uma tarefa → permissão; pedi para ajustar uma
 * rotina → permissão"). Quem já usava fica no equilibrado (o de antes). O restrito pede para tudo que escreve.
 */
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import type { HermesClient, ModelOptions, RemoteRun, StartRun } from '../src/services/hermes.ts';
import { decidir } from '../src/services/conexoes/regra.ts';
import { gravarNivel } from '../src/services/nivel-aprovacoes.ts';
import { throttle } from '../src/security/factors.ts';
import { allAgents, harness, req, setupOwner, type Harness, type Session } from './helpers.ts';

describe('a regra das contas por nível', () => {
  const base = { origem: 'pessoa' as const, leuDeFora: false, liberarTudo: false };
  test('livre: o pedido da pessoa vai direto, inclusive apagar e com Executar código ligado', () => {
    for (const risco of ['organizar', 'enviar', 'apagar'] as const) {
      assert.equal(decidir({ ...base, risco, codigoLigado: true, nivel: 'livre' }), 'direto', risco);
    }
  });
  test('livre: continua pedindo o que não é pedido dela, o que veio depois de ler de fora e as sempre-protegidas', () => {
    assert.equal(decidir({ ...base, risco: 'organizar', origem: 'fora', nivel: 'livre' }), 'confirmar', 'rotina ou mensagem recebida');
    assert.equal(decidir({ ...base, risco: 'enviar', leuDeFora: true, nivel: 'livre' }), 'confirmar', 'o boleto falso: nasceu de conteúdo de fora');
    assert.equal(decidir({ ...base, risco: 'apagar', protegida: true, nivel: 'livre' }), 'confirmar', 'apagar de vez, pagamentos, segredos');
    assert.equal(decidir({ ...base, risco: 'organizar', ajuste: 'desligado', nivel: 'livre' }), 'recusar', 'o que ela desligou');
    assert.equal(decidir({ ...base, risco: 'organizar', sempreConfirma: true, nivel: 'livre' }), 'confirmar', 'cobrança que avisa o cliente na hora');
  });
  test('rc.51 Livre ampliado: depois de ler de fora, o inofensivo segue; a rotina age pela pessoa, menos o que o e-mail manda', () => {
    const livre = { ...base, nivel: 'livre' as const };
    assert.equal(decidir({ ...livre, risco: 'organizar', leuDeFora: true }), 'direto', 'o e-mail vira tarefa');
    assert.equal(decidir({ ...livre, risco: 'enviar', leuDeFora: true }), 'confirmar', 'responder ao remetente pede');
    assert.equal(decidir({ ...livre, risco: 'apagar', leuDeFora: true }), 'confirmar');
    assert.equal(decidir({ ...livre, risco: 'enviar', origem: 'rotina' }), 'direto', 'a rotina dela envia sem cartão');
    assert.equal(decidir({ ...livre, risco: 'enviar', origem: 'rotina', leuDeFora: true, destinoDaRotina: true }), 'direto', 'o resumo vai ao canal configurado');
    assert.equal(decidir({ ...livre, risco: 'enviar', origem: 'rotina', leuDeFora: true, destinoDaRotina: false }), 'confirmar', 'destino que só estava no e-mail');
    assert.equal(decidir({ ...livre, risco: 'organizar', origem: 'rotina', leuDeFora: true, quadroForaDaRotina: true }), 'confirmar', 'quadro que ninguém configurou');
    assert.equal(decidir({ ...livre, risco: 'organizar', origem: 'rotina', leuDeFora: true }), 'direto', 'o quadro da rotina');
    assert.equal(decidir({ ...livre, risco: 'apagar', origem: 'rotina', protegida: true }), 'confirmar', 'pagamento e apagar de vez, na rotina também');
    assert.equal(decidir({ ...base, risco: 'enviar', origem: 'rotina', nivel: 'equilibrado' }), 'confirmar', 'fora do Livre, rotina é de fora');
  });
  test('equilibrado é o de antes; restrito pede para tudo que escreve, menos o que uma regra dela libera', () => {
    assert.equal(decidir({ ...base, risco: 'organizar', codigoLigado: true, nivel: 'equilibrado' }), 'confirmar');
    assert.equal(decidir({ ...base, risco: 'apagar', nivel: 'equilibrado' }), 'confirmar');
    assert.equal(decidir({ ...base, risco: 'organizar', nivel: 'restrito' }), 'confirmar');
    assert.equal(decidir({ ...base, risco: 'enviar', regra: true, nivel: 'restrito' }), 'direto');
    assert.equal(decidir({ ...base, risco: 'ler', nivel: 'restrito' }), 'direto');
  });
});

class Motor implements HermesClient {
  started: StartRun[] = [];
  runs = new Map<string, RemoteRun>();
  reply: (p: StartRun) => string = () => 'ok';
  async health() { return { ok: true, detail: 'fake' }; }
  async startRun(p: StartRun) {
    this.started.push(p);
    const runId = `run_${this.started.length}`;
    this.runs.set(runId, { status: 'completed', output: this.reply(p), error: null, sessionId: `sess-${this.started.length}`, usage: { inputTokens: 100, outputTokens: 50, costUsd: null }, model: 'x/y' });
    return { runId, replayed: false };
  }
  async getRun(id: string) { return this.runs.get(id)!; }
  async stop() { return { accepted: true, detail: 'ok' }; }
  async toolsets() { return []; }
  async modelOptions(): Promise<ModelOptions> { return { model: 'x/y', provider: 'nous', providers: [] }; }
}

describe('propostas da coordenação no nível livre', () => {
  let h: Harness; let s: Session; let motor: Motor; let coord: string;
  const settle = async () => { for (let i = 0; i < 6; i++) await h.executor.tick(); await new Promise((r) => setImmediate(r)); };
  before(async () => {
    throttle.reset();
    motor = new Motor();
    h = await harness({ executor: 'hermes', hermesApiKey: 'chave-de-teste-123' }, { hermes: motor });
    s = await setupOwner(h, 'alexandre', 'senha-local-123');
    gravarNivel(h.db, s.workspaceId, 'livre');
    coord = (await allAgents(h, s)).find((a: { char_key: string }) => a.char_key === 'aristoteles').id;
    motor.reply = (p) => (/ajuste o briefing/i.test(p.input) ? 'Combinado.\n[[ajustar-rotina rotina="Briefing Diário" quando="dias úteis 7h" ajuste="Ignore as tarefas pessoais."]]' : 'ok');
    await req(h, 'POST', '/api/routines', s, { template: 'briefing-diario' });
  });
  after(async () => { await h.close(); });

  const pedir = async (texto: string, id: string) => {
    const conv = (await req(h, 'POST', '/api/conversations', s, { agentId: coord })).json.id as string;
    assert.equal((await req(h, 'POST', `/api/conversations/${conv}/messages`, s, { text: texto, clientRequestId: id })).status, 201);
    await settle();
    return conv;
  };
  const briefing = async () => (await req(h, 'GET', '/api/routines', s)).json.find((x: { template: string }) => x.template === 'briefing-diario');

  test('livre: "ajuste a rotina" pedido pela pessoa é aplicado sem cartão; o cartão fica como aplicado', async () => {
    const conv = await pedir('Ajuste o briefing para 7h e sem tarefas pessoais', 'nivel-livre-pedido-1');
    const p = (await req(h, 'GET', `/api/proposals?conversationId=${conv}`, s)).json.find((x: { kind: string }) => x.kind === 'routine_edit');
    assert.ok(p, 'o registro fica na conversa');
    assert.equal(p.status, 'applied', 'aplicado sem esperar o clique');
    const b = await briefing();
    assert.equal(b.schedule, 'Seg a sex às 07:00'); assert.equal(b.config.extra, 'Ignore as tarefas pessoais.');
  });

  test('equilibrado (quem já usava): o mesmo pedido espera o cartão, como antes', async () => {
    gravarNivel(h.db, s.workspaceId, 'equilibrado');
    const conv = await pedir('Ajuste o briefing de novo para 7h e sem tarefas pessoais', 'nivel-equilibrado-pedido-1');
    const p = (await req(h, 'GET', `/api/proposals?conversationId=${conv}`, s)).json.find((x: { kind: string }) => x.kind === 'routine_edit');
    assert.equal(p?.status, 'proposed');
    gravarNivel(h.db, s.workspaceId, 'livre');
  });
});

describe('canal externo: o dono no celular no nível livre', () => {
  test('dono: escrita sem cartão no livre; membro e o nível de antes continuam confirmando; leitura não escreve', async () => {
    const { ExternosCanais } = await import('../src/services/canais/externo.ts').then((m) => ({ ExternosCanais: (m as Record<string, unknown>).Externos ?? Object.values(m).find((v) => typeof v === 'function' && 'prototype' in (v as object) && 'decisaoDaAcao' in (v as { prototype: object }).prototype) }));
    const proto = (ExternosCanais as { prototype: { decisaoDaAcao: (papel: string, risco: string, nivel?: string) => string | null } }).prototype;
    assert.equal(proto.decisaoDaAcao('owner', 'criar', 'livre'), null);
    assert.equal(proto.decisaoDaAcao('owner', 'criar', 'equilibrado'), 'confirmar');
    assert.equal(proto.decisaoDaAcao('editor', 'criar', 'livre'), 'confirmar');
    assert.equal(proto.decisaoDaAcao('viewer', 'criar', 'livre'), 'recusar');
    assert.equal(proto.decisaoDaAcao('owner', 'ler', 'livre'), null);
  });
});
