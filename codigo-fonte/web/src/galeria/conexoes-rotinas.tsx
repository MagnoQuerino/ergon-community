// Galeria (só desenvolvimento): Conexões e Rotinas no modelo da rc.51 — a grade com o selo do dicionário, o cartão de um
// aplicativo com as quatro seções, o cartão de rotina e o histórico em linha do tempo. Dados de exemplo; nada é enviado.
import { useState } from 'react';
import '../padrao/conexoes.css';
import { Detail, GradeDeBlocos, type Bloco, type EstadoDe } from '../views/ConexoesView.tsx';
import { History, RoutineCard } from '../views/RotinasView.tsx';
import type { Integration, Routine, RoutineRun } from '../lib/types.ts';

const nada = () => undefined;
const AGORA = Date.parse('2026-12-03T14:00:00Z');
const em = (min: number) => new Date(AGORA + min * 60_000).toISOString();

const TRELLO: Integration = {
  kind: 'trello', name: 'Trello', auth: 'token', group: 'tarefas', about: 'Quadros e cartões do Trello.', tasks: true, site: 'https://trello.com', soon: null,
  help: { url: 'https://trello.com/app-key', steps: 'Gere a chave e o token.' }, fields: [], state: 'connected', account: 'ana@empresa.com',
  connectedAt: em(-3000), lastSyncAt: em(-12), error: null, ready: true, setup: null, live: null,
};
const ESTADO: EstadoDe = {
  pronto: true, reload: nada,
  eu: { kind: 'trello', faltam: [], comErro: null, escreve: true, soLeitura: false, permissoes: { tipos: {}, acoes: {} },
    acoes: [{ id: 'ler', rotulo: 'Ler quadros e cartões', risco: 'ler' }, { id: 'criar', rotulo: 'Criar cartão', risco: 'organizar' }, { id: 'apagar', rotulo: 'Apagar cartão', risco: 'apagar' }] },
};
const REGISTRO = [
  { id: 'a1', action: 'conexao.acao', target_type: 'integration', target_id: 'trello', result: 'criou o cartão "Proposta revisada" em Vendas', created_at: em(-30), actor_type: 'agent', actor_id: null, evidence: null },
  { id: 'a2', action: 'conexao.confirmacao', target_type: 'integration', target_id: 'trello', result: 'espera confirmação: apagar um cartão', created_at: em(-90), actor_type: 'agent', actor_id: null, evidence: null },
  { id: 'a3', action: 'conexao.acao.error', target_type: 'integration', target_id: 'trello', result: 'o Trello recusou: quadro arquivado', created_at: em(-200), actor_type: 'agent', actor_id: null, evidence: null },
  { id: 'a4', action: 'integration.connect', target_type: 'integration', target_id: 'trello', result: 'conectado (conferido no serviço)', created_at: em(-3000), actor_type: 'user', actor_id: null, evidence: null },
];
const REGRAS = { regras: [{ id: 'r1', tipo: 'acao', oque: ['enviar'], conexoes: ['trello'], texto: 'comentar nos cartões sem pedir', alcance: '24h', alcanceTexto: 'por 24 h', criadaEm: em(-60), apagar: false, usos: 3 }], texto: [], propostas: { texto: [], cartoes: [] } };

const rotina = (id: string, extra: Partial<Routine>): Routine => ({
  id, name: 'Resumo das 16h', template: null, templateName: 'Resumo do dia', category: 'gestao', categoryLabel: 'Gestão', status: 'active', version: 3, conversationId: null, agentId: null,
  agentName: 'Aristóteles', hasSetup: false, trigger: { kind: 'schedule', days: [1, 2, 3, 4, 5], time: '16:00' }, schedule: 'seg a sex, 16:00', nextRunAt: em(120), lastRunAt: em(-1300), running: false,
  last: { id: 'x', status: 'succeeded', summary: '12 tarefas novas, 3 atrasadas.', finished_at: em(-1300), created_at: em(-1302), error: null },
  config: { sources: ['tarefas'], sourceLabels: ['Planner › 4 quadros', 'Outlook › caixa de entrada'], condition: 'sempre', instruction: '', extra: '', ajustes: [{ id: 'a', texto: 'Boleto e Pix nunca viram tarefa.', em: em(-5000) }, { id: 'b', texto: 'Cliente Leadia sempre no topo.', em: em(-4000) }], deliver: ['conversa'], staleDays: 3, params: {} },
  input: null, paramSpecs: [], missing: [], outputs: [], proposes: null, ...extra,
});
const ROTINAS = [
  rotina('rtn_a', {}),
  rotina('rtn_b', { name: 'Faturas do mês', trigger: { kind: 'manual' }, schedule: 'quando você pedir', nextRunAt: null, config: { ...rotina('x', {}).config, ajustes: [], sourceLabels: ['Asaas › cobranças'], deliver: ['conversa', 'arquivo'] },
    last: { id: 'y', status: 'failed', summary: null, finished_at: em(-60), created_at: em(-61), error: 'O Asaas não respondeu a tempo.' } }),
  rotina('rtn_c', { name: 'Backup do Drive', status: 'paused', last: null }),
];
const run = (id: string, min: number, status: RoutineRun['status'], extra: Partial<RoutineRun> = {}): RoutineRun => ({
  id, routine_id: 'rtn_a', name: 'Resumo das 16h', version: 3, trigger: 'schedule', slot: null, status, mode: 'real', run_id: null, summary: '12 tarefas novas, 3 atrasadas.', deliverables: [], error: null,
  created_at: em(min), started_at: em(min), finished_at: em(min + 2), tokens: 18214, cost: null, agent: 'Aristóteles', verdict: null, ...extra,
});
const EXECUCOES = [run('e1', -10, 'running', { summary: null }), run('e2', -1300, 'succeeded', { verdict: 'validado' }), run('e3', -1320, 'failed', { error: 'O Planner pediu para entrar de novo.', summary: null }), run('e4', -2800, 'skipped', { summary: 'Sem novidade.' })];

/** As respostas de exemplo desta seção, por cima do servidor simulado da galeria (instaladas uma vez, na primeira vez que desenha). */
let instalado = false;
function instalar() {
  if (instalado) return;
  instalado = true;
  const antes = window.fetch;
  const json = (o: unknown) => new Response(JSON.stringify(o), { status: 200, headers: { 'content-type': 'application/json' } });
  window.fetch = async (alvo, init) => {
    const url = String(typeof alvo === 'string' || alvo instanceof URL ? alvo : alvo.url).replace(location.origin, '');
    if ((init?.method ?? 'GET').toUpperCase() === 'GET') {
      if (url.startsWith('/api/activity')) return json(REGISTRO);
      if (url.startsWith('/api/conexoes/regras')) return json(REGRAS);
      if (url.startsWith('/api/routine-runs')) return json(EXECUCOES);
    }
    return antes(alvo, init);
  };
}

const BLOCOS: Bloco[] = [
  { kind: 'outlook', logo: 'microsoft', name: 'Microsoft 365', selo: { e: 'conectado' }, contas: 2, corpo: () => null },
  { kind: 'trello', name: 'Trello', selo: { e: 'desligado' }, corpo: () => null },
  { kind: 'pipefy', name: 'Pipefy', selo: { e: 'falhou' }, corpo: () => null },
  { kind: 'google', name: 'Google', selo: { e: 'andamento' }, corpo: () => null },
  { kind: 'tally', name: 'Tally', selo: { texto: 'em breve' }, soon: true, corpo: () => null },
];

export function GaleriaConexoes() {
  instalar();
  const [aberto, setAberto] = useState<string | null>(null);
  return (
    <div className="gal__pecas">
      <GradeDeBlocos blocos={BLOCOS} aberto={aberto} abrir={setAberto} />
      <div className="conn-tiles"><Detail i={TRELLO} reload={nada} estado={ESTADO} onClose={nada} /></div>
      <div className="conn-tiles"><Detail i={{ ...TRELLO, kind: 'asana', name: 'Asana', state: 'off', account: null, fields: [{ name: 'token', label: 'Token pessoal', secret: true, placeholder: '' }] }} reload={nada} estado={{ eu: null, pronto: true, reload: nada }} /></div>
    </div>
  );
}

export function GaleriaRotinas() {
  instalar();
  return (
    <div className="gal__pecas">
      {ROTINAS.map((r) => <RoutineCard key={r.id} r={r} coord={null} onOpenAgent={nada} onSetup={nada} onEdit={nada} reload={nada} />)}
      <History routines={ROTINAS} onOpenAgent={nada} />
    </div>
  );
}
