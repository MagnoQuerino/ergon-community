/**
 * O retrato do workspace para uma ponte (rc.51, simbiose §1.3): o significado, nunca a arte. A ponte decide como mostrar
 * (a vila no jogo, o painel do carro, o rosto do robô); o Ergon diz quem está trabalhando, o que há no quadro, o que
 * espera a pessoa e o que cada prédio da cidade significa.
 */
import type { Db } from '../../db/db.ts';

/** O que cada lugar da cidade significa (a ponte põe o equivalente no mundo dela). */
export const SIGNIFICADOS_DA_CIDADE = [
  { chave: 'stoa', significado: 'trabalho da equipe (onde os agentes ficam trabalhando)' },
  { chave: 'agora', significado: 'reunião e conversa em grupo (salas)' },
  { chave: 'biblioteca', significado: 'pesquisa e documentos' },
  { chave: 'oficina', significado: 'execução de programas e código' },
  { chave: 'porto', significado: 'conexões com contas e aplicativos de fora' },
  { chave: 'templo', significado: 'coordenação' },
] as const;

export interface Pendente { id: string; tipo: string; titulo: string; topicos: string[]; grau: string | null; criado_em: string }

export function retrato(db: Db, ws: string, userId: string, pendentes: Pendente[], encarnados: Map<string, string> = new Map()) {
  const emAndamento = new Map(db.all<{ agent_id: string; status: string }>(
    "SELECT agent_id, status FROM runs WHERE workspace_id = ? AND status IN ('running', 'waiting_user', 'queued')", ws).map((r) => [r.agent_id, r.status]));
  const agentes = db.all<{ id: string; name: string; color: string | null; role: string | null; setor: string | null; status: string; coordinator: number }>(
    `SELECT a.id, a.name, a.color, a.role, p.name AS setor, a.status, a.coordinator FROM agents a LEFT JOIN profiles p ON p.id = a.profile_id
      WHERE a.workspace_id = ? ORDER BY a.coordinator DESC, a.created_at, a.rowid LIMIT 1000`, ws)
    .map((a) => ({
      id: a.id, nome: a.name, cor: a.color ?? '#1F5B6B', setor: a.setor, funcao: a.role, coordenador: !!a.coordinator,
      estado: a.status !== 'active' ? 'fora' : encarnados.has(a.id) ? 'em_corpo' : emAndamento.get(a.id) === 'waiting_user' ? 'esperando_voce' : emAndamento.has(a.id) ? 'trabalhando' : 'ocioso',
      corpo: encarnados.get(a.id) ?? null,
    }));
  const board = db.get<{ id: string }>("SELECT id FROM boards WHERE workspace_id = ? AND audience = 'team' ORDER BY created_at LIMIT 1", ws);
  const colunas = board ? db.all<{ id: string; name: string }>('SELECT id, name FROM columns WHERE board_id = ? ORDER BY position', board.id).map((c) => ({ id: c.id, nome: c.name })) : [];
  const nomeDaColuna = new Map(colunas.map((c) => [c.id, c.nome]));
  const cards = board ? db.all<{ id: string; number: number; title: string; column_id: string; agent: string | null; due_on: string | null; completed: number }>(
    `SELECT t.id, t.number, t.title, t.column_id, a.name AS agent, t.due_on, t.completed FROM tasks t LEFT JOIN agents a ON a.id = t.agent_id
      WHERE t.board_id = ? AND t.archived = 0 ORDER BY t.completed, t.updated_at DESC LIMIT 200`, board.id)
    .map((t) => ({ id: t.id, numero: t.number, titulo: t.title, coluna: nomeDaColuna.get(t.column_id) ?? null, responsavel: t.agent, prazo: t.due_on, concluido: !!t.completed })) : [];
  const rotinas = db.all<{ id: string; name: string; status: string }>("SELECT id, name, status FROM routines WHERE workspace_id = ? AND status IN ('active', 'paused') ORDER BY name LIMIT 200", ws)
    .map((r) => ({ id: r.id, nome: r.name, status: r.status === 'active' ? 'ativa' : 'pausada' }));
  const w = db.get<{ name: string }>('SELECT name FROM workspaces WHERE id = ?', ws);
  const u = db.get<{ display_name: string }>('SELECT display_name FROM users WHERE id = ?', userId);
  return {
    workspace: { nome: w?.name ?? '' }, pessoa: { nome: u?.display_name ?? '' },
    agentes, quadro: { colunas, cards }, aguardando_voce: pendentes, rotinas,
    cidade: { predios: SIGNIFICADOS_DA_CIDADE.map((p) => ({ ...p })) },
  };
}
