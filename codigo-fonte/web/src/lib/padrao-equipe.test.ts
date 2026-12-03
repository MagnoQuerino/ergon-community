/**
 * rc.51 (padronização): a ficha do agente (ponto 8), a central "Aguardando você" (ponto 10) e a legenda da Cidade
 * (ponto 12), montadas com as peças comuns (dicionário de estados, modelo de erro, ícones do catálogo).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { ICONE_DA_FERRAMENTA, estadoDaFerramenta, iconeDaFerramenta, ordenarFerramentas, papeisDoAgente, resumoDaMemoria, trocarPapel } from './ficha-agente.ts';
import { ORDEM_DOS_TIPOS, agruparPorTrabalho, avisosDaCentral, filtroValido, tiposPresentes } from './central-avisos.ts';
import { ESTADOS, TOM_DO_ESTADO } from './estados.ts';
import { FAMILIA } from './cartao-tipo.ts';
import { PATHS } from './icones.ts';
import type { AgentTool, Decisions } from './types.ts';
import { LEGENDA_DA_CIDADE, MARK_ROWS, corDaMarca } from '../iso/marcas.ts';
import { THEMES } from '../iso/theme.ts';
import ptConf from '../i18n/pt/configuracoes.ts';
import ptConversas from '../i18n/pt/conversas.ts';
import enConversas from '../i18n/en/conversas.ts';

const ler = (rel: string) => fs.readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');

// ——— a ficha do agente ———
test('ficha: cada ferramenta tem um ícone desenhado do catálogo, e a ferramenta nova cai no do ajuste', () => {
  for (const [id, icone] of Object.entries(ICONE_DA_FERRAMENTA)) assert.ok(PATHS[icone], `${id}: ícone ${icone}`);
  // todas as ferramentas que a tela sabe nomear têm ícone próprio
  const ids = Object.keys(ptConf).map((k) => /^ferramenta\.([a-z0-9_-]+)\.nome$/.exec(k)?.[1]).filter((x): x is string => !!x);
  assert.ok(ids.length >= 20, 'as ferramentas do dicionário');
  for (const id of ids) assert.notEqual(iconeDaFerramenta(id), 'k-ajuste', `${id} sem ícone`);
  assert.equal(iconeDaFerramenta('de-um-conector'), 'k-ajuste');
});

test('ficha: o estado da ferramenta é uma palavra do dicionário; a que funciona não tem selo e vem primeiro', () => {
  assert.equal(estadoDaFerramenta('disponível'), null);
  assert.equal(estadoDaFerramenta('parcial'), null);
  assert.equal(estadoDaFerramenta('desligada'), 'desligado');
  assert.equal(estadoDaFerramenta('bloqueada'), 'bloqueado');
  assert.equal(estadoDaFerramenta('atualizando'), 'andamento');
  for (const s of ['disponível', 'parcial', 'desligada', 'bloqueada', 'preparado', 'planejado', 'atualizando'] as const) {
    const e = estadoDaFerramenta(s);
    assert.ok(e === null || ESTADOS.includes(e), s);
    assert.notEqual(e, 'voce', 'ferramenta não pede ação da pessoa');
  }
  const t = (id: string, status: AgentTool['status']) => ({ id, status });
  assert.deepEqual(ordenarFerramentas([t('a', 'bloqueada'), t('b', 'disponível'), t('c', 'desligada'), t('d', 'parcial')]).map((x) => x.id), ['b', 'd', 'a', 'c']);
});

test('ficha: "meus papéis" do agente e o toque que liga ou desliga', () => {
  const meus = { revisor: { id: 'agt_aaaaaa', nome: 'Ana' }, checador: null, repetidor: { id: 'agt_bbbbbb', nome: 'Bia' } };
  assert.deepEqual(papeisDoAgente(meus, 'agt_aaaaaa'), ['revisor']);
  assert.deepEqual(papeisDoAgente(meus, 'agt_cccccc'), []);
  assert.deepEqual(papeisDoAgente(null, 'agt_aaaaaa'), []);
  assert.deepEqual(trocarPapel(meus, 'agt_aaaaaa', 'revisor'), { revisor: null }, 'já é: desliga');
  assert.deepEqual(trocarPapel(meus, 'agt_aaaaaa', 'repetidor'), { repetidor: 'agt_aaaaaa' }, 'outro tinha: passa para este');
  assert.deepEqual(trocarPapel(meus, 'agt_aaaaaa', 'checador'), { checador: 'agt_aaaaaa' });
});

test('ficha: a memória em números (anotações e o que espera aprovação)', () => {
  assert.equal(resumoDaMemoria(null), null);
  assert.deepEqual(resumoDaMemoria({ pronta: false, notas: '', pessoa: '', pendentes: [] }), { pronta: false, anotacoes: 0, pendentes: 0 });
  const m = resumoDaMemoria({ pronta: true, notas: '# Notas\n- prefere relatórios curtos\n\n- usa o Drive', pessoa: '* fala inglês', pendentes: [{ id: 'p1', criado: null, alvo: 'notas', itens: [{ acao: 'add', texto: 'x', antes: '' }, { acao: 'add', texto: 'y', antes: '' }] }] });
  assert.deepEqual(m, { pronta: true, anotacoes: 3, pendentes: 2 });
});

test('ficha: a mesma em todo lugar (janela do agente, conversa e Cidade)', () => {
  const w = ler('components/AgentWindow.tsx');
  assert.match(w, /<FichaAgente agentId=\{agentId\}/);
  assert.match(w, /onMemoria=\{\(\) => setTab\('memoria'\)\}/);
  assert.match(ler('components/AgentProfile.tsx'), /<FichaLinhas d=\{/);
  const a = ler('views/AmbienteView.tsx');
  assert.match(a, /<FichaAgente key=\{chatAgent\.id\} agentId=\{chatAgent\.id\}[^\n]*cabecalho/);
  assert.match(a, /setPainel\('ficha'\)/, 'escolher um agente abre a ficha');
  assert.match(ler('components/FichaAgente.tsx'), /<ChipsDeFerramentas tools=\{d\.ferramentas\} \/>/);
});

// ——— "Aguardando você": a central única ———
const dec = (): Decisions => ({
  cards: [{ id: 'tsk_aaaaaa', number: 12, title: 'Contrato', work_state: 'x', agent_id: null, agent_name: 'Ana', updated_at: '', need: 'approval', question: null, external: false, justification: null },
    { id: 'tsk_bbbbbb', number: 13, title: 'Dúvida', work_state: 'x', agent_id: null, agent_name: 'Bia', updated_at: '', need: 'info', question: 'Qual?', external: false, justification: null }],
  proposals: [
    { id: 'pro_111111', kind: 'conexao', summary: 'Enviar e-mail', created_at: '', conversation_id: null, agent_id: null, agent_name: 'Ana', purpose: null, task_id: 'tsk_aaaaaa', task_number: 12 },
    { id: 'pro_222222', kind: 'routine', summary: 'Rotina nova', created_at: '', conversation_id: 'cnv_111111', agent_id: 'agt_111111', agent_name: 'Caio', purpose: null },
    { id: 'pro_333333', kind: 'segredo', summary: 'A senha do banco', created_at: '', conversation_id: 'cnv_111111', agent_id: 'agt_111111', agent_name: 'Caio', purpose: null },
    { id: 'pro_444444', kind: 'purge', summary: 'Apagar de vez', created_at: '', conversation_id: null, agent_id: null, agent_name: null, purpose: null },
  ],
  waiting: [{ id: 'run_111111', conversation_id: 'cnv_222222', agent_id: 'agt_222222', agent_name: 'Davi', created_at: '' }],
  linkList: [{ id: 'lnk_111111', task_id: 'tsk_cccccc', number: 20, title: 'Outro', related_number: 21, related_title: 'Mesmo', reason: 'parecido' }],
  ruleList: [{ id: 'rul_111111', text: 'Nunca pagar sem aprovar', created_at: '' }],
  total: 9, links: 1, rules: 1, refusedRoutines: [],
});

test('central: cada pedido vira um aviso com o tipo do catálogo, sem perder nenhum', () => {
  const d = dec();
  const avisos = avisosDaCentral(d);
  assert.equal(avisos.length, d.cards.length + d.proposals.length + d.waiting.length + d.linkList.length + d.ruleList.length, 'nada some');
  const tipo = (chave: string) => avisos.find((a) => a.chave === chave)?.tipo;
  assert.equal(tipo('card:tsk_aaaaaa'), 'tarefa');
  assert.equal(tipo('card:tsk_bbbbbb'), 'pergunta', 'o card que pede informação é pergunta');
  assert.equal(tipo('proposta:pro_111111'), 'conta');
  assert.equal(tipo('proposta:pro_222222'), 'rotina');
  assert.equal(tipo('proposta:pro_333333'), 'chave');
  assert.equal(tipo('proposta:pro_444444'), 'apagar');
  assert.equal(tipo('espera:run_111111'), 'pergunta');
  assert.equal(tipo('regra:rul_111111'), 'regra');
  assert.equal(avisos.find((a) => a.chave === 'proposta:pro_222222')?.origem, 'rotina');
  // cada tipo tem ícone desenhado, cor de família e nome nas duas línguas
  for (const t of ORDEM_DOS_TIPOS) {
    assert.ok(PATHS[`k-${t}`], `ícone k-${t}`);
    assert.ok(FAMILIA[t], `família de ${t}`);
    for (const d2 of [ptConversas, enConversas]) assert.ok((d2 as Record<string, unknown>)[`cartao.tipo.${t}`], `cartao.tipo.${t}`);
  }
});

test('central: agrupada pelo trabalho (o card, a conversa; a equipe por último) e filtrada por tipo', () => {
  const avisos = avisosDaCentral(dec());
  const g = agruparPorTrabalho(avisos);
  const chaves = g.map((x) => x.trabalho.chave);
  assert.equal(chaves[chaves.length - 1], 'equipe');
  const card = g.find((x) => x.trabalho.chave === 'card:tsk_aaaaaa')!;
  assert.deepEqual(card.avisos.map((a) => a.chave), ['card:tsk_aaaaaa', 'proposta:pro_111111'], 'o pedido de conta do card fica junto do card');
  assert.equal(card.trabalho.numero, 12); assert.equal(card.trabalho.titulo, 'Contrato');
  const conversa = g.find((x) => x.trabalho.chave === 'conversa:cnv_111111')!;
  assert.deepEqual(conversa.avisos.map((a) => a.id), ['pro_222222', 'pro_333333']);
  assert.equal(conversa.trabalho.nome, 'Caio');
  assert.deepEqual(g.find((x) => x.trabalho.chave === 'equipe')!.avisos.map((a) => a.id), ['pro_444444', 'rul_111111']);
  // o filtro
  const perguntas = agruparPorTrabalho(avisos, 'pergunta').flatMap((x) => x.avisos.map((a) => a.chave));
  assert.deepEqual(perguntas, ['card:tsk_bbbbbb', 'espera:run_111111']);
  assert.deepEqual(agruparPorTrabalho(avisos, 'salas'), []);
  const tipos = tiposPresentes(avisos);
  assert.equal(tipos[0].tipo, 'pergunta'); assert.equal(tipos[0].n, 2);
  assert.equal(tipos.reduce((n, x) => n + x.n, 0), avisos.length);
  // o tipo escolhido que acabou volta para "todos"
  assert.equal(filtroValido('pagamento', avisos, 0), 'todos');
  assert.equal(filtroValido('regra', avisos, 0), 'regra');
  assert.equal(filtroValido('salas', avisos, 0), 'todos');
  assert.equal(filtroValido('salas', avisos, 2), 'salas');
});

test('central: "Aguardando você" e a Central de Trabalho usam a mesma central, com os ícones do catálogo', () => {
  const d = ler('components/DecisionsPanel.tsx');
  assert.match(d, /const grupos = agruparPorTrabalho\(avisos, filtro\);/);
  assert.match(d, /className="central-filtro"/);
  assert.match(d, /<Icon name=\{`k-\$\{tipo\}`\}/);
  assert.doesNotMatch(d, /icone=\{p\.kind === 'question' \? 'help'/, 'os ícones antigos saíram');
  assert.match(d, /<ErroCartao titulo=\{t\('servidor\.central\.naoFoi'\)\}/);
  const c = ler('components/CentralTrabalho.tsx');
  assert.match(c, /<DecisionsPanel inline \/>/);
  assert.match(c, /fora=\{naCentral\}/, 'os cards que a central já mostra não repetem');
});

// ——— a legenda da Cidade ———
test('cidade: a legenda tem as marcas da cena com as palavras do dicionário; só "Esperando você" no amarelo', () => {
  assert.deepEqual(LEGENDA_DA_CIDADE.map((l) => l.estado), ['fila', 'andamento', 'voce']);
  for (const l of LEGENDA_DA_CIDADE) assert.ok(MARK_ROWS[l.marca], l.marca);
  assert.equal(TOM_DO_ESTADO.voce, 'atencao');
  for (const th of Object.values(THEMES)) {
    const amarelo = th.marks.attention;
    assert.equal(corDaMarca(th, 'waiting'), amarelo, 'esperando você: o amarelo de atenção');
    assert.notEqual(corDaMarca(th, 'attention'), amarelo, 'a fila não usa o amarelo');
    assert.notEqual(corDaMarca(th, 'working'), amarelo);
  }
  const e = ler('iso/engine.ts');
  assert.match(e, /c: corDaMarca\(th, rt\.visual\)/, 'a cena pinta com a mesma cor da legenda');
  assert.match(ler('views/AmbienteView.tsx'), /<LegendaCidade themeId=\{themeId\} \/>/);
});

// ——— a folha da frente ———
test('a folha padrao/equipe.css: entra uma vez, só com os tokens de styles.css, sem largura fixa que role no celular', () => {
  const main = ler('main.tsx');
  assert.equal((main.match(/import '\.\/padrao\/equipe\.css';/g) ?? []).length, 1);
  const base = ler('styles.css');
  const folha = ler('padrao/equipe.css').replace(/\/\*[\s\S]*?\*\//g, '');
  const definidos = new Set([...base.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]));
  for (const m of folha.matchAll(/(--[\w-]+)\s*:/g)) definidos.add(m[1]);
  const usados = [...new Set([...folha.matchAll(/var\((--[\w-]+)\)/g)].map((m) => m[1]))]; // com reserva (var(--x, y)), vale a reserva
  assert.deepEqual(usados.filter((v) => !definidos.has(v)), [], 'token que não existe');
  assert.doesNotMatch(folha, /#[0-9a-f]{3,8}\b/i, 'cor escrita à mão (use os tokens dos temas)');
  assert.doesNotMatch(folha, /(?:^|[;{\s])(?:min-)?width:\s*\d{3,}px/, 'largura fixa');
});
