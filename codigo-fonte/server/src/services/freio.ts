/**
 * O freio da pessoa (rc.51, simbiose §2.3, regra 1): "Ergon, bloquear sistema" (ou "<coordenador>, bloquear sistema", ou
 * um comando que ela criou), dito ou escrito em qualquer lugar — app, ponte, canal —, trava o Ergon para ELA: as sessões
 * dela caem, as pontes e os canais dela param de aceitar pedidos. Desbloquear é entrar de novo no app, com a senha.
 *
 * Não para nada em andamento: rotinas, cards da equipe e os trabalhos de outras pessoas seguem. Senão uma pessoa com
 * permissão pararia a empresa inteira com uma frase. A frase não é segredo: ela só bloqueia.
 */
import { ehComandoDeSeguranca, fraseValida } from '../../../shared/comando-seguranca.ts';
import type { Db } from '../db/db.ts';
import { HttpError, id, now } from '../lib/util.ts';
import { audit, type Bus } from './bus.ts';

export type OrigemDoFreio = 'app' | 'ponte' | 'canal';

export function estaBloqueado(db: Db, userId: string): boolean {
  return !!db.get('SELECT 1 AS x FROM bloqueios_pessoa WHERE user_id = ?', userId);
}

/** Trava a pessoa: as sessões caem, e app, pontes e canais recusam os pedidos dela até ela entrar de novo com a senha. */
export function bloquear(db: Db, bus: Bus | null, ws: string | null, userId: string, origem: string): void {
  db.tx(() => {
    db.run('INSERT INTO bloqueios_pessoa (user_id, workspace_id, origem, bloqueado_em) VALUES (?, ?, ?, ?) ON CONFLICT (user_id) DO NOTHING', userId, ws, origem.slice(0, 80), now());
    db.run('DELETE FROM sessions WHERE user_id = ?', userId);
  });
  for (const w of db.all<{ workspace_id: string }>('SELECT workspace_id FROM memberships WHERE user_id = ?', userId)) {
    audit(db, bus, { workspaceId: w.workspace_id, actorType: 'user', actorId: userId, action: 'seguranca.bloquear', evidence: { origem: origem.slice(0, 80) },
      result: `Ergon bloqueado para esta pessoa (${origem.slice(0, 80)}); o que estava em andamento segue` });
    bus?.publish(w.workspace_id, 'seguranca.bloqueio', { userId });
  }
}

/** Entrar no app com a senha desbloqueia (é o "desbloquear no app, com a senha"). */
export function desbloquear(db: Db, bus: Bus | null, userId: string): boolean {
  const b = db.get<{ origem: string }>('SELECT origem FROM bloqueios_pessoa WHERE user_id = ?', userId);
  if (!b) return false;
  db.run('DELETE FROM bloqueios_pessoa WHERE user_id = ?', userId);
  for (const w of db.all<{ workspace_id: string }>('SELECT workspace_id FROM memberships WHERE user_id = ?', userId)) {
    audit(db, bus, { workspaceId: w.workspace_id, actorType: 'user', actorId: userId, action: 'seguranca.desbloquear', evidence: { origem: b.origem }, result: 'Ergon desbloqueado no app, com a senha' });
    bus?.publish(w.workspace_id, 'seguranca.bloqueio', { userId });
  }
  return true;
}

// ---------- os comandos de segurança da pessoa
export function comandosDe(db: Db, userId: string): Array<{ id: string; frase: string; created_at: string }> {
  return db.all<{ id: string; frase: string; created_at: string }>('SELECT id, frase, created_at FROM comandos_seguranca WHERE user_id = ? ORDER BY created_at', userId);
}
export function criarComando(db: Db, bus: Bus | null, ws: string, userId: string, frase: string): { id: string } {
  const f = String(frase ?? '').replace(/\s+/g, ' ').trim();
  if (!fraseValida(f)) throw new HttpError(400, 'frase', 'Use de 2 a 8 palavras, fáceis de dizer (ex.: "Jarvis, protocolo zero").');
  if (comandosDe(db, userId).length >= 10) throw new HttpError(400, 'limite', 'No máximo 10 comandos de segurança.');
  const cid = id('cmd');
  db.run('INSERT INTO comandos_seguranca (id, user_id, frase, created_at) VALUES (?, ?, ?, ?)', cid, userId, f, now());
  audit(db, bus, { workspaceId: ws, actorType: 'user', actorId: userId, action: 'seguranca.comando.criar', targetId: cid, result: 'comando de segurança criado' });
  return { id: cid };
}
export function removerComando(db: Db, bus: Bus | null, ws: string, userId: string, cid: string): void {
  if (!db.get('SELECT 1 AS x FROM comandos_seguranca WHERE id = ? AND user_id = ?', cid, userId)) throw new HttpError(404, 'not_found', 'comando não encontrado');
  db.run('DELETE FROM comandos_seguranca WHERE id = ? AND user_id = ?', cid, userId);
  audit(db, bus, { workspaceId: ws, actorType: 'user', actorId: userId, action: 'seguranca.comando.remover', targetId: cid, result: 'comando de segurança removido' });
}

/** Quem pode ser chamado na frase: "Ergon" e o coordenador do workspace. */
export function nomesDoFreio(db: Db, ws: string): string[] {
  const c = db.get<{ name: string }>("SELECT name FROM agents WHERE workspace_id = ? AND coordinator = 1 AND status = 'active'", ws);
  return ['Ergon', ...(c ? [c.name] : [])];
}

/**
 * O porteiro de todo pedido que chega em nome da pessoa (app, ponte, canal), antes de qualquer agente ler:
 * 'bloqueou' (era o comando: a pessoa acabou de ser bloqueada), 'bloqueado' (já estava: recuse) ou null (siga).
 */
export function freio(db: Db, bus: Bus | null, ws: string, userId: string, texto: string, origem: OrigemDoFreio, detalhe = ''): 'bloqueou' | 'bloqueado' | null {
  if (estaBloqueado(db, userId)) return 'bloqueado';
  if (!texto || texto.length > 200) return null;
  if (!ehComandoDeSeguranca(texto, nomesDoFreio(db, ws), comandosDe(db, userId).map((c) => c.frase))) return null;
  bloquear(db, bus, ws, userId, detalhe ? `${origem}: ${detalhe}` : origem);
  return 'bloqueou';
}
