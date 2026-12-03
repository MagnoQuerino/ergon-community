/**
 * Desfazer e refazer ações do Ergon (rc.50, item 8): Ctrl+Z fora de um campo de texto. Uma pilha por pessoa, por 24 h.
 *
 * O que entra: as rotas da lista DESFAZIVEIS (mexer num card: coluna, responsável, prazo, nome, descrição, concluir,
 * arquivar; pausar, retomar e renomear uma rotina). Antes de a rota rodar, guarda o valor de agora dos campos pedidos; se
 * ela deu certo, a ação entra na pilha. Vale para o que a pessoa faz na tela e para o que um agente fez a pedido dela
 * pela gestão (a mesma rota, com a sessão dela): é o "desfazer no lugar de perguntar antes" do nível Livre.
 *
 * Desfazer roda a mesma rota com o "antes" (passa pelas mesmas validações; se a tela recusar, diz o motivo); refazer,
 * com o "depois". Nunca desfaz a ação de outra pessoa. E-mail e mensagem enviados não têm volta: não entram aqui.
 */
import type { Db } from '../db/db.ts';
import { id, now } from '../lib/util.ts';

interface Desfazivel {
  /** o tipo do alvo, para a frase da tela */
  tipo: 'tarefa' | 'rotina' | 'agente';
  /** os campos do corpo da rota → a coluna da tabela (e como voltar ao formato do corpo) */
  campos: Record<string, { col: string; bool?: boolean; json?: boolean }>;
  ler: (db: Db, ws: string, alvo: string) => Record<string, unknown> | undefined;
  nome: (linha: Record<string, unknown>) => string;
}
export const DESFAZIVEIS: Record<string, Desfazivel> = {
  'PATCH /api/tasks/:id': {
    tipo: 'tarefa',
    campos: { title: { col: 'title' }, description: { col: 'description' }, columnId: { col: 'column_id' }, agentId: { col: 'agent_id' },
      completed: { col: 'completed', bool: true }, archived: { col: 'archived', bool: true }, dueOn: { col: 'due_on' } },
    ler: (db, ws, alvo) => db.get('SELECT number, title, description, column_id, agent_id, completed, archived, due_on FROM tasks WHERE id = ? AND workspace_id = ?', alvo, ws),
    nome: (l) => `#${l.number} ${String(l.title ?? '')}`.trim(),
  },
  // rc.51 (Livre ampliado): as ferramentas e competências que o coordenador deu ou tirou (Ctrl+Z tira na hora)
  'PATCH /api/agents/:id': {
    tipo: 'agente',
    campos: { tools: { col: 'tools', json: true }, hermesSkills: { col: 'hermes_skills', json: true } },
    ler: (db, ws, alvo) => db.get('SELECT name, tools, hermes_skills FROM agents WHERE id = ? AND workspace_id = ?', alvo, ws),
    nome: (l) => String(l.name ?? ''),
  },
  'PATCH /api/routines/:id': {
    tipo: 'rotina',
    campos: { status: { col: 'status' }, name: { col: 'name' } },
    ler: (db, ws, alvo) => db.get('SELECT name, status FROM routines WHERE id = ? AND workspace_id = ?', alvo, ws),
    nome: (l) => String(l.name ?? ''),
  },
};
const VALIDADE_MS = 24 * 3600_000;
const MAX_POR_PESSOA = 200;

export interface Pendente { metodo: string; rota: string; tipo: string; nome: string; antes: Record<string, unknown>; depois: Record<string, unknown>; runId?: string }

/** Antes da rota: o valor de agora dos campos que ela vai mudar. null = não é desfazível (ou nada muda). */
export function antesDaRota(db: Db, ws: string, metodo: string, rotaModelo: string, url: string, params: Record<string, string>, corpo: unknown, runId?: string): Pendente | null {
  const d = DESFAZIVEIS[`${metodo} ${rotaModelo}`];
  if (!d || !params.id || !corpo || typeof corpo !== 'object') return null;
  const linha = d.ler(db, ws, params.id);
  if (!linha) return null;
  const antes: Record<string, unknown> = {}; const depois: Record<string, unknown> = {};
  for (const [campo, c] of Object.entries(d.campos)) {
    if (!(campo in (corpo as object))) continue;
    const v = linha[c.col];
    const atual = c.bool ? !!Number(v) : c.json ? (() => { try { return JSON.parse(String(v ?? '[]')) as unknown; } catch { return []; } })() : v ?? null;
    const novo = (corpo as Record<string, unknown>)[campo];
    if (c.json ? JSON.stringify(atual) === JSON.stringify(novo) : atual === novo) continue;
    antes[campo] = atual; depois[campo] = novo;
  }
  if (!Object.keys(antes).length) return null;
  return { metodo, rota: url.split('?')[0], tipo: d.tipo, nome: d.nome(linha), antes, depois, ...(runId ? { runId } : {}) };
}

/** A rota deu certo: a ação entra na pilha da pessoa (e a pilha antiga vai embora). */
export function registrar(db: Db, ws: string, userId: string, p: Pendente): void {
  const t = now();
  db.run(`INSERT INTO desfazer_acoes (id, workspace_id, user_id, metodo, rota, alvo_tipo, alvo_nome, antes, depois, estado, created_at, mudou_em, run_id)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'feito', ?, ?, ?)`, id('dfz'), ws, userId, p.metodo, p.rota, p.tipo, db.seal(ws, p.nome), JSON.stringify(p.antes), JSON.stringify(p.depois), t, t, p.runId ?? null);
  // a ação nova apaga o que estava desfeito (como em todo editor: depois de mudar, não há mais "refazer" daquilo)
  db.run("DELETE FROM desfazer_acoes WHERE workspace_id = ? AND user_id = ? AND estado = 'desfeito'", ws, userId);
  db.run('DELETE FROM desfazer_acoes WHERE workspace_id = ? AND user_id = ? AND (created_at < ? OR id NOT IN (SELECT id FROM desfazer_acoes WHERE workspace_id = ? AND user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?))',
    ws, userId, new Date(Date.now() - VALIDADE_MS).toISOString(), ws, userId, MAX_POR_PESSOA);
}

export interface Passo { id: string; metodo: string; rota: string; tipo: string; nome: string; corpo: Record<string, unknown>; campos: string[] }
/** A próxima a desfazer (a última feita) ou a refazer (a última desfeita). */
export function proximo(db: Db, ws: string, userId: string, sentido: 'desfazer' | 'refazer'): Passo | null {
  const r = db.get<{ id: string; metodo: string; rota: string; alvo_tipo: string; alvo_nome: string | null; antes: string; depois: string }>(
    `SELECT id, metodo, rota, alvo_tipo, alvo_nome, antes, depois FROM desfazer_acoes WHERE workspace_id = ? AND user_id = ? AND estado = ? AND created_at >= ? ORDER BY mudou_em DESC, rowid DESC LIMIT 1`,
    ws, userId, sentido === 'desfazer' ? 'feito' : 'desfeito', new Date(Date.now() - VALIDADE_MS).toISOString());
  if (!r) return null;
  const corpo = JSON.parse(sentido === 'desfazer' ? r.antes : r.depois) as Record<string, unknown>;
  return { id: r.id, metodo: r.metodo, rota: r.rota, tipo: r.alvo_tipo, nome: r.alvo_nome ?? '', corpo, campos: Object.keys(corpo) };
}
/** rc.51 (§1.2): um passo escolhido (o Desfazer de uma linha da execução da rotina), só da própria pessoa e dentro do prazo. */
export function porId(db: Db, ws: string, userId: string, passoId: string): Passo | null {
  const r = db.get<{ id: string; metodo: string; rota: string; alvo_tipo: string; alvo_nome: string | null; antes: string }>(
    "SELECT id, metodo, rota, alvo_tipo, alvo_nome, antes FROM desfazer_acoes WHERE id = ? AND workspace_id = ? AND user_id = ? AND estado = 'feito' AND created_at >= ?",
    passoId, ws, userId, new Date(Date.now() - VALIDADE_MS).toISOString());
  if (!r) return null;
  const corpo = JSON.parse(r.antes) as Record<string, unknown>;
  return { id: r.id, metodo: r.metodo, rota: r.rota, tipo: r.alvo_tipo, nome: r.alvo_nome ?? '', corpo, campos: Object.keys(corpo) };
}

export interface FeitoSozinho { em: string; texto: string; tipo: 'gestao' | 'conta'; desfazer: { id: string; estado: 'feito' | 'desfeito'; podeDesfazer: boolean } | null }
/**
 * rc.51 (Livre ampliado, §1.2): o que um trabalho (a execução de uma rotina) fez sozinho, sem cartão: as mudanças no
 * Ergon pela gestão (auditoria gestao.direta e gestao.ferramentas) e as ações nas contas que foram direto. Desfazer só
 * onde há volta (a pilha do Ctrl+Z, por 24 h, da própria pessoa); e-mail e mensagem enviados não têm volta.
 */
export function feitoSozinho(db: Db, ws: string, runId: string, agentId: string | null, desde: string, ate: string | null, quem: string): FeitoSozinho[] {
  const fim = ate ?? new Date(Date.now() + 60_000).toISOString();
  const auditoria = agentId ? db.all<{ action: string; evidence: string | null; result: string; created_at: string }>(
    "SELECT action, evidence, result, created_at FROM audit_events WHERE workspace_id = ? AND actor_type = 'agent' AND actor_id = ? AND action IN ('gestao.direta', 'gestao.ferramentas') AND created_at >= ? AND created_at <= ? ORDER BY created_at, rowid",
    ws, agentId, desde, fim).filter((a) => { try { return (JSON.parse(a.evidence ?? '{}') as { run?: string }).run === runId; } catch { return false; } }) : [];
  const passos = db.all<{ id: string; user_id: string; estado: 'feito' | 'desfeito'; created_at: string }>(
    'SELECT id, user_id, estado, created_at FROM desfazer_acoes WHERE workspace_id = ? AND run_id = ? ORDER BY created_at, rowid', ws, runId);
  const validade = new Date(Date.now() - VALIDADE_MS).toISOString();
  const usados = new Set<string>();
  const itens: FeitoSozinho[] = [];
  let anterior = '';
  for (const a of auditoria) {
    // a gestão roda a rota (a pilha guarda o passo) e só depois audita: o passo desta linha é o último antes dela
    const p = a.action === 'gestao.direta' && /: feito$/.test(a.result)
      ? [...passos].reverse().find((x) => !usados.has(x.id) && x.created_at <= a.created_at && x.created_at >= anterior) : undefined;
    if (a.action === 'gestao.direta' && !/: feito$/.test(a.result)) { anterior = a.created_at; continue; }
    if (p) usados.add(p.id);
    itens.push({ em: a.created_at, tipo: 'gestao', texto: a.result.replace(/: feito$/, '').replace(/\s*\([^)]*\)$/, '').replace(/\. Ctrl\+Z desfaz\.$/, ''),
      desfazer: p ? { id: p.id, estado: p.estado, podeDesfazer: p.user_id === quem && p.created_at >= validade } : null });
    anterior = a.created_at;
  }
  for (const c of db.all<{ conexao: string; acao: string; resumo: string | null; created_at: string }>(
    "SELECT conexao, acao, resumo, created_at FROM conexao_acoes WHERE workspace_id = ? AND run_id = ? AND decisao = 'direto' AND status = 'feita' AND risco != 'ler' ORDER BY created_at, rowid", ws, runId)) {
    itens.push({ em: c.created_at, tipo: 'conta', texto: c.resumo || `${c.conexao}: ${c.acao}`, desfazer: null });
  }
  return itens.sort((x, y) => x.em.localeCompare(y.em));
}

export function marcar(db: Db, passoId: string, estado: 'feito' | 'desfeito'): void {
  db.run('UPDATE desfazer_acoes SET estado = ?, mudou_em = ? WHERE id = ?', estado, now(), passoId);
}
/** A lista do que dá para desfazer (Alt+Z): as últimas, da mais nova para a mais velha. */
export function historico(db: Db, ws: string, userId: string): Array<{ id: string; tipo: string; nome: string; campos: string[]; estado: string; em: string }> {
  return db.all<{ id: string; alvo_tipo: string; alvo_nome: string | null; antes: string; estado: string; mudou_em: string }>(
    'SELECT id, alvo_tipo, alvo_nome, antes, estado, mudou_em FROM desfazer_acoes WHERE workspace_id = ? AND user_id = ? AND created_at >= ? ORDER BY mudou_em DESC, rowid DESC LIMIT 30',
    ws, userId, new Date(Date.now() - VALIDADE_MS).toISOString())
    .map((r) => ({ id: r.id, tipo: r.alvo_tipo, nome: r.alvo_nome ?? '', campos: Object.keys(JSON.parse(r.antes) as object), estado: r.estado, em: r.mudou_em }));
}
