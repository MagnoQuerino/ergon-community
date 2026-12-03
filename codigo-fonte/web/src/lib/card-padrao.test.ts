// rc.51, padronização — frente card e documento: o cabeçalho fixo e as abas do card (ponto 7), os selos do quadro e
// do card pelo dicionário de estados (ponto 4), os erros no modelo de erro (ponto 3) e as versões do documento no
// "O que muda" (ponto 13).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { ABAS_DO_CARD, estadoDoCard, proximoPasso, type SituacaoDoPasso } from './tarefa-tela.ts';
import { estadoDoTrabalho } from './work.ts';
import { mudancaEntreTextos } from './documento.ts';
import { resumoDaMudanca } from './o-que-muda.ts';
import { ESTADOS } from './estados.ts';

const ler = (f: string) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const base: SituacaoDoPasso = { concluido: false, cartoes: 0, perguntas: 0, need: null, ativo: false, etapa: null, fila: null };

test('card: o selo do cabeçalho sai do dicionário; só o que pede você é "Esperando você"', () => {
  assert.equal(estadoDoCard({ tom: 'decidir', concluido: false }), 'voce');
  assert.equal(estadoDoCard({ tom: 'precisa', concluido: false }), 'voce');
  assert.equal(estadoDoCard({ tom: 'trabalhando', concluido: false }), 'andamento');
  assert.equal(estadoDoCard({ tom: 'fila', concluido: false }), 'fila');
  assert.equal(estadoDoCard({ tom: 'falhou', concluido: false }), 'falhou');
  assert.equal(estadoDoCard({ tom: 'trabalhando', concluido: true }), 'feito', 'concluído é feito, seja qual for o tom');
  assert.equal(estadoDoCard({ tom: null, concluido: false }), null, 'a tarefa da pessoa sem tom não ganha selo');
  assert.equal(estadoDoCard({ tom: 'outra-coisa', concluido: false }), null);
});

test('card: o próximo passo, curto — primeiro o que pede você, depois onde o trabalho está', () => {
  assert.equal(proximoPasso({ ...base, concluido: true, need: 'approval' }), null, 'concluído: nada a dizer');
  assert.deepEqual(proximoPasso({ ...base, cartoes: 1, need: 'approval' }), { texto: 'Decidir o pedido', acao: true }, 'os cartões vêm antes');
  assert.equal(proximoPasso({ ...base, cartoes: 3 })?.texto, 'Decidir 3 pedidos');
  assert.equal(proximoPasso({ ...base, perguntas: 1, need: 'info' })?.texto, 'Responder ao agente');
  assert.equal(proximoPasso({ ...base, need: 'approval' })?.texto, 'Aprovar ou devolver');
  assert.equal(proximoPasso({ ...base, need: 'approval', externo: true })?.texto, 'Confirmar que foi feito');
  assert.equal(proximoPasso({ ...base, need: 'review' })?.texto, 'Decidir sobre a revisão');
  assert.equal(proximoPasso({ ...base, need: 'info' })?.texto, 'Responder à pergunta');
  assert.equal(proximoPasso({ ...base, need: 'retry' })?.texto, 'Tentar de novo ou devolver');
  assert.deepEqual(proximoPasso({ ...base, ativo: true, etapa: { posicao: 2, total: 4, titulo: 'verificar as redes' } }), { texto: 'Etapa 2 de 4: verificar as redes', acao: false });
  assert.deepEqual(proximoPasso({ ...base, fila: { position: 3, total: 5 } }), { texto: '3º na fila de 5', acao: false });
  assert.equal(proximoPasso({ ...base, ativo: true, fila: { position: 1, total: 1 } }), null, 'trabalhando sem etapa: o selo já diz');
});

test('card: cabeçalho fixo e quatro abas (Entrega, Conversa, Histórico, Técnico), com o teclado do "Mostrar detalhes"', () => {
  assert.deepEqual([...ABAS_DO_CARD], ['entrega', 'conversa', 'historico', 'tecnico']);
  const td = ler('components/TaskDetail.tsx');
  assert.match(td, /className="tdet__fixo"/);
  assert.match(td, /proximaAba\(i, ev\.key, abas\.length\)/, 'setas, Home e End como em lib/abas.ts');
  assert.match(td, /role="tablist"/);
  assert.match(td, /role="tabpanel"/);
  assert.match(td, /<Estado e=\{estado\} \/>/, 'o selo do dicionário no cabeçalho');
  assert.match(td, /<DueChip due=\{tk\.due_on\}/, 'o prazo no cabeçalho');
  assert.match(td, /proximoPasso\(\{/, 'o próximo passo no cabeçalho');
  // nada some: tudo o que o card mostrava cai numa aba
  for (const peca of ['<ComandosBar ', '<TechDetails aberto', '<LinhaLog ', 'parte="comentarios"', 'parte="campos"', '<OrientarCampo ', '<NavegadorAoVivo ',
    '<TaskFiles ', '<Pedido ', '<SecretCard ', '<QuestionCard ', '<BotoesPrazo ', '<LinhaEtapa ', '<ModeloTopo ', '<EntregaDetalhes ', 'tarefa.deOndeVeio', 'motivoDaFalha(']) {
    assert.ok(td.includes(peca), `${peca} sumiu do card`);
  }
  // os erros no modelo de erro, e nenhum "Não gravei: {erro}" montado na mão
  assert.match(td, /<ErroCartao titulo=\{err\.titulo\} erro=\{err\.erro\} \/>/);
  assert.doesNotMatch(td, /errMsg\(/);
  // o menu "⋯" fica no cabeçalho: o que ele abre (devolver, excluir) leva à aba Entrega
  assert.match(td, /const pedirAjuste = \(modo: 'return' \| 'revise'\) => \{ setAba\('entrega'\);/);
  assert.match(td, /onClick: \(\) => \{ setAba\('entrega'\); setConfirmCancel\(true\); \}/);
  assert.match(ler('main.tsx'), /import '\.\/padrao\/card\.css';/);
});

test('quadro: o selo do card é uma palavra do dicionário; o que pede você, "Esperando você"', () => {
  assert.equal(estadoDoTrabalho('processamento'), 'andamento');
  assert.equal(estadoDoTrabalho('aguardando_aprovacao'), 'voce');
  assert.equal(estadoDoTrabalho('aguardando_info'), 'voce');
  assert.equal(estadoDoTrabalho('revisao'), 'voce');
  assert.equal(estadoDoTrabalho('falha'), 'falhou');
  assert.equal(estadoDoTrabalho('concluida'), 'feito');
  assert.equal(estadoDoTrabalho(null), null);
  for (const w of ['solicitada', 'processamento', 'resultado', 'validacao', 'concluida', 'aguardando_info', 'falha', 'revisao', 'aguardando_aprovacao']) {
    assert.ok((ESTADOS as readonly string[]).includes(estadoDoTrabalho(w) ?? ''), w);
  }
  // Documentos: o erro da ação no modelo de erro (o do envio fica no próprio chip do arquivo)
  assert.match(ler('views/DocumentosView.tsx'), /<ErroCartao titulo=\{t\('documentos\.doc\.naoDeu'\)\} erro=\{err\} \/>/);
  const b = ler('components/Board.tsx');
  assert.match(b, /<SeloDoCard e=\{estadoDoTrabalho\(t\.work_state\)\}/);
  assert.match(b, /<SeloDoCard e=\{estadoDe\('agente', t\.run_status\)\}/);
  assert.doesNotMatch(b, /DISPLAY_BADGE/);
  for (const f of ['views/TarefasView.tsx', 'views/EquipeView.tsx', 'components/GerirQuadro.tsx', 'components/CamposDoQuadro.tsx', 'components/CartaoExtras.tsx', 'components/Documento.tsx', 'components/RevisarDocumento.tsx']) {
    assert.doesNotMatch(ler(f), /errMsg\(/, `${f}: o erro vai inteiro para o ErroCartao`);
  }
});

test('documento: duas versões trecho a trecho no "O que muda" — muda, nova, sai e o que ficou igual', () => {
  const r = (n: number) => `Trecho ${n}`;
  const antes = ['# Título', 'Parágrafo um.', 'Parágrafo dois.', 'Fim.'];
  const depois = ['# Título', 'Parágrafo um, revisto.', 'Parágrafo dois.', 'Parágrafo novo.', 'Fim.'];
  const l = mudancaEntreTextos(antes, depois, r);
  assert.deepEqual(l.map((x) => x.tipo), ['igual', 'muda', 'igual', 'nova', 'igual']);
  assert.deepEqual(l[1], { campo: 't1', rotulo: 'Trecho 2', antes: 'Parágrafo um.', depois: 'Parágrafo um, revisto.', tipo: 'muda' });
  assert.equal(l[3].rotulo, 'Trecho 4');
  assert.deepEqual(resumoDaMudanca(l), { muda: 1, nova: 1, sai: 0 });
  // o que sai leva o número que tinha
  const s = mudancaEntreTextos(['a', 'b', 'c'], ['a', 'c'], r);
  assert.deepEqual(s.map((x) => [x.tipo, x.rotulo, x.antes, x.depois]), [['igual', 'Trecho 1', 'a', 'a'], ['sai', 'Trecho 2', 'b', null], ['igual', 'Trecho 2', 'c', 'c']]);
  // iguais: nada muda; trechos vazios não contam; as chaves das linhas não se repetem
  assert.ok(mudancaEntreTextos(['x', ' '], ['x'], r).every((x) => x.tipo === 'igual'));
  const grande = mudancaEntreTextos(Array.from({ length: 30 }, (_, i) => `p${i}`), Array.from({ length: 31 }, (_, i) => (i === 10 ? 'novo' : `p${i < 10 ? i : i - 1}`)), r);
  assert.deepEqual(resumoDaMudanca(grande), { muda: 0, nova: 1, sai: 0 });
  assert.equal(new Set(grande.map((x) => x.campo)).size, grande.length);
});

test('documento: as versões e os pedidos de revisão usam o "O que muda" e o selo do dicionário', () => {
  const d = ler('components/Documento.tsx');
  assert.match(d, /<MudancaDaVersao artId=\{artId\} de=\{x\.n - 1\} para=\{x\.n\} \/>/, 'o que cada versão trouxe');
  assert.match(d, /<MudancaDaVersao artId=\{artId\} de=\{atual\} para=\{x\.n\}/, 'voltar a uma versão mostra antes o que muda');
  const r = ler('components/RevisarDocumento.tsx');
  assert.match(r, /<OQueMuda titulo=\{titulo\} linhas=\{linhas\} semIguais \/>/);
  assert.match(r, /<Estado e=\{ESTADO_DO_PEDIDO\[p\.estado\]\} \/>/);
  assert.match(r, /de=\{p\.versao_n - 1\} para=\{p\.versao_n\}/, 'o pedido feito mostra o que mudou');
});
