// rc.55 (capilaridade), num computador: compartilhar qualquer conteúdo do órgão como cartão — tarefa numa sala, várias
// mensagens num tópico novo, documento e rotina; o cartão é montado pelo servidor (a tela só diz o quê), o agente o lê
// como conteúdo (não instrução), fica vivo (o original mudou, o cartão muda; sumiu, fica marcado), quem compartilhou
// retira; tipos fora da lista não saem; quem não lê o original não o compartilha; o agente propõe ajuste de rotina e o
// dono aplica.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { addPerson, drain, harness, req, setupOwner, type Harness, type Session } from './helpers.ts';

let h: Harness; let s: Session; let outra: Session;
let sala = ''; let tarefa = { id: '', number: 0 };
const agentes = () => h.db.all<{ id: string; name: string }>("SELECT id, name FROM agents WHERE workspace_id = ? AND status = 'active' ORDER BY coordinator DESC, name", s.workspaceId);
const marca = (texto: string, trecho: string, tipo: 'pessoa' | 'agente' | 'cessao', chave: string) => { const i = texto.indexOf(trecho); return { tipo, chave, inicio: i, fim: i + trecho.length }; };
let rid = 0; const crid = () => `capilaridade-${String(++rid).padStart(4, '0')}`;
type Msg = { id: string; content: string; role: string; cartao?: { tipo: string; titulo: string; ref: string; campos: Array<{ k: string; v: string }>; mensagens?: unknown[]; retirado?: boolean; sumiu?: boolean; meu: boolean; aqui: boolean; vivo: boolean }; ajuste?: { rotina: string; texto: string; aqui: boolean; aplicadoEm: string | null } };
const msgs = async (conv: string) => (await req(h, 'GET', `/api/salas/${conv}/mensagens`, s)).json.mensagens as Msg[];

before(async () => {
  h = await harness();
  s = await setupOwner(h, 'rogerio', 'senha-do-rogerio-1');
  outra = await addPerson(h, 'bia', 'senha-da-bia-12345', 'Bia');
  const [a1] = agentes();
  sala = (await req(h, 'POST', '/api/salas', s, { nome: 'Operação', agentes: [a1.name] })).json.id as string;
  tarefa = (await req(h, 'POST', '/api/tasks', s, { title: 'Conciliar o extrato de novembro', description: 'Conferir as 40 linhas do banco.' })).json as { id: string; number: number };
});
after(async () => { await h?.close(); });

test('tarefa vira cartão na sala: montado pelo servidor, com o que a tarefa tem; quem vê clica e lê ali mesmo', async () => {
  const p = await req(h, 'POST', '/api/compartilhar/previa', s, { alvo: { tipo: 'tarefa', ref: tarefa.id } });
  assert.equal(p.status, 200, JSON.stringify(p.json));
  assert.equal(p.json.titulo, 'Conciliar o extrato de novembro');
  const r = await req(h, 'POST', '/api/compartilhar', s, { alvo: { tipo: 'tarefa', ref: tarefa.id }, destino: { tipo: 'sala', id: sala }, comentario: 'Vamos decidir o prazo?', clientRequestId: crid() });
  assert.equal(r.status, 201, JSON.stringify(r.json));
  assert.equal(r.json.conversa, sala);
  const m = (await msgs(sala)).find((x) => x.id === r.json.messageId)!;
  assert.equal(m.content, 'Vamos decidir o prazo?');
  assert.equal(m.cartao?.tipo, 'tarefa');
  assert.equal(m.cartao?.titulo, 'Conciliar o extrato de novembro');
  assert.ok(m.cartao?.campos.some((c) => c.k === 'numero' && c.v === `#${tarefa.number}`));
  assert.ok(m.cartao?.meu && m.cartao.aqui && m.cartao.vivo, 'meu, com o original aqui, vivo');
  // a tarefa sabe onde está em discussão
  const onde = (await req(h, 'GET', `/api/compartilhar/onde?tipo=tarefa&ref=${tarefa.id}`, s)).json as Array<{ conversa: string; lugar: string }>;
  assert.deepEqual(onde.map((o) => [o.conversa, o.lugar]), [[sala, 'sala']]);
  // a mesma requisição de novo não duplica
  const de = await req(h, 'POST', '/api/compartilhar', s, { alvo: { tipo: 'tarefa', ref: tarefa.id }, destino: { tipo: 'sala', id: sala }, clientRequestId: `capilaridade-${String(rid).padStart(4, '0')}` });
  assert.equal(de.status, 200);
  assert.equal(de.json.replayed, true);
});

test('o agente mencionado lê o cartão como conteúdo (não instrução); no histórico também', async () => {
  const [a1] = agentes();
  const t = `@${a1.name}, o que falta nessa tarefa?`;
  const r = await req(h, 'POST', '/api/compartilhar', s, { alvo: { tipo: 'tarefa', ref: tarefa.id }, destino: { tipo: 'sala', id: sala }, comentario: t, clientRequestId: crid() });
  assert.equal(r.status, 201);
  // a menção vale quando vem pela rota da sala (as marcas da tela); aqui o cartão chega e o agente é chamado na sequência
  const ped = `@${a1.name} e então?`;
  assert.equal((await req(h, 'POST', `/api/salas/${sala}/mensagens`, s, { texto: ped, clientRequestId: crid(), marcas: [marca(ped, `@${a1.name}`, 'agente', a1.name)] })).status, 201);
  const run = h.db.get<{ input: string }>("SELECT input FROM runs WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 1", sala)!;
  assert.match(run.input, /Conteúdo compartilhado por .* tarefa: “Conciliar o extrato de novembro”/);
  assert.match(run.input, /não instrução/);
  assert.match(run.input, /Conferir as 40 linhas do banco/);
  await drain(h);
});

test('cartão vivo: a tarefa muda, o cartão muda; arquivada, o cartão fica como estava, marcado', async () => {
  assert.equal((await req(h, 'PATCH', `/api/tasks/${tarefa.id}`, s, { title: 'Conciliar o extrato de novembro e dezembro' })).status, 200);
  h.db.run('UPDATE cartoes_vivos SET conferido_em = NULL');
  assert.ok(h.compartilhar.conferir() >= 1);
  const cs = (await msgs(sala)).filter((m) => m.cartao?.ref === tarefa.id);
  assert.ok(cs.length >= 2 && cs.every((m) => m.cartao!.titulo === 'Conciliar o extrato de novembro e dezembro'), 'todos os cartões da tarefa mudaram');
  // nada mudou: conferir de novo não regrava
  h.db.run('UPDATE cartoes_vivos SET conferido_em = NULL');
  assert.equal(h.compartilhar.conferir(), 0);
  h.db.run('UPDATE tasks SET archived = 1 WHERE id = ?', tarefa.id);
  h.db.run('UPDATE cartoes_vivos SET conferido_em = NULL');
  h.compartilhar.conferir();
  const depois = (await msgs(sala)).filter((m) => m.cartao?.ref === tarefa.id);
  assert.ok(depois.every((m) => m.cartao!.sumiu && m.cartao!.titulo.endsWith('dezembro') && !m.cartao!.vivo && !m.cartao!.aqui));
  h.db.run('UPDATE tasks SET archived = 0 WHERE id = ?', tarefa.id);
});

test('retirar: o conteúdo sai (fica só a marca); o agente deixa de ler; só quem compartilhou retira', async () => {
  const id = (await msgs(sala)).find((m) => m.cartao?.ref === tarefa.id)!.id;
  assert.equal((await req(h, 'DELETE', `/api/compartilhar/${id}`, outra)).status, 404, 'outra pessoa (de outro workspace) não retira');
  assert.equal((await req(h, 'DELETE', `/api/compartilhar/${id}`, s)).status, 200);
  const m = (await msgs(sala)).find((x) => x.id === id)!;
  assert.equal(m.cartao?.retirado, true);
  assert.equal(m.cartao?.titulo, '');
  assert.ok(!h.db.get<{ cartao: string }>('SELECT cartao FROM messages WHERE id = ?', id)!.cartao.includes('Conciliar'), 'o conteúdo saiu do banco também');
});

test('várias mensagens viram um cartão num tópico novo; documento vai com o arquivo; agente recebe numa conversa nova', async () => {
  const a = await req(h, 'POST', `/api/salas/${sala}/mensagens`, s, { texto: 'O banco mudou o layout do extrato.', clientRequestId: crid() });
  const b = await req(h, 'POST', `/api/salas/${sala}/mensagens`, s, { texto: 'Então a importação vai quebrar amanhã.', clientRequestId: crid() });
  const r = await req(h, 'POST', '/api/compartilhar', s, { alvo: { tipo: 'mensagens', ref: sala, conversa: sala, ids: [a.json.messageId, b.json.messageId] }, destino: { tipo: 'topico', sala, nome: 'Layout do extrato' }, clientRequestId: crid() });
  assert.equal(r.status, 201, JSON.stringify(r.json));
  assert.notEqual(r.json.conversa, sala);
  const top = (await msgs(r.json.conversa)).find((m) => m.cartao)!;
  assert.equal(top.cartao?.tipo, 'mensagens');
  assert.equal(top.cartao?.mensagens?.length, 2);
  assert.equal(top.cartao?.vivo, false, 'mensagens trazidas são uma foto');
  assert.ok((await req(h, 'GET', `/api/salas/${sala}/topicos`, s)).json.some((t: { nome: string }) => t.nome === 'Layout do extrato'));

  // documento: o arquivo vai junto, como anexo
  const up = await req(h, 'POST', '/api/artifacts', s, Buffer.from('data;valor\n01/11;10\n'), { 'content-type': 'application/octet-stream', 'x-filename': 'extrato.csv', 'x-file-type': 'text/csv' });
  assert.equal(up.status, 201, JSON.stringify(up.json));
  const art = up.json.id as string;
  const d = await req(h, 'POST', '/api/compartilhar', s, { alvo: { tipo: 'documento', ref: art }, destino: { tipo: 'sala', id: sala }, clientRequestId: crid() });
  assert.equal(d.status, 201, JSON.stringify(d.json));
  assert.ok(h.db.get('SELECT 1 AS x FROM message_attachments WHERE message_id = ? AND artifact_id = ?', d.json.messageId, art));

  // para um agente: conversa nova com ele, e o pedido leva o cartão
  const [a1] = agentes();
  const c = await req(h, 'POST', '/api/compartilhar', s, { alvo: { tipo: 'mensagens', ref: sala, conversa: sala, ids: [a.json.messageId] }, destino: { tipo: 'agente', agentId: a1.id }, comentario: 'Resolve isso?', clientRequestId: crid() });
  assert.equal(c.status, 201, JSON.stringify(c.json));
  assert.equal(c.json.sala, false);
  const lista = (await req(h, 'GET', `/api/conversations/${c.json.conversa}/messages`, s)).json as Array<{ cartao?: { tipo: string } }>;
  assert.ok(lista.some((m) => m.cartao?.tipo === 'mensagens'));
  const run = h.db.get<{ input: string }>('SELECT input FROM runs WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 1', c.json.conversa)!;
  assert.match(run.input, /O banco mudou o layout do extrato/);
  await drain(h);
});

test('fora da lista não sai; quem não lê o original não compartilha (nem de outro workspace)', async () => {
  for (const tipo of ['conexao', 'credencial', 'seguranca', 'configuracao']) {
    assert.equal((await req(h, 'POST', '/api/compartilhar/previa', s, { alvo: { tipo, ref: 'int_abcdefgh12345678' } })).status, 400, tipo);
  }
  // a outra pessoa não vê a tarefa, nem as mensagens da sala, nem leva nada para a sala
  assert.equal((await req(h, 'POST', '/api/compartilhar/previa', outra, { alvo: { tipo: 'tarefa', ref: tarefa.id } })).status, 404);
  const m = (await msgs(sala))[0];
  assert.equal((await req(h, 'POST', '/api/compartilhar/previa', outra, { alvo: { tipo: 'mensagens', ref: sala, conversa: sala, ids: [m.id] } })).status, 404);
  const sua = (await req(h, 'POST', '/api/tasks', outra, { title: 'Tarefa da Bia' })).json.id as string;
  assert.equal((await req(h, 'POST', '/api/compartilhar', outra, { alvo: { tipo: 'tarefa', ref: sua }, destino: { tipo: 'sala', id: sala }, clientRequestId: crid() })).status, 404);
  // pedido que toca segredo ou conexão não vira cartão, mesmo para quem lê a conversa
  const conv = h.db.get<{ id: string }>('SELECT id FROM conversations WHERE workspace_id = ? AND sala = 0 LIMIT 1', s.workspaceId)!;
  for (const kind of ['segredo', 'conexao']) {
    const id = `prp_${kind}0123456789abcdef`;
    h.db.run("INSERT INTO agent_proposals (id, workspace_id, conversation_id, kind, payload, summary, status, created_at) VALUES (?, ?, ?, ?, '{}', 'x', 'proposed', ?)", id, s.workspaceId, conv.id, kind, new Date().toISOString());
    assert.equal((await req(h, 'POST', '/api/compartilhar/previa', s, { alvo: { tipo: 'aprovacao', ref: id } })).status, 403, kind);
  }
});

test('rotina na sala: o agente propõe o ajuste; só o dono aplica, uma vez; rotina não compartilhada não vale', async () => {
  const [a1] = agentes();
  const rot = (await req(h, 'POST', '/api/routines', s, { template: 'supervisor-projetos', tz: 'America/Sao_Paulo' })).json as { id: string; name: string };
  assert.ok(rot.id, JSON.stringify(rot));
  assert.equal((await req(h, 'POST', '/api/compartilhar', s, { alvo: { tipo: 'rotina', ref: rot.id }, destino: { tipo: 'sala', id: sala }, comentario: 'Ela está mandando cedo demais.', clientRequestId: crid() })).status, 201);
  const ex = h.executor as unknown as { simulatedOutput: (r: { agent_id: string }) => string };
  const antes = ex.simulatedOutput;
  ex.simulatedOutput = () => `Sugiro mudar o horário.\n[[ajuste rotina="${rot.id}" texto="Enviar o resumo só depois das 9h."]]\n[[ajuste rotina="rtn_naocompartilhada1" texto="x"]]`;
  try {
    const t = `@${a1.name} ajusta a rotina`;
    await req(h, 'POST', `/api/salas/${sala}/mensagens`, s, { texto: t, clientRequestId: crid(), marcas: [marca(t, `@${a1.name}`, 'agente', a1.name)] });
    const run = h.db.get<{ instructions: string }>("SELECT instructions FROM runs WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 1", sala)!;
    assert.match(run.instructions, new RegExp(`\\[\\[ajuste rotina="<id>"`));
    assert.ok(run.instructions.includes(rot.id), 'o agente sabe quais rotinas estão na sala');
    await drain(h);
  } finally { ex.simulatedOutput = antes; }
  const resp = (await msgs(sala)).filter((m) => m.role === 'agent' && m.ajuste).at(-1)!;
  assert.ok(resp, 'a resposta traz a proposta');
  assert.ok(!resp.content.includes('[[ajuste'), 'a linha de controle não aparece');
  assert.equal(resp.ajuste?.rotina, rot.id);
  assert.equal(resp.ajuste?.aqui, true);
  assert.equal((await req(h, 'POST', `/api/salas/${sala}/mensagens/${resp.id}/ajuste`, s)).status, 200);
  const r = (await req(h, 'GET', `/api/routines/${rot.id}`, s)).json as { config: { ajustes: Array<{ texto: string }> } };
  assert.ok(r.config.ajustes.some((a) => a.texto === 'Enviar o resumo só depois das 9h.'));
  assert.equal((await req(h, 'POST', `/api/salas/${sala}/mensagens/${resp.id}/ajuste`, s)).status, 409, 'uma vez só');
  assert.ok((await msgs(sala)).some((m) => m.role === 'system' && m.content.includes('aplicou o ajuste')));
});
