/**
 * O andamento do agente nas respostas da conversa (rc.51, padronização, ponto 2): o que ele fez em cada resposta, a
 * partir do registro das ferramentas (run_tools), por tipo de passo (shared/andamento.ts). Nada do nome interno da
 * ferramenta vai à tela; o detalhe só nos passos em que é o pedido da própria pessoa (o que buscou, a página que leu).
 */
import type { Db } from '../db/db.ts';
import { clip } from '../lib/util.ts';
import { PASSO_COM_DETALHE, resumirPassos, tipoDoPasso, type PassoDaResposta, type ResumoDoAndamento } from '../../../shared/andamento.ts';

/** O resumo de cada resposta (por execução): quantos passos de cada tipo. */
export function andamentoDasRespostas(db: Db, ws: string, runIds: string[]): Map<string, ResumoDoAndamento[]> {
  const out = new Map<string, ResumoDoAndamento[]>();
  const ids = [...new Set(runIds)];
  for (let i = 0; i < ids.length; i += 400) {
    const lote = ids.slice(i, i + 400);
    const linhas = db.all<{ run_id: string; tool: string; ok: number | null }>(
      `SELECT run_id, tool, ok FROM run_tools WHERE workspace_id = ? AND run_id IN (${lote.map(() => '?').join(', ')}) ORDER BY run_id, seq`, ws, ...lote);
    const por = new Map<string, Array<{ tipo: ReturnType<typeof tipoDoPasso>; ok: boolean | null }>>();
    for (const l of linhas) { const x = por.get(l.run_id) ?? []; x.push({ tipo: tipoDoPasso(l.tool), ok: l.ok === null ? null : !!Number(l.ok) }); por.set(l.run_id, x); }
    for (const [r, passos] of por) out.set(r, resumirPassos(passos));
  }
  return out;
}

/** Os passos de uma resposta, na ordem. */
export function passosDaResposta(db: Db, ws: string, runId: string): PassoDaResposta[] {
  return db.all<{ tool: string; preview: string | null; ok: number | null; ms: number | null }>(
    'SELECT tool, preview, ok, ms FROM run_tools WHERE workspace_id = ? AND run_id = ? ORDER BY seq LIMIT 300', ws, runId)
    .map((l) => {
      const tipo = tipoDoPasso(l.tool);
      const detalhe = PASSO_COM_DETALHE.has(tipo) && l.preview ? clip(l.preview.replace(/\s+/g, ' ').trim(), 200) : '';
      return { tipo, ...(detalhe ? { detalhe } : {}), ok: l.ok === null ? null : !!Number(l.ok), ms: l.ms === null ? null : Number(l.ms) };
    });
}
