/**
 * Webhooks de saída da Ponte (rc.51, simbiose §1.1, face 5): cada evento da pessoa (o mesmo vocabulário do asyncapi.yaml)
 * vai por POST para o endereço que ela configurou no app — n8n, Node-RED, Zapier, Make, automações do Home Assistant.
 *
 * O envelope sai em inglês (o padrão da comunidade). Assinatura: `Ergon-Signature` (e `Ergon-Assinatura`, o mesmo valor):
 * `t=<segundos>,v1=<hex(HMAC-SHA256(segredo, "<t>.<corpo>"))>`; quem recebe confere e
 * recusa carimbo com mais de 5 minutos. Ordem garantida por webhook (um evento só sai depois do anterior). Falhou:
 * tenta de novo com recuo (5 s, 10 s, 20 s… até 1 h); 10 falhas seguidas desligam o webhook e a pessoa é avisada no app.
 * Só sai com a face "webhooks" ligada na ponte, com a pessoa desbloqueada e fora do modo limpo.
 */
import crypto from 'node:crypto';
import { Recusado, conferirUrl, postarSeguro } from '../visuais/rede.ts';
import type { Db } from '../../db/db.ts';
import { EVENTOS_EN, eventoEmIngles } from './ingles.ts';
import { HttpError, id, now } from '../../lib/util.ts';
import { audit, type Bus } from '../bus.ts';
import { estaBloqueado } from '../freio.ts';
import type { PonteRow } from './nucleo.ts';

export const WEBHOOK_FALHAS_MAX = 10;
const RECUO_MS = (falhas: number) => Math.min(3600_000, 5000 * 2 ** Math.max(0, falhas - 1));
const LOTE = 20;

export const assinarWebhook = (segredo: string, t: number, corpo: string) => crypto.createHmac('sha256', segredo).update(`${t}.${corpo}`).digest('hex');

interface WebhookRow { id: string; workspace_id: string; ponte_id: string; url: string; segredo: string; eventos: string; ativo: number; cursor: number; falhas: number; proxima_em: string | null; ultimo_erro: string | null; ultima_entrega: string | null; created_at: string }

export interface DepsWebhooks {
  db: Db; bus: Bus;
  limpo: () => boolean;
  /** os eventos da pessoa a partir de um cursor (Pontes.eventos) */
  eventos: (ws: string, userId: string, desde: number, limite: number) => { eventos: Array<{ id: number; tipo: string; dados: unknown; em: string }>; proximo: number };
  /** o último cursor agora (um webhook novo começa daqui: não manda o passado) */
  ultimo: (ws: string, userId: string) => number;
  fetch?: typeof fetch;
  timeoutMs?: number;
  /** na nuvem: só endereço público, conferido a cada entrega (revisão de segurança: sem SSRF) */
  nuvem?: boolean;
}

export class WebhooksDaPonte {
  private readonly d: DepsWebhooks;
  private rodando = false;
  constructor(d: DepsWebhooks) { this.d = d; }

  // ---------- no app (Conexões › Pontes)
  listar(ws: string, pid: string) {
    return this.d.db.all<WebhookRow>('SELECT * FROM ponte_webhooks WHERE workspace_id = ? AND ponte_id = ? ORDER BY created_at', ws, pid)
      .map((w) => ({ id: w.id, url: w.url, eventos: JSON.parse(w.eventos) as string[], ativo: !!w.ativo, falhas: w.falhas, ultimo_erro: w.ultimo_erro, ultima_entrega: w.ultima_entrega, created_at: w.created_at }));
  }
  criar(ws: string, userId: string, p: PonteRow, url: string, eventos: string[] = []): { id: string; segredo: string } {
    let u: URL;
    try { u = new URL(url); } catch { throw new HttpError(400, 'url', 'Endereço inválido.'); }
    if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new HttpError(400, 'url', 'Use um endereço http ou https.');
    if (u.username || u.password) throw new HttpError(400, 'url', 'Não ponha usuário e senha no endereço: confira a assinatura do Ergon.');
    if (this.d.nuvem) { try { conferirUrl(u.toString()); } catch { throw new HttpError(400, 'url', 'Na nuvem, só endereço público (portas 80 e 443).'); } }
    if (this.d.db.get<{ n: number }>('SELECT COUNT(*) AS n FROM ponte_webhooks WHERE ponte_id = ?', p.id)!.n >= 5) throw new HttpError(400, 'limite', 'No máximo 5 webhooks por ponte.');
    const wid = id('pwh');
    const segredo = `ergw_${crypto.randomBytes(24).toString('base64url')}`;
    this.d.db.run(`INSERT INTO ponte_webhooks (id, workspace_id, ponte_id, url, segredo, eventos, cursor, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      wid, ws, p.id, u.toString().slice(0, 500), this.d.db.seal(ws, segredo), JSON.stringify([...new Set(eventos)].slice(0, 30)), this.d.ultimo(ws, p.user_id), now());
    audit(this.d.db, this.d.bus, { workspaceId: ws, actorType: 'user', actorId: userId, action: 'ponte.webhook.criar', targetType: 'ponte', targetId: p.id, evidence: { host: u.host }, result: `webhook da ponte "${p.nome}" para ${u.host}` });
    this.d.bus.publish(ws, 'pontes.changed', {});
    return { id: wid, segredo };
  }
  remover(ws: string, userId: string, pid: string, wid: string): void {
    if (!this.d.db.get('SELECT 1 AS x FROM ponte_webhooks WHERE id = ? AND workspace_id = ? AND ponte_id = ?', wid, ws, pid)) throw new HttpError(404, 'not_found', 'webhook não encontrado');
    this.d.db.run('DELETE FROM ponte_webhooks WHERE id = ?', wid);
    audit(this.d.db, this.d.bus, { workspaceId: ws, actorType: 'user', actorId: userId, action: 'ponte.webhook.remover', targetType: 'ponte', targetId: pid, result: 'webhook removido' });
    this.d.bus.publish(ws, 'pontes.changed', {});
  }
  /** Religar um webhook que desligou sozinho (recomeça do evento de agora: o que passou não vai). */
  religar(ws: string, userId: string, pid: string, wid: string): void {
    const w = this.d.db.get<WebhookRow>('SELECT * FROM ponte_webhooks WHERE id = ? AND workspace_id = ? AND ponte_id = ?', wid, ws, pid);
    if (!w) throw new HttpError(404, 'not_found', 'webhook não encontrado');
    this.d.db.run('UPDATE ponte_webhooks SET ativo = 1, falhas = 0, proxima_em = NULL, cursor = ? WHERE id = ?', this.d.ultimo(ws, userId), wid);
    this.d.bus.publish(ws, 'pontes.changed', {});
  }

  // ---------- a entrega (o app chama a cada poucos segundos)
  async entregar(agora = Date.now()): Promise<number> {
    if (this.rodando || this.d.limpo()) return 0;
    this.rodando = true;
    let enviados = 0;
    try {
      const ws = this.d.db.all<WebhookRow & { p_user: string; p_faces: string; p_revogada: string | null }>(
        `SELECT w.*, p.user_id AS p_user, p.faces AS p_faces, p.revogada_em AS p_revogada FROM ponte_webhooks w JOIN pontes p ON p.id = w.ponte_id WHERE w.ativo = 1`);
      for (const w of ws) {
        if (w.p_revogada || !JSON.parse(w.p_faces).includes('webhooks') || estaBloqueado(this.d.db, w.p_user)) continue;
        if (w.proxima_em && Date.parse(w.proxima_em) > agora) continue;
        enviados += await this.entregarUm(w, w.p_user);
      }
    } finally { this.rodando = false; }
    return enviados;
  }

  private async entregarUm(w: WebhookRow, userId: string): Promise<number> {
    const filtro = new Set(JSON.parse(w.eventos) as string[]);
    const r = this.d.eventos(w.workspace_id, userId, w.cursor, LOTE);
    let n = 0;
    for (const e of r.eventos) {
      if (filtro.size && !filtro.has(e.tipo) && !filtro.has(EVENTOS_EN[e.tipo] ?? '')) { this.d.db.run('UPDATE ponte_webhooks SET cursor = ? WHERE id = ?', e.id, w.id); continue; }
      const corpo = JSON.stringify(eventoEmIngles({ id: e.id, tipo: e.tipo, dados: e.dados, em: e.em }));
      const t = Math.floor(Date.now() / 1000);
      let erro: string | null = null;
      try {
        const assinatura = `t=${t},v1=${assinarWebhook(w.segredo, t, corpo)}`;
        const evento = EVENTOS_EN[e.tipo] ?? e.tipo;
        const cab = { 'content-type': 'application/json', 'user-agent': 'Ergon-Bridge/1', 'ergon-event': evento, 'ergon-delivery': String(e.id), 'ergon-signature': assinatura,
          'ergon-evento': evento, 'ergon-entrega': String(e.id), 'ergon-assinatura': assinatura };
        const status = this.d.nuvem && !this.d.fetch
          ? (await postarSeguro(w.url, corpo, cab, { tempoMs: this.d.timeoutMs ?? 10_000 })).status
          : (await (this.d.fetch ?? fetch)(w.url, { method: 'POST', body: corpo, redirect: 'manual', signal: AbortSignal.timeout(this.d.timeoutMs ?? 10_000), headers: cab })).status;
        if (status < 200 || status >= 300) erro = `HTTP ${status}`;
      } catch (x) {
        // o erro cru (rede, nomes, portas) não volta à tela: só o tipo
        erro = x instanceof Recusado ? 'endereço recusado' : 'não respondeu';
      }
      if (erro) { this.falhou(w, erro); return n; }
      this.d.db.run('UPDATE ponte_webhooks SET cursor = ?, falhas = 0, proxima_em = NULL, ultimo_erro = NULL, ultima_entrega = ? WHERE id = ?', e.id, now(), w.id);
      n++;
    }
    return n;
  }

  private falhou(w: WebhookRow, erro: string): void {
    const falhas = w.falhas + 1;
    if (falhas >= WEBHOOK_FALHAS_MAX) {
      this.d.db.run('UPDATE ponte_webhooks SET ativo = 0, falhas = ?, ultimo_erro = ?, proxima_em = NULL WHERE id = ?', falhas, erro, w.id);
      audit(this.d.db, this.d.bus, { workspaceId: w.workspace_id, actorType: 'system', action: 'ponte.webhook.desligado', targetType: 'ponte', targetId: w.ponte_id, evidence: { erro },
        result: `webhook desligado depois de ${WEBHOOK_FALHAS_MAX} falhas seguidas (${erro}): religue em Conexões › Pontes` });
      this.d.bus.publish(w.workspace_id, 'pontes.changed', {});
      return;
    }
    this.d.db.run('UPDATE ponte_webhooks SET falhas = ?, ultimo_erro = ?, proxima_em = ? WHERE id = ?', falhas, erro, new Date(Date.now() + RECUO_MS(falhas)).toISOString(), w.id);
  }
}
