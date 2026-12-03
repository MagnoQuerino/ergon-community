/**
 * As telas da conversa na padronização (rc.51): os avisos do sistema com código (ponto 1), a linha de andamento do
 * agente (ponto 2) e o que as Salas mostram além das mensagens (ponto 11).
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AVISOS, avisoGravado, lerAviso, type CodigoAviso } from '../../../shared/avisos-conversa.ts';
import { tipoDoPasso } from '../../../shared/andamento.ts';
import { linhaDoAviso } from './avisos-conversa.ts';
import { ICONE_DO_PASSO, TIPOS_DE_PASSO, iconesDaLinha, resumirPassos, resumoValido, totalDePassos } from './andamento.ts';
import { decisoesVisiveis, mencionaQuem, tipoDoEventoDaSala } from './salas-tela.ts';
import { PATHS } from './icones.ts';
import { t } from '../i18n/index.ts';
import pt from '../i18n/pt/conversas.ts';
import en from '../i18n/en/conversas.ts';

const PT = pt as Record<string, unknown>;
const EN = en as Record<string, unknown>;
/** O tradutor de mentira: devolve a chave e os valores, para conferir o que a linha pediu. */
const falso = (k: string, v?: Record<string, string | number>) => (v && Object.keys(v).length ? `${k}|${JSON.stringify(v)}` : k);
const quando = (iso: string) => `<${iso}>`;

test('avisos: cada código tem a frase em português e em inglês, e o tipo tem ícone desenhado', () => {
  const variantes = ['pedidoPassadoEquipe', 'pedidoAprovadoNoAppAdmin', 'primeiraMensagemSemNome', 'primeiraMensagemEquipeSemNome'];
  for (const c of [...Object.keys(AVISOS), ...variantes]) {
    assert.ok(PT[`aviso.${c}`], `pt: aviso.${c}`);
    assert.ok(EN[`aviso.${c}`], `en: aviso.${c}`);
  }
  for (const [c, d] of Object.entries(AVISOS)) assert.ok(PATHS[`k-${d.tipo}`], `ícone do tipo de ${c}: k-${d.tipo}`);
});

test('avisos: o gravado volta igual; mensagem de antes (sem código) e código desconhecido ficam com o texto', () => {
  const g = avisoGravado('cardCancelado', { numero: 12, motivo: 'x'.repeat(5000) });
  const a = lerAviso(g);
  assert.equal(a?.c, 'cardCancelado');
  assert.equal(a?.v.numero, 12);
  assert.equal(String(a?.v.motivo).length, 4000, 'valor longo cortado');
  assert.equal(lerAviso(null), null);
  assert.equal(lerAviso('Sistema — texto de antes'), null);
  assert.equal(lerAviso('{"c":"naoExiste","v":{}}'), null);
  assert.equal(lerAviso({ c: 'falhou', v: { motivo: 'sem rede', x: { y: 1 } } })?.v.x, undefined, 'só texto e número nos valores');
});

test('avisos: a linha — frase pelo código, a lista e o porquê no que abre, a dica do que fazer', () => {
  const plano = linhaDoAviso({ c: 'planoDoCard', v: { numero: 7, n: 2, quem: 'Hipátia', lista: '1. Ana: x\n2. Rui: y' } }, falso, quando);
  assert.equal(plano.tipo, 'tarefa');
  assert.match(plano.frase, /^conversas\.aviso\.planoDoCard\|/);
  assert.deepEqual(plano.corpo, ['1. Ana: x', '2. Rui: y']);
  assert.equal(plano.falhou, false);

  const parou = linhaDoAviso({ c: 'acaoFeitaSemContinuar', v: { nome: 'Gmail', quem: 'Hipátia', motivo: 'limite do dia' } }, falso, quando);
  assert.equal(parou.falhou, true);
  assert.deepEqual(parou.corpo, ['limite do dia', 'conversas.aviso.escrevaParaSeguir']);

  const conta = linhaDoAviso({ c: 'primeiraMensagem', v: { canal: 'Telegram', nome: '', quando: '2026-12-01T10:00:00Z' } }, falso, quando);
  assert.match(conta.frase, /^conversas\.aviso\.primeiraMensagemSemNome\|/);
  assert.equal(conta.acao, 'conexoes');
  assert.match(conta.corpo[0], /<2026-12-01T10:00:00Z>/);

  assert.match(linhaDoAviso({ c: 'pedidoPassado', v: { nome: 'A', ferramenta: 'Terminal', para: '' } }, falso, quando).frase, /pedidoPassadoEquipe/);
  assert.match(linhaDoAviso({ c: 'pedidoAprovadoNoApp', v: { canal: 'Teams', quem: '' } }, falso, quando).frase, /pedidoAprovadoNoAppAdmin/);
  assert.deepEqual(linhaDoAviso({ c: 'linksNaoEstudados', v: { nome: 'A', porque: 'naoFoiVoce' } }, falso, quando).corpo, ['conversas.aviso.linksNaoFoiVoce']);

  const falhou = linhaDoAviso({ c: 'falhou', v: { motivo: 'a equipe não está respondendo' } }, falso, quando);
  assert.equal(falhou.acao, 'tentar');
  assert.equal(falhou.falhou, true);
  assert.deepEqual(linhaDoAviso({ c: 'interrompeu', v: {} }, falso, quando).corpo, [], 'sem nada para abrir');
});

test('avisos: com o dicionário de verdade, o plural e os valores entram na frase', () => {
  const tr = t as unknown as (k: string, v?: Record<string, string | number>) => string;
  assert.equal(linhaDoAviso({ c: 'planoDoCard', v: { numero: 7, n: 1, quem: 'Hipátia', lista: '1. Ana: x' } }, tr, quando).frase, 'Card #7: plano em 1 etapa');
  assert.equal(linhaDoAviso({ c: 'planoDoCard', v: { numero: 7, n: 3, quem: 'Hipátia', lista: '' } }, tr, quando).frase, 'Card #7: plano em 3 etapas');
  assert.equal(linhaDoAviso({ c: 'autorizou', v: { resultado: 'Terminal ligado' } }, tr, quando).frase, 'Você autorizou: Terminal ligado');
  // nenhum código fica com a chave crua na tela
  for (const c of Object.keys(AVISOS) as CodigoAviso[]) assert.doesNotMatch(linhaDoAviso({ c, v: { n: 2 } }, tr, quando).frase, /^conversas\./, c);
});

test('andamento: cada tipo de passo tem ícone e as palavras do que fez e do que está fazendo', () => {
  for (const tp of TIPOS_DE_PASSO) {
    assert.ok(PATHS[ICONE_DO_PASSO[tp]], `ícone de ${tp}`);
    for (const k of [`andamento.tipo.${tp}`, `andamento.agora.${tp}`]) { assert.ok(PT[k], `pt: ${k}`); assert.ok(EN[k], `en: ${k}`); }
  }
});

test('andamento: a ferramenta do motor vira o tipo do passo, sem o nome interno', () => {
  assert.equal(tipoDoPasso('web_search'), 'busca');
  assert.equal(tipoDoPasso('browser_navigate'), 'pagina');
  assert.equal(tipoDoPasso('execute_code'), 'programa');
  assert.equal(tipoDoPasso('conexoes_executar'), 'conta');
  assert.equal(tipoDoPasso('delegate_task'), 'reforco');
  assert.equal(tipoDoPasso('qualquer_outra'), 'outro');
  assert.equal(tipoDoPasso(null), 'outro');
});

test('andamento: o resumo junta por tipo, na ordem em que apareceram, e conta as falhas', () => {
  const r = resumirPassos([{ tipo: 'busca', ok: true }, { tipo: 'pagina', ok: true }, { tipo: 'busca', ok: false }, { tipo: 'pagina', ok: null }]);
  assert.deepEqual(r, [{ tipo: 'busca', n: 2, falhou: 1 }, { tipo: 'pagina', n: 2 }]);
  assert.equal(totalDePassos(r), 4);
  assert.deepEqual(resumoValido([{ tipo: 'busca', n: 2 }, { tipo: 'x', n: 1 }, { tipo: 'pagina', n: 0 }, null, 'a']), [{ tipo: 'busca', n: 2 }]);
  assert.deepEqual(resumoValido(undefined), []);
  const muitos = TIPOS_DE_PASSO.slice(0, 7).map((tipo) => ({ tipo, n: 2 }));
  const l = iconesDaLinha(muitos);
  assert.equal(l.visiveis.length, 5);
  assert.equal(l.resto, 4);
});

test('salas: a menção a você (pessoa ou cessão), as decisões à vista e o tipo de cada evento', () => {
  const marcas = [{ tipo: 'agente', chave: 'agt:Hipátia', inicio: 0, fim: 8 }, { tipo: 'pessoa', chave: 'usr:u1', inicio: 10, fim: 14 }];
  assert.equal(mencionaQuem(marcas, 'usr:u1'), true);
  assert.equal(mencionaQuem(marcas, 'usr:u2'), false);
  assert.equal(mencionaQuem([{ tipo: 'cessao', chave: 'usr:u2' }], 'usr:u2'), true);
  assert.equal(mencionaQuem({ evento: 'entrou' }, 'usr:u1'), false, 'evento da sala não é menção');
  assert.equal(mencionaQuem(marcas, null), false);

  const d = (i: number) => ({ messageId: `msg_${i}`, texto: `decisão ${i}`, autor: 'Ana', em: '2026-12-01', por: 'Rui', fixadaEm: '2026-12-02' });
  const cinco = [1, 2, 3, 4, 5].map(d);
  assert.deepEqual(decisoesVisiveis(cinco, false).visiveis.map((x) => x.messageId), ['msg_1', 'msg_2', 'msg_3']);
  assert.equal(decisoesVisiveis(cinco, false).resto, 2);
  assert.equal(decisoesVisiveis(cinco, true).resto, 0);

  assert.equal(tipoDoEventoDaSala('entrou'), 'agente');
  assert.equal(tipoDoEventoDaSala('cedeu'), 'conta');
  assert.equal(tipoDoEventoDaSala('renomeou'), 'ajuste');
  assert.equal(tipoDoEventoDaSala(undefined), 'ajuste');
});
