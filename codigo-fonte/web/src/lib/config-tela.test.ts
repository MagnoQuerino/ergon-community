/**
 * rc.51 (padronização) nas Configurações, na Ajuda e na conta: a busca nas Configurações (ponto 9), o "Comece aqui"
 * (ponto 14), o caminho comum do erro (ponto 3) e o dicionário de estados nas telas (ponto 4).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { OPCOES, buscarOpcoes, chaveMuda, chavePadrao, chavePalavras, chaveRotulo, normalizar, podeVer, temPadrao, type OpcaoCfg } from './busca-config.ts';
import { passosDoComeco, proximoPasso } from './comece-aqui.ts';
import { erroNaTela, pareceIngles } from './erro-tela.ts';
import { ESTADOS } from './estados.ts';
import { estadoDaAtualizacao, estadoDaConta, estadoDaParte, estadoDaPessoa, estadoDaReservaWorld, estadoDaSaude } from './estados-ajustes.ts';
import { ApiError, errMsg } from './api.ts';
import { setIdioma, t, type Chave } from '../i18n/index.ts';
import pt from '../i18n/pt/configuracoes.ts';
import en from '../i18n/en/configuracoes.ts';

const ler = (f: string) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const traduzir = (k: Chave) => (t as unknown as (k: string) => string)(k);
const PT = pt as Record<string, unknown>;
const EN = en as Record<string, unknown>;

// ——— ponto 9: busca nas Configurações ———

test('busca: cada opção tem rótulo, o que muda e palavras de busca nas duas línguas; o padrão só onde há escolha', () => {
  const ids = new Set<string>();
  for (const o of OPCOES) {
    assert.ok(!ids.has(o.id), `opção repetida: ${o.id}`); ids.add(o.id);
    for (const k of [chaveRotulo(o.id), chaveMuda(o.id), chavePalavras(o.id), ...(temPadrao(o.id) ? [chavePadrao(o.id)] : [])]) {
      const c = k.replace(/^configuracoes\./, '');
      assert.ok(typeof PT[c] === 'string' && (PT[c] as string).trim(), `pt: ${k}`);
      assert.ok(typeof EN[c] === 'string' && (EN[c] as string).trim(), `en: ${k}`);
    }
    if (!temPadrao(o.id)) assert.equal(PT[chavePadrao(o.id).replace(/^configuracoes\./, '')], undefined, `${o.id}: padrão sem uso`);
    // o que muda é UMA linha: curta, uma frase
    const muda = PT[chaveMuda(o.id).replace(/^configuracoes\./, '')] as string;
    assert.ok(muda.length <= 110, `${o.id}: "o que muda" passa de uma linha: ${muda}`);
    assert.ok(!/\n/.test(muda));
    // o rótulo é curto (o resto vai na linha do que muda)
    assert.ok((PT[chaveRotulo(o.id).replace(/^configuracoes\./, '')] as string).length <= 40, `${o.id}: rótulo longo`);
  }
});

test('busca: sem acento e sem caixa, as palavras em qualquer ordem; o rótulo vem primeiro', () => {
  assert.equal(normalizar('  Profundidade   do RACIOCÍNIO '), 'profundidade do raciocinio');
  const ids = (q: string, pode?: (o: OpcaoCfg) => boolean) => buscarOpcoes(q, traduzir, pode).map((r) => r.opcao.id);
  assert.deepEqual(ids(''), [], 'sem texto, nada (a tela mostra as abas)');
  assert.equal(ids('raciocinio')[0], 'raciocinio');
  assert.equal(ids('SENHA')[0], 'senha', 'o rótulo que começa com a palavra vem antes');
  assert.ok(ids('senha').includes('trava'), 'também acha pelo que muda');
  assert.ok(ids('escuro').includes('tema'), 'e pelas palavras de busca');
  assert.ok(ids('backup').includes('backup'));
  assert.deepEqual(ids('xyzzy'), []);
  // a aba entra na busca: "segurança" acha as opções de lá
  assert.ok(ids('seguranca').includes('passkeys'));
  // quem não administra não vê Saúde nem Pessoas
  const comum = (o: OpcaoCfg) => podeVer(o, { admin: false, local: true, world: false });
  assert.ok(!ids('backup', comum).includes('backup'));
  assert.ok(!ids('convite', comum).includes('contaNova'));
  assert.ok(podeVer(OPCOES.find((o) => o.id === 'contaNova')!, { admin: true, local: true, world: false }));
  assert.ok(!podeVer(OPCOES.find((o) => o.id === 'contaNova')!, { admin: true, local: false, world: false }), 'Pessoas só no computador');
  const r = buscarOpcoes('passos', traduzir)[0];
  assert.equal(r.opcao.avancado, true, 'os passos ficam no Avançado (recolhido)');
  assert.match(r.onde, /Ferramentas da equipe › Ferramentas/);
  assert.equal(r.padrao, '90 passos');
});

test('busca: procura no idioma da tela', async () => {
  await setIdioma('en', { guardar: false });
  try {
    const ids = (q: string) => buscarOpcoes(q, traduzir).map((r) => r.opcao.id);
    assert.equal(ids('reasoning')[0], 'raciocinio');
    assert.ok(ids('dark').includes('tema'));
    assert.deepEqual(ids('raciocínio').filter((x) => x === 'raciocinio'), [], 'em inglês, a palavra em português não acha');
    assert.equal(buscarOpcoes('steps', traduzir)[0].padrao, '90 steps');
  } finally { await setIdioma('pt-BR', { guardar: false }); }
});

test('busca: cada opção aponta para um elemento que existe na tela (o id está no código)', () => {
  const codigo = ['views/ConfiguracaoView.tsx', 'components/AjustesEquipe.tsx', 'components/CapacidadesPanel.tsx', 'components/ComputadorAjustes.tsx',
    'components/ModelosEntrega.tsx', 'components/AparenciaPanel.tsx', 'views/AtalhosPanel.tsx', 'views/ContaPanel.tsx', 'components/IdentidadeDocumentos.tsx',
    'views/SegurancaPanel.tsx', 'views/PessoasPanel.tsx', 'views/AtualizacoesPanel.tsx', 'views/SaudePanel.tsx', 'components/Bloco.tsx'].map(ler).join('\n');
  for (const o of OPCOES) {
    const alvo = o.alvo.startsWith('bloco-') ? `id="${o.alvo.slice(6)}"` : o.alvo.startsWith('cfg-aba-') ? 'id="cfg-aba-' : `id="${o.alvo}"`;
    // os campos com o id montado (Caixa: id={id}, o bloco: bloco-${id}) passam o id como texto
    const achou = codigo.includes(alvo) || codigo.includes(`id="${o.alvo}"`) || codigo.includes(`Caixa id="${o.alvo}"`) || (o.alvo.startsWith('bloco-') && codigo.includes(`<Bloco id="${o.alvo.slice(6)}"`));
    assert.ok(achou, `${o.id}: alvo ${o.alvo} não está na tela`);
  }
  const view = ler('views/ConfiguracaoView.tsx');
  assert.match(view, /<CampoBuscaConfig q=\{q\} onQ=\{setQ\} \/>/, 'o campo da busca no topo');
  assert.match(view, /levarAte\(o\.alvo\)/, 'o resultado leva à opção');
  assert.match(view, /<details className="secao-recolhida cfg-avancado">/, 'o avançado segue recolhido');
});

test('cada opção mostra o padrão e o que muda (a mesma linha da busca)', () => {
  const view = ler('views/ConfiguracaoView.tsx') + ler('components/AjustesEquipe.tsx') + ler('views/AtualizacoesPanel.tsx') + ler('views/SegurancaPanel.tsx');
  for (const id of ['autorun', 'iniciativa', 'limite', 'diario', 'passos', 'ajudantes', 'compactacao', 'raciocinio', 'reserva', 'avisoVersao', 'trava']) {
    assert.ok(view.includes(`<PadraoMuda op="${id}"`), `${id}: sem a linha do padrão`);
  }
  for (const id of ['memoria', 'arrumar', 'naoTreinar', 'buscaPrivada']) assert.ok(view.includes(`op="${id}"`), `${id}: sem a linha do padrão`);
  assert.equal(t('configuracoes.busca.padrao', { valor: 'Ligado' }), 'Padrão: Ligado');
});

// ——— ponto 14: Comece aqui ———

test('comece aqui: os cinco passos na ordem, a conta de IA feita quando conectada, o próximo é o primeiro que falta', () => {
  const p = passosDoComeco({ iaConectada: false });
  assert.deepEqual(p.map((x) => x.id), ['ia', 'conversar', 'briefing', 'equipe', 'tarefas']);
  assert.equal(proximoPasso(p), 'ia');
  const c = passosDoComeco({ iaConectada: true });
  assert.equal(c[0].feito, true);
  assert.equal(proximoPasso(c), 'conversar');
  assert.deepEqual(passosDoComeco({ iaConectada: true, sem: ['tarefas'] }).map((x) => x.id), ['ia', 'conversar', 'briefing', 'equipe']);
  // cada passo com o ícone do catálogo e o texto nas duas línguas (título com verbo, uma linha e o botão)
  const ajudaPt = ler('i18n/pt/ajuda.ts'); const ajudaEn = ler('i18n/en/ajuda.ts');
  for (const x of p) for (const k of ['titulo', 'texto', 'acao']) {
    assert.ok(ajudaPt.includes(`'comece.${x.id}.${k}'`) && ajudaEn.includes(`'comece.${x.id}.${k}'`), `comece.${x.id}.${k}`);
  }
  const icones = ler('lib/icones.ts');
  for (const x of p) assert.ok(icones.includes(`'${x.icone}':`), `ícone ${x.icone}`);
  // na Ajuda (no lugar da lista longa) e no fim das boas-vindas
  assert.match(ler('views/AjudaView.tsx'), /<ComeceAqui coord=\{c\.coord\} iaConectada=\{c\.ia\} onIr=\{c\.passo\} \/>/);
  assert.doesNotMatch(ler('views/AjudaView.tsx'), /ajuda\.inicio\.passo2/, 'a lista em texto saiu');
  assert.match(ler('components/Onboarding.tsx'), /<ComeceAqui compacto/);
  assert.match(ler('App.tsx'), /onPasso=\{irAoPasso\}/);
});

// ——— ponto 3: o caminho comum do erro ———

test('erro: texto do servidor em inglês não vai para a tela em português; em inglês, vai', () => {
  const api = (status: number, msg: string) => new ApiError(status, 'x', msg);
  for (const m of ['Not Found', 'Route GET:/api/x not found', 'body must have required property \'name\'', 'Unauthorized', 'HTTP 404', 'Request body is too large']) {
    assert.ok(pareceIngles(m), m);
    assert.equal(erroNaTela(api(400, m)).porque, null, `pt: ${m}`);
  }
  for (const m of ['Senha incorreta.', 'Esta ação não dá mais para desfazer.', 'Arquivo grande demais', 'Limite atingido', 'Usuário ou senha errados']) {
    assert.equal(pareceIngles(m), false, m);
    assert.equal(erroNaTela(api(400, m)).porque, m);
  }
  assert.equal(erroNaTela(api(400, 'Name is required'), 'en').porque, 'Name is required', 'na tela em inglês, a frase do servidor em inglês fica');
  assert.equal(erroNaTela(api(404, 'HTTP 404'), 'en').porque, null, 'o "HTTP 404" de reserva nunca é frase');
  assert.match(erroNaTela(api(400, 'Not Found')).tecnico ?? '', /Not Found/, 'o original vai para o técnico');
});

test('erro: errMsg (o caminho de todas as telas) passa pelo modelo de erro, sem quebrar quem já usa', () => {
  assert.equal(errMsg(new ApiError(409, 'x', 'Este nome já existe.')), 'Este nome já existe.', 'a frase de gente segue igual');
  assert.equal(errMsg(new ApiError(500, 'internal', 'TypeError: x is undefined')), t('geral.erro.servidor'));
  assert.equal(errMsg(new TypeError('Failed to fetch')), t('geral.erro.semConexao'));
  assert.equal(errMsg(new ApiError(404, 'erro', 'HTTP 404')), t('geral.erro.sumiu'));
  assert.equal(errMsg(new ApiError(400, 'x', 'Not Found')), t('geral.erro.generico'));
  assert.equal(errMsg('Digite a senha.'), 'Digite a senha.', 'texto da própria tela passa');
  assert.match(ler('lib/live.ts'), /setError\(errMsg\(e\)\)/, 'os recursos ao vivo também');
});

test('erro: as telas das Configurações, da Ajuda e da conta usam o modelo de erro (nada de <p className="error">)', () => {
  const telas = ['views/ConfiguracaoView.tsx', 'components/AiAccounts.tsx', 'components/CapacidadesPanel.tsx', 'views/AtualizacoesPanel.tsx', 'views/SaudePanel.tsx',
    'components/AjustesEquipe.tsx', 'components/ModelosEntrega.tsx', 'components/ComputadorAjustes.tsx', 'components/IdentidadeDocumentos.tsx',
    'components/Onboarding.tsx', 'components/RelatarProblema.tsx', 'components/AuthFlow.tsx', 'views/SegurancaPanel.tsx', 'views/ContaPanel.tsx',
    'views/PessoasPanel.tsx', 'components/Workspaces.tsx', 'components/TermosDeUso.tsx', 'components/BaixarMeusDados.tsx', 'App.tsx'];
  for (const f of telas) {
    const s = ler(f);
    assert.doesNotMatch(s, /className=\{?["'`]?error|'error' : 'ok'|\? 'error' :/, `${f}: erro fora do modelo`);
    assert.doesNotMatch(s, /<Loading error=/, `${f}: erro de carregar fora do modelo`);
  }
});

// ——— ponto 4: o dicionário de estados ———

test('estados: Saúde, Atualizações, contas de IA, Segurança e Pessoas falam as onze palavras', () => {
  const todos = [
    ...(['operacional', 'limitado', 'atencao', 'indisponivel'] as const).flatMap((n) => ['backup', 'motor', 'execucoes', 'disco'].map((id) => estadoDaParte(id, n))),
    estadoDaConta(true), estadoDaConta(false), estadoDaReservaWorld(null), estadoDaReservaWorld({ stale: true }), estadoDaReservaWorld({}),
  ];
  for (const e of todos) assert.ok(ESTADOS.includes(e), e);
  assert.equal(estadoDaParte('banco', 'operacional'), 'feito');
  assert.equal(estadoDaParte('backup', 'limitado'), 'voce', 'tem o que fazer ali: esperando você');
  assert.equal(estadoDaParte('execucoes', 'atencao'), 'falhou');
  assert.equal(estadoDaParte('motor', 'limitado'), 'pausado');
  assert.equal(estadoDaParte('x', 'indisponivel'), 'falhou');
  assert.equal(estadoDaSaude([{ id: 'banco', estado: 'operacional' }]), 'feito');
  assert.equal(estadoDaSaude([{ id: 'banco', estado: 'operacional' }, { id: 'backup', estado: 'limitado' }]), 'voce');
  assert.equal(estadoDaSaude([{ id: 'backup', estado: 'limitado' }, { id: 'rotinas', estado: 'atencao' }]), 'falhou', 'o pior manda');
  assert.equal(estadoDaAtualizacao({ updateAvailable: true, latest: {} }), 'voce');
  assert.equal(estadoDaAtualizacao({ updateAvailable: false, latest: {} }), 'feito');
  assert.equal(estadoDaAtualizacao({ updateAvailable: false, latest: null, configured: false }), 'desligado');
  assert.equal(estadoDaAtualizacao({ updateAvailable: false, latest: null }), null, 'nunca conferida: sem selo');
  assert.equal(estadoDaAtualizacao({ updateAvailable: true, latest: {} }, true), 'andamento');
  assert.equal(estadoDaPessoa({ lastSeen: null }), 'fila');
  assert.equal(estadoDaPessoa({ lastSeen: '2026-01-01' }), null);
  // as telas usam o selo do dicionário no lugar dos selos próprios
  for (const f of ['views/SaudePanel.tsx', 'views/AtualizacoesPanel.tsx', 'components/AiAccounts.tsx', 'views/SegurancaPanel.tsx', 'views/PessoasPanel.tsx']) {
    assert.match(ler(f), /<Estado e=/, `${f}: sem o selo do dicionário`);
  }
  assert.doesNotMatch(ler('views/SaudePanel.tsx'), /badge--(ok|warn|err)/);
  assert.doesNotMatch(ler('components/AiAccounts.tsx'), /badge--ok/);
});

test('a folha das Configurações usa só as cores dos temas (claro, escuro e alto contraste vêm de styles.css)', () => {
  const css = ler('padrao/config.css').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i, 'cor escrita à mão');
  for (const m of css.matchAll(/var\((--[\w-]+)\)/g)) assert.ok(ler('styles.css').includes(`${m[1]}:`) || m[1].startsWith('--cm-'), `variável sem tema: ${m[1]}`);
  assert.doesNotMatch(css, /(?:^|[;{\s])(?:min-)?width:\s*\d{3,}px/, 'largura fixa grande: rolagem no celular');
  assert.match(ler('main.tsx'), /import '\.\/padrao\/config\.css';/);
});
