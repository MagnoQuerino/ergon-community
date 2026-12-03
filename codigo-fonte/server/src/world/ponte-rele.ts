/**
 * Relé de pontes, o lado do app (rc.51, simbiose frente F). Com ele ligado, a ponte chega a este Ergon pelo World, sem
 * túnel: este app busca os pedidos (POST /v1/ponte-rele/esperar, espera até 25 s), roda cada um na Ponte local e devolve a
 * resposta no próximo pedido. Com o SDK do Ergon o conteúdo vai selado (/bridge/v1/sealed, ou /ponte/v1/selado) e o World não lê; MCP e OpenAI
 * passam em claro (a tela diz). Só para quem tem plano (o World confere). Ligar e desligar é só pela tela, pela pessoa.
 */
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { Db } from '../db/db.ts';
import { HttpError } from '../lib/util.ts';
import type { AuthContext } from '../services/auth.ts';
import { getSetting, setSetting } from '../services/sectors.ts';
import type { WorldHost } from '../world-hook.ts';
import type { WorldClient } from './link.ts';

interface Deps {
  app: FastifyInstance; db: Db; client: WorldClient;
  auth: (req: FastifyRequest) => AuthContext;
  worldWs: (a: { userId: string; workspaceId: string }) => string | null;
  session: (userId: string) => string | null;
  ponte: NonNullable<WorldHost['ponte']>;
  /** testes: espera entre tentativas */
  pausaMs?: number;
}
interface Estado { releId: string; endereco: string }
const CHAVE = (userId: string) => `ponte.rele:${userId}`;
type Resposta = { id: string; status: number; cabecalhos: Record<string, string>; corpo: string | null };

export function registerReleDePontes(d: Deps): { parar: () => void } {
  const lacos = new Map<string, { parar: boolean }>();
  const dorme = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
  const ler = (ws: string, userId: string): Estado | null => { try { return JSON.parse(getSetting(d.db, ws, CHAVE(userId)) ?? 'null') as Estado | null; } catch { return null; } };

  const laco = (userId: string, ws: string, e: Estado) => {
    const k = `${userId}|${ws}`;
    const antes = lacos.get(k);
    if (antes && !antes.parar) return;
    const st = { parar: false }; lacos.set(k, st);
    void (async () => {
      let respostas: Resposta[] = [];
      while (!st.parar) {
        const s = d.session(userId);
        if (!s) { await dorme(d.pausaMs ?? 30_000); continue; }
        try {
          const inicio = Date.now();
          const r = await d.client.call<{ pedidos: Array<{ id: string; metodo: string; caminho: string; cabecalhos: Record<string, string>; corpo: string | null }> }>(
            'POST', '/v1/ponte-rele/esperar', { releId: e.releId, respostas }, s, 40_000);
          respostas = await Promise.all((r.pedidos ?? []).slice(0, 50).map(async (p) => {
            try { return { id: p.id, ...(await d.ponte.executar(p, e.endereco)) }; }
            catch { return { id: p.id, status: 502, cabecalhos: { 'content-type': 'application/json' }, corpo: Buffer.from('{"error":"ponte","message":"A Ponte não respondeu."}').toString('base64') }; }
          }));
          // o World voltou vazio cedo demais (não devia): não insiste sem parar
          if (!respostas.length && Date.now() - inicio < 500) await dorme(1000);
        } catch (x) {
          // relé desligado no World (ou de outra conta): para e esquece; o resto (sem rede, World fora): tenta de novo
          if ((x as HttpError).status === 404 || (x as HttpError).code === 'rele_sem_plano') { st.parar = true; setSetting(d.db, ws, CHAVE(userId), 'null'); break; }
          await dorme(d.pausaMs ?? 5_000);
        }
      }
      if (lacos.get(k) === st) lacos.delete(k);
    })();
  };

  // os relés que estavam ligados voltam com o app
  for (const r of d.db.all<{ workspace_id: string; key: string; value: string }>("SELECT workspace_id, key, value FROM workspace_settings WHERE key LIKE 'ponte.rele:%'")) {
    try { const e = JSON.parse(r.value) as Estado | null; if (e?.releId) laco(r.key.slice('ponte.rele:'.length), r.workspace_id, e); } catch { /* estado estragado: fica desligado */ }
  }

  d.app.get('/api/pontes/rele', async (req) => {
    const a = d.auth(req);
    const e = ler(a.workspaceId, a.userId);
    return { disponivel: !!d.session(a.userId) && !!d.worldWs(a), ligado: !!e, endereco: e?.endereco ?? null };
  });
  d.app.post('/api/pontes/rele', { schema: { body: { type: 'object', additionalProperties: false, required: ['ligar'], properties: { ligar: { type: 'boolean' } } } } }, async (req) => {
    if (req.headers['x-ergon-gestao']) throw new HttpError(403, 'gestao_so_no_app', 'Pontes se gerenciam só no app do Ergon, pela pessoa.');
    const a = d.auth(req);
    const s = d.session(a.userId); const sws = d.worldWs(a);
    if (!s || !sws) throw new HttpError(409, 'rele_sem_world', 'Conecte este workspace ao Ergon World para usar o relé.');
    const k = `${a.userId}|${a.workspaceId}`;
    if ((req.body as { ligar: boolean }).ligar) {
      const r = await d.client.call<{ releId: string; endereco: string }>('POST', '/v1/ponte-rele', { workspaceId: sws }, s);
      const e = { releId: r.releId, endereco: r.endereco };
      setSetting(d.db, a.workspaceId, CHAVE(a.userId), JSON.stringify(e));
      laco(a.userId, a.workspaceId, e);
      return { ligado: true, endereco: e.endereco };
    }
    const st = lacos.get(k); if (st) st.parar = true;
    setSetting(d.db, a.workspaceId, CHAVE(a.userId), 'null');
    await d.client.call('POST', '/v1/ponte-rele/desligar', { workspaceId: sws }, s).catch(() => undefined);
    return { ligado: false, endereco: null };
  });
  const parar = () => { for (const st of lacos.values()) st.parar = true; };
  d.app.addHook('onClose', async () => parar());
  return { parar };
}
