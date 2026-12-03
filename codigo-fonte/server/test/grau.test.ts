/**
 * rc.51 (revisão Tony Stark, ajuste 4; decisão do fundador de 02/12: no Ergon inteiro): as classes de grau máximo —
 * pagamento, senha, apagar de vez — marcadas pelo sistema em cada pedido. O catálogo das conexões declara; as ferramentas
 * de terceiros são classificadas pelo nome (mesmas palavras no plugin do motor); o terminal e o computador, pelo comando;
 * o cartão mostra; os fluxos escolhem pela classe (a "aprovação por escopo").
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { GRAUS, PALAVRAS_DO_GRAU, grauDoComando, grauPeloNome } from '../../shared/grau.ts';
import { INTEGRATIONS } from '../src/services/integrations.ts';
import { acoesDe } from '../src/services/conexoes/catalogo.ts';
import { decidir } from '../src/services/conexoes/regra.ts';
import { modeloDoCartao } from '../src/services/cartao-modelo.ts';
import { grauDaProtecao, classificar } from '../src/services/computador.ts';
import { recordProposals } from '../src/services/proposals.ts';
import { throttle } from '../src/security/factors.ts';
import { harness, req, setupOwner, type Harness, type Session } from './helpers.ts';

describe('as classes pelo nome, pelo comando e pelo catálogo', () => {
  test('ferramenta de terceiros: pelo nome; ler pagamentos é consulta, ler senha não', () => {
    assert.equal(grauPeloNome('stripe_create_payout'), 'pagamento');
    assert.equal(grauPeloNome('createRefund'), 'pagamento');
    assert.equal(grauPeloNome('pix_enviar'), 'pagamento');
    assert.equal(grauPeloNome('list_payments'), null, 'listar pagamentos é consulta');
    assert.equal(grauPeloNome('get_password'), 'senha', 'ler uma senha é grau máximo');
    assert.equal(grauPeloNome('vault_read_secret'), 'senha');
    assert.equal(grauPeloNome('drive_empty_trash'), 'apagar_de_vez');
    assert.equal(grauPeloNome('delete_file'), null, 'apagar comum vai para a lixeira');
    assert.equal(grauPeloNome('transfer_file'), null, 'transferir arquivo não é dinheiro');
    assert.equal(grauPeloNome('truncate_text'), null);
    assert.equal(grauPeloNome('run_job', 'Permanently purge all records'), 'apagar_de_vez', 'nome genérico: a descrição desempata');
    assert.equal(grauPeloNome('list_jobs', 'Lists jobs, including purge jobs'), null, 'consulta não vira grau pela descrição');
  });
  test('comandos: apagar de vez e mexer em senhas guardadas', () => {
    assert.equal(grauDoComando('rm -rf ./relatorios'), 'apagar_de_vez');
    assert.equal(grauDoComando('git push --force origin main'), 'apagar_de_vez');
    assert.equal(grauDoComando('security find-generic-password -s banco -w'), 'senha');
    assert.equal(grauDoComando('cat ~/.ssh/id_ed25519'), 'senha');
    assert.equal(grauDoComando('python3 -c "print(2+2)"'), null);
    assert.equal(grauDoComando('rm rascunho.txt'), null, 'apagar um arquivo comum não é grau máximo');
  });
  test('computador: as protegidas de sempre viram as classes', () => {
    assert.equal(grauDaProtecao(classificar('type', { text: '4111 1111 1111 1111' }).protegida), 'pagamento');
    assert.equal(grauDaProtecao(classificar('type', { text: 'senha: hunter2-Forte!' }).protegida), 'senha');
    assert.equal(grauDaProtecao(classificar('type', { text: 'rm -rf /home/x' }).protegida), 'apagar_de_vez');
  });
  const PLUGIN = path.join(import.meta.dirname, '..', '..', 'hermes', 'plugins', 'ergon_bridge', '__init__.py');
  test('as palavras do plugin do motor são as mesmas (o portão das ferramentas de terceiros decide por elas)', { skip: !fs.existsSync(PLUGIN) && 'o plugin do motor não vem nesta cópia (imagem de teste)' }, () => {
    const py = fs.readFileSync(PLUGIN, 'utf8');
    const bloco = /_GRAU_PALAVRAS = \{([\s\S]*?)\n\}/.exec(py)?.[1] ?? '';
    for (const g of GRAUS) {
      const linha = new RegExp(`"${g}": \\(([^)]*)\\)`).exec(bloco)?.[1] ?? '';
      assert.deepEqual([...linha.matchAll(/"([^"]+)"/g)].map((m) => m[1]), [...PALAVRAS_DO_GRAU[g]], `palavras de ${g}`);
    }
    const leitura = /_GRAU_LEITURA = re\.compile\(r"([^"]+)"\)/.exec(py)?.[1];
    const ts = fs.readFileSync(path.join(import.meta.dirname, '..', '..', 'shared', 'grau.ts'), 'utf8');
    assert.equal(`/${leitura}/`, /const LEITURA = (\/[^\n]+\/);/.exec(ts)?.[1]);
  });
  test('catálogo: toda protegida tem classe; ação que escreve com nome de dinheiro, senha ou apagar de vez declara a sua', () => {
    const faltam: string[] = [];
    let comClasse = 0;
    for (const def of INTEGRATIONS) {
      for (const a of acoesDe(def.kind)) {
        if (a.grau) comClasse++;
        if (a.protegida && !a.grau) faltam.push(`${def.kind}:${a.id} (protegida sem classe)`);
        const escreve = typeof a.risco === 'function' || a.risco !== 'ler';
        if (escreve && grauPeloNome(a.id) && !a.grau) faltam.push(`${def.kind}:${a.id} (o nome diz ${grauPeloNome(a.id)})`);
      }
    }
    assert.deepEqual(faltam, []);
    assert.ok(comClasse >= 9, `${comClasse} ações com classe`);
  });
  test('ação com classe é sempre-protegida: nem "Liberar tudo" nem uma regra aprovada passam por cima', () => {
    const base = { risco: 'enviar' as const, origem: 'pessoa' as const, leuDeFora: false, codigoLigado: false, ajuste: 'regra' as const, confirmarOrganizar: false, sempreConfirma: true, nivel: 'livre' as const };
    assert.equal(decidir({ ...base, liberarTudo: true, regra: true, protegida: true }), 'confirmar');
  });
});

describe('a classe no cartão e nos fluxos', () => {
  let h: Harness; let s: Session;
  before(async () => { throttle.reset(); h = await harness(); s = await setupOwner(h); });
  after(async () => { await h.close(); });

  test('o cartão de um comando que apaga de vez e o de um pagamento por aplicativo levam a classe e o selo', () => {
    const apagar = modeloDoCartao(h.db, { kind: 'aprovacao', summary: 'Hipátia quer rodar um comando.', payload: JSON.stringify({ comando: 'rm -rf rascunhos/antigos', risco: 'apaga' }) });
    assert.equal(apagar.grau, 'apagar_de_vez'); assert.equal(apagar.tipo, 'apagar'); assert.ok(apagar.selos.includes('grauMaximo'));
    const pagar = modeloDoCartao(h.db, { kind: 'aprovacao', summary: 'Hipátia pede um pagamento.', payload: JSON.stringify({ envio: true, grau: 'pagamento', comando: '{"valor": 120}' }) });
    assert.equal(pagar.tipo, 'pagamento'); assert.equal(pagar.grau, 'pagamento');
    const chave = modeloDoCartao(h.db, { kind: 'segredo', summary: 'Chave pedida', payload: null });
    assert.equal(chave.grau, 'senha');
    const comum = modeloDoCartao(h.db, { kind: 'sector_new', summary: 'Criar o setor Vendas', payload: null });
    assert.equal(comum.grau, undefined);
  });

  test('aprovação por escopo: "pagamentos que eu pedir → eu aprovo" é um fluxo pela classe; o resto segue sem ele', async () => {
    const r = await req(h, 'POST', '/api/aprovacoes/fluxos', s, { nome: 'Meus pagamentos', escopo: { graus: ['pagamento'], pedidoPor: [s.userId] }, fluxo: { etapas: [{ quem: [{ pessoa: s.userId }], precisa: 1 }] } });
    assert.equal(r.status, 200, JSON.stringify(r.json));
    recordProposals(h.db, h.bus, s.workspaceId, { conversationId: null, runId: null }, [
      { kind: 'aprovacao', pedido: 'req-1', agente: 'Hipátia', comando: '{"valor": 120}', descricao: '', resumo: 'Hipátia pede um pagamento (grau máximo) por um aplicativo conectado.', envio: true, grau: 'pagamento' },
      { kind: 'sector_new', name: 'Vendas', description: 'x' },
    ]);
    const lista = (await req(h, 'GET', '/api/decisions', s)).json.proposals as Array<{ kind: string; fluxo?: { origem: string } }>;
    assert.equal(lista.find((p) => p.kind === 'aprovacao')?.fluxo?.origem, 'regra', 'o pagamento entrou no fluxo');
    assert.equal(lista.find((p) => p.kind === 'sector_new')?.fluxo, undefined, 'o resto não');
  });
});
