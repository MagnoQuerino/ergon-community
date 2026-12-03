/**
 * rc.50, item 14: aprovação colaborativa. Delegar, em sequência, o primeiro de, quórum (com veto e maioria), por papel,
 * separação de funções, prazo e substituto, ausência, avulso somando a uma regra, o fluxo acima do Livre e o registro.
 */
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { createSession } from '../src/services/auth.ts';
import { gravarNivel } from '../src/services/nivel-aprovacoes.ts';
import { recordProposals } from '../src/services/proposals.ts';
import { throttle } from '../src/security/factors.ts';
import { addPerson, confirmPhrase, harness, req, setupOwner, type Harness, type Session } from './helpers.ts';

describe('fluxos de aprovação', () => {
  let h: Harness; let s: Session;
  const p: Record<string, Session> = {};
  before(async () => {
    throttle.reset(); h = await harness(); s = await setupOwner(h, 'alexandre', 'senha-local-123');
    const nomeCookie = s.cookie.split('=')[0];
    for (const nome of ['Eduardo', 'Carlos', 'Petrusca', 'Ana']) {
      // conta de verdade (a parte da pessoa abre com a senha dela), depois membro do workspace do Alexandre
      const novo = await addPerson(h, nome.toLowerCase(), 'senha-local-123', nome);
      await confirmPhrase(h, novo, novo.recovery);
      const u = novo.userId;
      h.db.run("INSERT INTO memberships (workspace_id, user_id, role, created_at) VALUES (?, ?, 'member', ?)", s.workspaceId, u, new Date().toISOString());
      const t = createSession(h.db, u, s.workspaceId);
      p[nome] = { cookie: `${nomeCookie}=${t.token}`, csrf: t.csrf, workspaceId: s.workspaceId, userId: u };
    }
  });
  after(async () => { await h.close(); });

  /** um cartão de setor novo esperando (sem conversa: quem pediu é o dono) */
  const cartao = (nome: string): string => {
    recordProposals(h.db, h.bus, s.workspaceId, { conversationId: null, runId: null }, [{ kind: 'sector_new', name: nome, description: 'teste' }]);
    return h.db.get<{ id: string }>("SELECT id FROM agent_proposals WHERE workspace_id = ? AND kind = 'sector_new' ORDER BY created_at DESC, rowid DESC LIMIT 1", s.workspaceId)!.id;
  };
  const decidir = (quem: Session, id: string, decision: 'apply' | 'reject' = 'apply') => req(h, 'POST', `/api/proposals/${id}`, quem, { decision });
  const estado = (id: string) => h.db.get<{ status: string }>('SELECT status FROM agent_proposals WHERE id = ?', id)!.status;
  const pessoa = (n: string) => ({ pessoa: p[n].userId });

  test('sem fluxo, nada muda: só quem é dono decide', async () => {
    const id = cartao('Sem fluxo');
    assert.equal((await decidir(p.Eduardo, id)).status, 403);
    assert.equal((await decidir(s, id)).json.status, 'applied');
  });

  test('delegar (avulso): só o Eduardo decide; o dono vê a trilha e não aprova por ele', async () => {
    const id = cartao('Delegado');
    const r = await req(h, 'POST', `/api/proposals/${id}/fluxo`, s, { etapas: [{ quem: [pessoa('Eduardo')], precisa: 1 }] });
    assert.equal(r.status, 200, JSON.stringify(r.json));
    assert.equal(r.json.origem, 'avulso');
    assert.match(r.json.resumo, /0 de 1 aprovaram · falta Eduardo/);
    const dono = await decidir(s, id);
    assert.equal(dono.status, 403);
    assert.match(dono.json.message, /espera Eduardo/);
    const lista = (await req(h, 'GET', '/api/decisions', p.Eduardo)).json.proposals.find((x: { id: string }) => x.id === id);
    assert.equal(lista.fluxo.possoDecidir, true);
    assert.equal((await decidir(p.Eduardo, id)).json.status, 'applied');
    assert.equal(estado(id), 'applied');
  });

  test('em sequência: o segundo só decide depois do primeiro', async () => {
    const id = cartao('Sequência');
    await req(h, 'POST', `/api/proposals/${id}/fluxo`, s, { etapas: [{ quem: [pessoa('Eduardo')], precisa: 1 }, { quem: [pessoa('Carlos')], precisa: 1 }] });
    assert.equal((await decidir(p.Carlos, id)).status, 403, 'Carlos ainda não');
    const um = await decidir(p.Eduardo, id);
    assert.equal(um.json.status, 'proposed');
    assert.match(um.json.result, /etapa 2 de 2.*falta Carlos/);
    assert.equal((await decidir(p.Carlos, id)).json.status, 'applied');
  });

  test('o primeiro de: fecha para os outros', async () => {
    const id = cartao('Primeiro');
    await req(h, 'POST', `/api/proposals/${id}/fluxo`, s, { etapas: [{ quem: [pessoa('Eduardo'), pessoa('Carlos'), pessoa('Ana')], precisa: 1 }] });
    assert.equal((await decidir(p.Ana, id)).json.status, 'applied');
    assert.equal((await decidir(p.Carlos, id)).status, 409);
  });

  test('quórum 2 de 3: uma recusa encerra (padrão); em "maioria", só quando o quórum fica impossível', async () => {
    const veto = cartao('Veto');
    await req(h, 'POST', `/api/proposals/${veto}/fluxo`, s, { etapas: [{ quem: [pessoa('Eduardo'), pessoa('Carlos'), pessoa('Petrusca')], precisa: 2 }] });
    assert.equal((await decidir(p.Eduardo, veto)).json.status, 'proposed');
    assert.equal((await decidir(p.Carlos, veto, 'reject')).json.status, 'rejected');

    const maioria = cartao('Maioria');
    await req(h, 'POST', `/api/proposals/${maioria}/fluxo`, s, { etapas: [{ quem: [pessoa('Eduardo'), pessoa('Carlos'), pessoa('Petrusca')], precisa: 2 }], veto: 'maioria' });
    assert.equal((await decidir(p.Carlos, maioria, 'reject')).json.status, 'proposed', 'ainda dá para chegar a 2');
    assert.equal((await decidir(p.Eduardo, maioria)).json.status, 'proposed');
    assert.equal((await decidir(p.Petrusca, maioria)).json.status, 'applied');

    const impossivel = cartao('Impossível');
    await req(h, 'POST', `/api/proposals/${impossivel}/fluxo`, s, { etapas: [{ quem: [pessoa('Eduardo'), pessoa('Carlos'), pessoa('Petrusca')], precisa: 2 }], veto: 'maioria' });
    await decidir(p.Carlos, impossivel, 'reject');
    assert.equal((await decidir(p.Eduardo, impossivel, 'reject')).json.status, 'rejected');
  });

  test('fluxo impossível é recusado com o motivo; pessoa de fora do workspace também', async () => {
    const id = cartao('Inválido');
    const r = await req(h, 'POST', `/api/proposals/${id}/fluxo`, s, { etapas: [{ quem: [pessoa('Eduardo')], precisa: 2 }] });
    assert.equal(r.status, 400);
    assert.match(r.json.message, /pede 2 aprovações, mas só 1 pessoa pode aprovar/);
    const fora = await req(h, 'POST', `/api/proposals/${id}/fluxo`, s, { etapas: [{ quem: [{ pessoa: `usr_${'0'.repeat(32)}` }], precisa: 1 }] });
    assert.match(fora.json.message, /não é deste workspace/);
    assert.equal((await req(h, 'POST', `/api/proposals/${id}/fluxo`, p.Ana, { etapas: [{ quem: [pessoa('Ana')], precisa: 1 }] })).status, 403, 'só quem pediu ou o dono escolhe');
  });

  test('regra por tipo, com separação de funções e por papel; o avulso soma etapas, nunca tira', async () => {
    const r = await req(h, 'POST', '/api/aprovacoes/fluxos', s, { nome: 'Setores com dois', escopo: { tipos: ['setor'] },
      fluxo: { etapas: [{ quem: [pessoa('Eduardo'), pessoa('Carlos'), { papel: 'dono' }], precisa: 2 }], separacao: true } });
    assert.equal(r.status, 200, JSON.stringify(r.json));
    const id = cartao('Pela regra');
    const t = (await req(h, 'GET', '/api/decisions', s)).json.proposals.find((x: { id: string }) => x.id === id).fluxo;
    assert.equal(t.origem, 'regra');
    assert.deepEqual(t.etapas[0].candidatos.map((c: { nome: string }) => c.nome).sort(), ['Carlos', 'Eduardo'], 'quem pediu (o dono) não conta');
    // o avulso pede também a Ana: soma uma etapa depois da regra
    await req(h, 'POST', `/api/proposals/${id}/fluxo`, s, { etapas: [{ quem: [pessoa('Ana')], precisa: 1 }] });
    await decidir(p.Eduardo, id); await decidir(p.Carlos, id);
    assert.equal(estado(id), 'proposed', 'falta a etapa da Ana');
    assert.equal((await decidir(p.Ana, id)).json.status, 'applied');
    const regras = (await req(h, 'GET', '/api/aprovacoes/fluxos', s)).json;
    assert.match(regras[0].descricao, /2 de \(Eduardo, Carlos, quem é dono\)/);
    assert.equal((await req(h, 'DELETE', `/api/aprovacoes/fluxos/${regras[0].id}`, p.Eduardo)).status, 403, 'membro não mexe nas regras');
    await req(h, 'DELETE', `/api/aprovacoes/fluxos/${regras[0].id}`, s);
  });

  test('o fluxo da empresa vale acima do Livre: a aplicação automática não vota por ninguém', async () => {
    gravarNivel(h.db, s.workspaceId, 'livre');
    const regra = (await req(h, 'POST', '/api/aprovacoes/fluxos', s, { nome: 'Setor com Petrusca', escopo: { tipos: ['setor'] }, fluxo: { etapas: [{ quem: [pessoa('Petrusca')], precisa: 1 }] } })).json.id;
    const id = cartao('Livre');
    // o mesmo caminho do nível livre (app.ts): o dono "aplica" automático; com fluxo, nada acontece
    const auto = h.db.get('SELECT 1 AS x FROM etapas_aprovacao WHERE proposal_id = ?', id);
    assert.equal(auto, undefined, 'o fluxo nasce na primeira olhada ou decisão');
    assert.equal((await decidir(s, id)).status, 403, 'nem o dono pula o fluxo');
    assert.equal((await decidir(p.Petrusca, id)).json.status, 'applied');
    await req(h, 'DELETE', `/api/aprovacoes/fluxos/${regra}`, s);
    gravarNivel(h.db, s.workspaceId, 'equilibrado');
  });

  test('prazo: lembrete e, depois, o substituto também decide; ausência passa ao substituto', async () => {
    const id = cartao('Prazo');
    await req(h, 'POST', `/api/proposals/${id}/fluxo`, s, { etapas: [{ quem: [pessoa('Eduardo')], precisa: 1 }], prazo: { lembrarHoras: 24, subirHoras: 48, substituto: p.Ana.userId } });
    assert.equal((await decidir(p.Ana, id)).status, 403);
    // o relógio: 49 h depois
    const { FluxosAprovacao } = await import('../src/services/fluxos-aprovacao.ts');
    const f = new FluxosAprovacao({ db: h.db, bus: h.bus });
    const r = f.verificarPrazos(Date.now() + 49 * 3_600_000);
    assert.ok(r.lembretes >= 1 && r.subidas >= 1);
    assert.equal((await decidir(p.Ana, id)).json.status, 'applied');

    const ferias = cartao('Férias');
    await req(h, 'POST', `/api/proposals/${ferias}/fluxo`, s, { etapas: [{ quem: [pessoa('Carlos')], precisa: 1 }] });
    assert.equal((await req(h, 'PUT', '/api/aprovacoes/ausencia', p.Carlos, { ate: new Date(Date.now() + 86_400_000).toISOString(), substituto: p.Petrusca.userId })).status, 200);
    assert.equal((await decidir(p.Carlos, ferias)).status, 403, 'ausente passa a vez');
    assert.equal((await decidir(p.Petrusca, ferias)).json.status, 'applied');
    await req(h, 'PUT', '/api/aprovacoes/ausencia', p.Carlos, {});
  });

  test('registro exportável: cada voto, quem, quando e por onde', async () => {
    const csv = await h.app.inject({ method: 'GET', url: '/api/aprovacoes/registro.csv', headers: { cookie: s.cookie } });
    assert.equal(csv.statusCode, 200);
    assert.match(csv.body, /quando;cartão;pedido;etapa;pessoa;decisão;por onde/);
    assert.match(csv.body, /Eduardo;aprovou;app/);
    assert.match(csv.body, /Carlos;recusou;app/);
  });

  test('as pessoas do workspace, com o papel de cada uma (para escolher quem aprova)', async () => {
    const cat = (await req(h, 'GET', '/api/aprovacoes/pessoas', s)).json as Array<{ nome: string; papel: string }>;
    assert.deepEqual(cat.map((x) => x.nome).sort(), ['Alexandre', 'Ana', 'Carlos', 'Eduardo', 'Petrusca']);
    assert.equal(cat.find((x) => x.nome === 'Eduardo')!.papel, 'editor', 'sem o World, pessoa da instalação aprova');
  });
});
