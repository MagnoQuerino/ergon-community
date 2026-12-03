// rc.51, padronização das conversas: o aviso do sistema guarda o código (a tela traduz) sem perder o texto de antes; o
// canal recebe o aviso em texto, no idioma da pessoa; a sala mostra quem está aqui agora e as decisões fixadas.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { addPerson, harness, req, setupOwner, type Harness, type Session } from './helpers.ts';
import { avisarNaConversa, esperandoNoErgon, textoDoAvisoNoCanal } from '../src/services/aviso-conversa.ts';
import { avisoGravado } from '../../shared/avisos-conversa.ts';

let h: Harness; let s: Session; let bia: Session;
const agentes = () => h.db.all<{ id: string; name: string }>("SELECT id, name FROM agents WHERE workspace_id = ? AND status = 'active' ORDER BY coordinator DESC, name", s.workspaceId);

before(async () => {
  h = await harness();
  s = await setupOwner(h, 'rogerio', 'senha-do-rogerio-1');
  bia = await addPerson(h, 'bia', 'senha-da-bia-12345', 'Bia');
});
after(async () => { await h?.close(); });

test('o aviso vai para a tela com o código e os valores; a mensagem de antes (sem código) segue só com o texto', async () => {
  const conv = (await req(h, 'POST', '/api/conversations', s, { agentId: agentes()[0].id })).json as { id: string };
  avisarNaConversa(h.db, null, s.workspaceId, conv.id, 'Card #7: plano em 2 etapas', { c: 'planoDoCard', v: { numero: 7, n: 2, quem: 'Hipátia', lista: '1. a\n2. b' } });
  avisarNaConversa(h.db, null, s.workspaceId, conv.id, 'Aviso antigo, sem código', null);
  const m = (await req(h, 'GET', `/api/conversations/${conv.id}/messages`, s)).json as Array<{ role: string; content: string; aviso?: { c: string; v: Record<string, unknown> } }>;
  const sis = m.filter((x) => x.role === 'system');
  assert.equal(sis.length, 2);
  // os dois gravados no mesmo instante: a ordem entre eles não importa aqui
  const novo = sis.find((x) => x.content === 'Card #7: plano em 2 etapas');
  const antigo = sis.find((x) => x.content === 'Aviso antigo, sem código');
  assert.deepEqual(novo?.aviso, { c: 'planoDoCard', v: { numero: 7, n: 2, quem: 'Hipátia', lista: '1. a\n2. b' } });
  assert.ok(antigo);
  assert.equal(antigo.aviso, undefined);
});

test('no canal, o fim da resposta que não chegou leva a palavra do estado e o porquê; o resto, o texto de sempre', () => {
  assert.equal(textoDoAvisoNoCanal('pt-BR', avisoGravado('falhou', { motivo: 'a equipe não respondeu' }), 'x'), 'Falhou: a equipe não respondeu');
  assert.equal(textoDoAvisoNoCanal('en', avisoGravado('falhou', { motivo: 'no answer' }), 'x'), 'Failed: no answer');
  assert.match(textoDoAvisoNoCanal('pt-BR', avisoGravado('interrompeu', {}), 'x'), /^Cancelado: você interrompeu\.$/);
  assert.match(textoDoAvisoNoCanal('pt-BR', avisoGravado('parou', {}), 'x'), /^Cancelado: /);
  assert.equal(textoDoAvisoNoCanal('pt-BR', avisoGravado('novoAssunto', { trecho: 'oi' }), 'Novo assunto a partir de uma mensagem'), 'Novo assunto a partir de uma mensagem');
  assert.equal(textoDoAvisoNoCanal('pt-BR', null, 'texto de antes'), 'texto de antes');
  assert.equal(esperandoNoErgon('pt-BR'), 'Esperando você no Ergon');
  assert.equal(esperandoNoErgon('en', 3), 'Waiting for you in Ergon (3)');
});

test('sala: quem está aqui agora, e a mensagem fixada como decisão aparece no alto e marcada; leitura e sistema não fixam', async () => {
  const [a1] = agentes();
  const bChave = (await req(h, 'GET', '/api/salas/disponiveis', s)).json?.pessoas?.find((p: { nome: string }) => p.nome === 'Bia')?.chave as string | undefined;
  const sala = (await req(h, 'POST', '/api/salas', s, { nome: 'Decisões', agentes: [a1.name], ...(bChave ? { pessoas: [bChave] } : {}) })).json.id as string;
  await req(h, 'POST', '/api/presence', s);
  const det = (await req(h, 'GET', `/api/salas/${sala}`, s)).json as { eu: string; membros: Array<{ chave: string; agora?: boolean }>; decisoes: unknown[] };
  assert.equal(det.membros.find((x) => x.chave === det.eu)?.agora, true, 'eu, com o app aberto');
  assert.deepEqual(det.decisoes, []);

  const msg = (await req(h, 'POST', `/api/salas/${sala}/mensagens`, s, { texto: 'Fechado: o orçamento sai na sexta.', clientRequestId: 'padrao-0001' })).json.messageId as string;
  assert.ok(msg);
  const r = await req(h, 'POST', `/api/salas/${sala}/mensagens/${msg}/decisao`, s, { fixar: true });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  const d2 = (await req(h, 'GET', `/api/salas/${sala}`, s)).json as { decisoes: Array<{ messageId: string; texto: string; por: string }> };
  assert.equal(d2.decisoes.length, 1);
  assert.equal(d2.decisoes[0].messageId, msg);
  assert.equal(d2.decisoes[0].texto, 'Fechado: o orçamento sai na sexta.');
  const ms = (await req(h, 'GET', `/api/salas/${sala}/mensagens`, s)).json.mensagens as Array<{ id: string; decidida?: boolean }>;
  assert.equal(ms.find((x) => x.id === msg)?.decidida, true);

  // a mensagem do sistema não vira decisão; outra pessoa de fora da sala não fixa nada
  const sis = h.db.get<{ id: string }>("SELECT id FROM messages WHERE conversation_id = ? AND role = 'system' LIMIT 1", sala);
  if (sis) assert.equal((await req(h, 'POST', `/api/salas/${sala}/mensagens/${sis.id}/decisao`, s, { fixar: true })).status, 404);
  if (!bChave) assert.notEqual((await req(h, 'POST', `/api/salas/${sala}/mensagens/${msg}/decisao`, bia, { fixar: false })).status, 200);

  assert.equal((await req(h, 'POST', `/api/salas/${sala}/mensagens/${msg}/decisao`, s, { fixar: false })).status, 200);
  assert.deepEqual((await req(h, 'GET', `/api/salas/${sala}`, s)).json.decisoes, []);
});
