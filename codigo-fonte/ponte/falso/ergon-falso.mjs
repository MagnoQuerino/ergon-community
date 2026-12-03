#!/usr/bin/env node
// Ergon falso (fake Ergon): imita a Ponte para testar uma ponte sem instalar o Ergon. Fala inglês em /bridge/v1 (o padrão)
// e português em /ponte/v1, com o mesmo dicionário do Ergon de verdade. Precisa do Node 24 (roda o .ts do servidor).
//
//   node ponte/falso/ergon-falso.mjs [porta]        (padrão 8788)
//
// - Código de pareamento: TEST-2345 (qualquer nome e tipo).
// - PIN do grau máximo: 4826 (o cartão "Pagar fornecedor" é de grau máximo).
// - O agente responde "Recebi: <texto>" meio segundo depois (evento agente.disse; com esperar: true, vem junto).
// - "Ergon, bloquear sistema" devolve { bloqueado: true }.
// - Corpo: POST /fake/call { tool, arguments } (ou /falso/chamar) faz o agente chamar uma ferramenta do corpo (body.call);
//   GET /fake/answers (ou /falso/respostas) mostra o que a ponte respondeu.
// Não é o Ergon: é só o contrato, para o autor testar sozinho. Tudo fica na memória.
import crypto from 'node:crypto';
import http from 'node:http';
import { caminhoEmPortugues, erroEmIngles, eventoEmIngles, paraIngles, paraPortugues } from '../../server/src/services/ponte/ingles.ts';

const PORTA = Number(process.argv[2] ?? process.env.PORTA ?? 8788);
const CODIGO = 'TEST2345';
const PIN = '4826';
const tokens = new Map();
const eventos = [];
const respostas = [];
let ferramentas = [];
let encarnado = null;
const desafios = new Map();
const sal = crypto.randomBytes(16);
const cartoes = [
  { id: 'prp_falso_pagamento', tipo: 'pagamento', titulo: 'Pagar fornecedor (R$ 120)', topicos: [], grau: 'pagamento', criado_em: new Date().toISOString() },
  { id: 'prp_falso_setor', tipo: 'setor', titulo: 'Criar o setor Vendas', topicos: [], grau: null, criado_em: new Date().toISOString() },
];
const AGENTES = [
  { id: 'agt_falso_aristoteles', nome: 'Aristóteles', cor: '#1F5B6B', setor: 'Coordenação', funcao: 'Coordenação', coordenador: true },
  { id: 'agt_falso_hipatia', nome: 'Hipátia', cor: '#7A4FB5', setor: 'Pesquisa', funcao: 'Pesquisa e arquivos', coordenador: false },
  { id: 'agt_falso_arquimedes', nome: 'Arquimedes', cor: '#B5651D', setor: 'Programação', funcao: 'Código e automações', coordenador: false },
];
const cards = [{ id: 'tsk_falso_1', numero: 1, titulo: 'Relatório de vendas', coluna: 'Fazendo', responsavel: 'Hipátia', prazo: null, concluido: false }];

const evento = (tipo, dados) => { eventos.push({ id: eventos.length + 1, tipo, dados, em: new Date().toISOString() }); };
// res.ingles: o pedido veio por /bridge/v1 (a resposta sai em inglês)
const json = (res, status, corpo) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(res.ingles ? paraIngles(corpo) : corpo)); };
const erro = (res, status, codigo, mensagem) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(res.ingles ? erroEmIngles(codigo, mensagem) : { error: codigo, message: mensagem })); };

http.createServer(async (req, res) => {
  const pt = caminhoEmPortugues(req.url ?? '/');
  res.ingles = pt.ingles;
  const url = new URL(pt.url, 'http://falso');
  for (const [en, ptq] of [['since', 'desde'], ['limit', 'limite']]) if (url.searchParams.has(en) && !url.searchParams.has(ptq)) url.searchParams.set(ptq, url.searchParams.get(en));
  let corpo = {};
  if (req.method !== 'GET') { let b = ''; for await (const p of req) b += p; try { corpo = b ? JSON.parse(b) : {}; } catch { return erro(res, 400, 'json', 'JSON inválido'); } }
  if (url.pathname.startsWith('/ponte/v1/')) corpo = paraPortugues(corpo, { tipoDaPonte: url.pathname === '/ponte/v1/parear' });
  // /fake/call e /fake/answers: os mesmos atalhos de teste em inglês
  const rota = `${req.method} ${url.pathname.replace(/^\/fake\/call$/, '/falso/chamar').replace(/^\/fake\/answers$/, '/falso/respostas')}`;
  console.log(rota);
  if (rota === 'GET /ponte/v1/compat') return json(res, 200, { api: 'ponte', versao: 1, fake: true, faces: { rest: true, eventos: true, sse: true }, recursos: ['parear', 'estado', 'eventos', 'falar', 'esperar', 'cards', 'cartoes', 'pin', 'corpo'] });
  if (rota === 'POST /ponte/v1/parear') {
    if (String(corpo.codigo ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '') !== CODIGO) return erro(res, 400, 'codigo', 'Código inválido (no Ergon falso é TEST-2345).');
    const token = `ergp_${crypto.randomBytes(32).toString('base64url')}`;
    const ponte = { id: `pnt_falso_${tokens.size + 1}`, nome: String(corpo.nome ?? 'Ponte'), tipo: corpo.tipo ?? 'outro', nivel: 'total', grau_maximo: corpo.teclado === false ? 'sem_pin' : 'pin', escopos: ['estado:ler', 'eventos:ler', 'conversa', 'quadro', 'aprovar', 'rotinas', 'desfazer', 'corpo'], teclado: corpo.teclado !== false, faces: ['rest', 'eventos'] };
    tokens.set(token, ponte);
    return json(res, 200, { token, ponte });
  }
  if (rota === 'POST /falso/chamar') {
    corpo = paraPortugues(corpo);
    const chamada = `pch_falso_${crypto.randomBytes(6).toString('hex')}`;
    evento('corpo.chamada', { ponte: [...tokens.values()].at(-1)?.id ?? null, chamada, ferramenta: corpo.ferramenta, argumentos: corpo.argumentos ?? {} });
    return json(res, 200, { chamada });
  }
  if (rota === 'GET /falso/respostas') return json(res, 200, { respostas });

  const ponte = tokens.get(String(req.headers.authorization ?? '').replace(/^Bearer\s+/, ''));
  if (!ponte) return erro(res, 401, 'token', 'Mande o token da ponte: Authorization: Bearer ergp_…');
  if (rota === 'GET /ponte/v1/eu') return json(res, 200, { ponte, pessoa: { nome: 'Pessoa de teste' } });
  if (rota === 'GET /ponte/v1/estado') {
    return json(res, 200, { workspace: { nome: 'Ergon falso' }, pessoa: { nome: 'Pessoa de teste' },
      agentes: AGENTES.map((a) => ({ ...a, estado: encarnado === a.id ? 'em_corpo' : a.nome === 'Hipátia' ? 'trabalhando' : 'ocioso', corpo: encarnado === a.id ? ponte.nome : null })),
      quadro: { colunas: [{ id: 'col_1', nome: 'A fazer' }, { id: 'col_2', nome: 'Fazendo' }, { id: 'col_3', nome: 'Feito' }], cards }, aguardando_voce: cartoes, rotinas: [],
      cidade: { predios: [{ chave: 'stoa', significado: 'trabalho da equipe' }, { chave: 'agora', significado: 'reunião e conversa em grupo' }] } });
  }
  if (rota === 'GET /ponte/v1/eventos') {
    const desde = url.searchParams.has('desde') ? Number(url.searchParams.get('desde')) : null;
    if (!String(req.headers.accept ?? '').includes('text/event-stream')) {
      if (desde === null) return json(res, 200, { eventos: [], proximo: eventos.length });
      const lista = eventos.filter((e) => e.id > desde).slice(0, 200);
      return json(res, 200, { eventos: lista, proximo: lista.at(-1)?.id ?? desde });
    }
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' });
    let cursor = desde ?? eventos.length;
    const mandar = () => {
      for (const e of eventos.filter((x) => x.id > cursor)) {
        const x = res.ingles ? eventoEmIngles(e) : e;
        res.write(`id: ${e.id}\nevent: ${x.type ?? e.tipo}\ndata: ${JSON.stringify(x)}\n\n`); cursor = e.id;
      }
    };
    mandar();
    const t = setInterval(mandar, 200);
    req.on('close', () => clearInterval(t));
    return;
  }
  if (rota === 'POST /ponte/v1/falar') {
    const texto = String(corpo.texto ?? '');
    if (!texto) return erro(res, 400, 'validacao', 'texto é obrigatório');
    if (corpo.origem !== 'terceiro' && /^(ergon|arist[oó]teles)[,\s]+bloquear (o )?sistema$/i.test(texto.trim())) return json(res, 200, { bloqueado: true, mensagem: 'Ergon bloqueado para você.' });
    const ag = AGENTES.find((a) => a.id === corpo.agente || a.nome.toLowerCase() === String(corpo.agente ?? '').toLowerCase()) ?? AGENTES[0];
    const conversa = `cnv_falso_${ag.id}`;
    const resposta = `Recebi: ${texto.slice(0, 200)}`;
    setTimeout(() => evento('agente.disse', { conversa, mensagem: `msg_${crypto.randomBytes(6).toString('hex')}`, agente: { id: ag.id, nome: ag.nome }, texto: resposta, ...(corpo.voz ? { voz: true, fala: resposta } : {}) }), 500);
    return json(res, 200, { conversa, mensagem: `msg_falso`, fila: false, agente: { id: ag.id, nome: ag.nome }, ...(corpo.esperar ? { resposta } : {}) });
  }
  if (rota === 'POST /ponte/v1/cards') {
    const c = { id: `tsk_falso_${cards.length + 1}`, numero: cards.length + 1, titulo: String(corpo.titulo ?? ''), coluna: 'A fazer', responsavel: null, prazo: null, concluido: false };
    cards.push(c); evento('tarefa.mudou', { card: c.id });
    return json(res, 200, { id: c.id, number: c.numero });
  }
  if (req.method === 'POST' && /^\/ponte\/v1\/cards\/[^/]+\/comentarios$/.test(url.pathname)) return json(res, 200, { ok: true });
  if (rota === 'GET /ponte/v1/pin/desafio') {
    const d = crypto.randomBytes(24).toString('base64url');
    desafios.set(d, Date.now() + 120_000);
    return json(res, 200, { desafio: d, sal: sal.toString('base64'), scrypt: { N: 32768, r: 8, p: 1, tamanho: 32 }, expira_em: new Date(Date.now() + 120_000).toISOString() });
  }
  const decidir = /^\/ponte\/v1\/cartoes\/([^/]+)\/decidir$/.exec(url.pathname);
  if (req.method === 'POST' && decidir) {
    const c = cartoes.find((x) => x.id === decidir[1]);
    if (!c) return erro(res, 404, 'not_found', 'cartão não encontrado');
    if (corpo.decisao === 'aprovar' && c.grau && ponte.grau_maximo !== 'sem_pin') {
      if (!corpo.pin) return erro(res, 403, 'precisa_pin', 'É grau máximo: mande a prova do PIN (no Ergon falso, 4826).');
      if (!desafios.has(corpo.pin.desafio)) return erro(res, 403, 'precisa_pin', 'Desafio desconhecido ou usado.');
      desafios.delete(corpo.pin.desafio);
      const chave = crypto.scryptSync(PIN, sal, 32, { N: 32768, r: 8, p: 1, maxmem: 256 * 32768 * 8 });
      if (crypto.createHmac('sha256', chave).update(corpo.pin.desafio).digest('hex') !== corpo.pin.prova) return erro(res, 403, 'pin_errado', 'PIN errado.');
    }
    cartoes.splice(cartoes.indexOf(c), 1);
    evento('aprovacao.decidida', { cartao: c.id, resultado: corpo.decisao === 'aprovar' ? 'aplicado' : 'recusado' });
    return json(res, 200, { status: corpo.decisao === 'aprovar' ? 'applied' : 'rejected' });
  }
  if (rota === 'PUT /ponte/v1/corpo/ferramentas') { ferramentas = (corpo.ferramentas ?? []).map((f) => ({ classe: 'escrita', fisico: false, sempre_perguntar: false, descricao: '', parametros: {}, ...f })); return json(res, 200, { ferramentas }); }
  if (rota === 'GET /ponte/v1/corpo/ferramentas') return json(res, 200, { ferramentas });
  if (rota === 'POST /ponte/v1/corpo/encarnar') {
    const ag = AGENTES.find((a) => a.id === corpo.agente || a.nome.toLowerCase() === String(corpo.agente ?? '').toLowerCase());
    if (!ag) return erro(res, 404, 'agente', 'Agente não encontrado.');
    encarnado = ag.id; evento('corpo.encarnado', { ponte: ponte.id, agente: { id: ag.id, nome: ag.nome } });
    return json(res, 200, { ok: true, agente: { id: ag.id, nome: ag.nome } });
  }
  if (rota === 'POST /ponte/v1/corpo/desencarnar') { encarnado = null; return json(res, 200, { ok: true }); }
  const cham = /^\/ponte\/v1\/corpo\/chamadas\/([^/]+)$/.exec(url.pathname);
  if (req.method === 'POST' && cham) { respostas.push({ chamada: cham[1], ...corpo }); return json(res, 200, { ok: true }); }
  if (rota === 'POST /ponte/v1/corpo/eventos') {
    if (!corpo.relevante) return json(res, 200, { acordou: false, motivo: 'nao_relevante' });
    if (!encarnado) return json(res, 200, { acordou: false, motivo: 'sem_agente' });
    const ag = AGENTES.find((a) => a.id === encarnado);
    setTimeout(() => evento('agente.disse', { conversa: `cnv_falso_${ag.id}`, agente: { id: ag.id, nome: ag.nome }, texto: `Vi: ${corpo.tipo}` }), 300);
    return json(res, 200, { acordou: true, motivo: 'ok' });
  }
  if (rota === 'POST /ponte/v1/desfazer' || rota === 'POST /ponte/v1/refazer') return json(res, 200, { nada: true });
  return erro(res, 404, 'rota', `O Ergon falso não tem ${rota}.`);
}).listen(PORTA, '127.0.0.1', () => console.log(`Ergon falso em http://127.0.0.1:${PORTA} (código TEST-2345, PIN 4826)`));
