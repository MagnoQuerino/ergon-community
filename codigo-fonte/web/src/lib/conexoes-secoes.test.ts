// rc.51 (padronização, ponto 5): Conexões numa grade com o selo do dicionário, e cada aplicativo com as mesmas seções,
// na mesma ordem: Contas, O que os agentes podem fazer, Regras, Registro.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ESTADOS } from './estados.ts';
import { ICONE_DA_SECAO, SECOES_DO_APP, estadoDaAcao, estadoDaConexao, estadoDoCanal, regraSemAprovacao, regrasDoApp, registroDoApp } from './conexoes-secoes.ts';
import { PATHS } from './icones.ts';
import pt from '../i18n/pt/conexoes.ts';
import en from '../i18n/en/conexoes.ts';

const view = readFileSync(new URL('../views/ConexoesView.tsx', import.meta.url), 'utf8');

test('o selo de cada conexão vem do dicionário; "em breve" não é estado', () => {
  assert.equal(estadoDaConexao({ state: 'connected' }), 'conectado');
  assert.equal(estadoDaConexao({ state: 'off' }), 'desligado');
  assert.equal(estadoDaConexao({ state: 'pending' }), 'andamento');
  assert.equal(estadoDaConexao({ state: 'error' }), 'falhou');
  assert.equal(estadoDaConexao({ state: 'connected', auth: 'soon' }), null);
  assert.equal(estadoDoCanal({ ligado: { nome: 'x' }, disponivel: true }), 'conectado');
  assert.equal(estadoDoCanal({ ligado: null, disponivel: true }), 'desligado');
  assert.equal(estadoDoCanal({ ligado: null, disponivel: false }), null);
  assert.equal(estadoDoCanal(undefined), null);
  // nenhuma palavra fora das onze
  for (const s of ['off', 'pending', 'connected', 'error'] as const) assert.ok(ESTADOS.includes(estadoDaConexao({ state: s })!), s);
});

test('as quatro seções, na ordem, cada uma com ícone do catálogo e título nos dois idiomas', () => {
  assert.deepEqual([...SECOES_DO_APP], ['contas', 'agentes', 'regras', 'registro']);
  for (const s of SECOES_DO_APP) {
    assert.ok(PATHS[ICONE_DA_SECAO[s]], `ícone de ${s}`);
    assert.equal(typeof pt[`secoes.${s}`], 'string'); assert.equal(typeof en[`secoes.${s}`], 'string');
  }
  assert.equal(pt['secoes.agentes'], 'O que os agentes podem fazer');
  // o cartão monta as seções nesta ordem, e nada do que ele mostrava some
  const corpo = view.slice(view.indexOf('function Detail('), view.indexOf('function SecaoDoCartao('));
  const ordem = SECOES_DO_APP.map((s) => corpo.indexOf(`<SecaoDoCartao secao="${s}"`));
  assert.ok(ordem.every((x, i) => x > 0 && (i === 0 || x > ordem[i - 1])), `ordem: ${ordem}`);
  const ate = (s: string) => corpo.indexOf(`<SecaoDoCartao secao="${s}"`);
  const em = (trecho: string, secao: string, proxima: string | null) => {
    const k = corpo.indexOf(trecho); assert.ok(k > ate(secao) && (proxima === null || k < ate(proxima)), `${trecho} em ${secao}`);
  };
  for (const c of ['<TokenConnect', '<Sso', '<WhatsApp', '<ContasDoApp', '<UsarDeOutroWorkspace', '<RenewBy', '<EtapasMicrosoft', "t('conexoes.detalhes')"]) em(c, 'contas', 'agentes');
  for (const c of ['<AcoesDaConexao', '<ComLinkTarefas']) em(c, 'agentes', 'regras');
  em('<RegrasDoApp', 'regras', 'registro');
  for (const c of ['<RegistroDoApp', '<TestarConexao']) em(c, 'registro', null);
  // e o "criar e organizar sem pedir aprovação" mora nas Regras do aplicativo
  assert.match(view.slice(view.indexOf('function RegrasDoApp('), view.indexOf('function RegrasDoApp(') + 1500), /<SemAprovacao kind=\{kind\} \/>/);
});

test('o bloco e o cabeçalho mostram o selo do dicionário, não o badge de antes', () => {
  assert.match(view, /<span className="conn-tile__selos"><SeloDe s=\{b\.selo\} \/>/);
  assert.match(view, /<strong>\{i\.name\}<\/strong><SeloDe s=\{seloDe\(i\)\} \/>/);
  assert.doesNotMatch(view, /badgeOf\(/);
});

test('o registro do aplicativo: só as linhas dele, das mais novas, com o selo de cada ação', () => {
  const l = (id: string, action: string, alvo: string, em: string) => ({ id, action, target_type: 'integration', target_id: alvo, result: 'r', created_at: em });
  const linhas = [l('1', 'integration.connect', 'trello', '2026-12-01T10:00:00Z'), l('2', 'conexao.acao', 'trello', '2026-12-02T10:00:00Z'),
    l('3', 'integration.connect', 'slack', '2026-12-03T10:00:00Z'), { ...l('4', 'task.criada', 'trello', '2026-12-04T10:00:00Z'), target_type: 'task' }];
  assert.deepEqual(registroDoApp(linhas, 'trello').map((x) => x.id), ['2', '1']);
  assert.equal(registroDoApp(linhas, 'trello', 1).length, 1);
  assert.equal(estadoDaAcao('integration.connect'), 'conectado');
  assert.equal(estadoDaAcao('integration.disconnect'), 'desligado');
  assert.equal(estadoDaAcao('conexao.acao'), 'feito');
  assert.equal(estadoDaAcao('conexao.acao.error'), 'falhou');
  assert.equal(estadoDaAcao('codigo.envio.recusado'), 'falhou');
  assert.equal(estadoDaAcao('sala.conexao.negada'), 'falhou');
  assert.equal(estadoDaAcao('conexao.confirmacao'), 'voce');
  assert.equal(estadoDaAcao('conexao.recusada'), 'cancelado');
  assert.equal(estadoDaAcao('conexao.permissoes'), null, 'ajuste não tem selo');
});

test('as regras do aplicativo: a da caixa de marcar não se repete na lista', () => {
  const caixa = { id: 'a', tipo: 'acao', alcance: 'sempre', oque: ['organizar'], conexoes: ['google'] };
  const outra = { id: 'b', tipo: 'acao', alcance: '24h', oque: ['enviar'], conexoes: ['google', 'microsoft'] };
  const deFora = { id: 'c', tipo: 'acao', alcance: 'sempre', oque: ['organizar'], conexoes: ['microsoft'] };
  assert.equal(regraSemAprovacao([outra, caixa, deFora], 'google'), caixa);
  assert.deepEqual(regrasDoApp([outra, caixa, deFora], 'google').map((r) => r.id), ['b']);
  assert.deepEqual(regrasDoApp([outra, caixa, deFora], 'microsoft').map((r) => r.id), ['b'], 'a de sempre da Microsoft é a caixa dela');
  assert.equal(regraSemAprovacao([outra], 'google'), null);
});

test('erros da tela no modelo comum (ErroCartao), nunca o texto cru num parágrafo vermelho', () => {
  for (const f of ['../views/ConexoesView.tsx', '../components/ConectoresProntos.tsx', '../components/OutroAplicativo.tsx', '../components/ModoLiberarTudo.tsx',
    '../components/PastasDoComputador.tsx', '../components/ModeloPadrao.tsx', '../components/ModelosPorTarefa.tsx', '../views/world/ConexoesNuvem.tsx']) {
    const s = readFileSync(new URL(f, import.meta.url), 'utf8');
    assert.doesNotMatch(s, /className="(error|err)"/, f);
    assert.doesNotMatch(s, /errMsg\(/, `${f}: o erro inteiro vai para o ErroCartao (o técnico fica recolhido)`);
  }
  for (const k of ['carregar', 'salvar', 'conectar', 'desconectar', 'testar', 'acao', 'conexao'] as const) {
    assert.ok(pt[`erro.${k}`].length <= 40 && en[`erro.${k}`].length <= 40, k);
  }
});
