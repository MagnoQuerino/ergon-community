/**
 * Ajuda › Falar com o suporte e Meus chamados (rc.51, simbiose §4). O app repassa ao World com a sessão do aparelho da
 * pessoa; o direito (plano vigente, pago ou cortesia) é conferido lá. Os dados técnicos só vão se a pessoa marcar, e
 * são os mesmos do relato (versão, build, pontes ativas, modo limpo, idioma): nada dos dados locais dela.
 */
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { Db } from '../db/db.ts';
import { HttpError } from '../lib/util.ts';
import type { AuthContext } from '../services/auth.ts';
import { estadoDaBuild } from '../services/build.ts';
import { modoLimpo } from '../services/modo-limpo.ts';
import { readLang } from '../services/prefs.ts';
import { VERSION } from '../version.ts';
import type { WorldClient } from './link.ts';

interface Deps {
  app: FastifyInstance; db: Db; client: WorldClient;
  auth: (req: FastifyRequest) => AuthContext;
  worldWs: (a: { userId: string; workspaceId: string }) => string | null;
  session: (userId: string) => string | null;
}
const ID = /^C-[A-Z2-9]{6}$/;

export function registerSuporte(d: Deps): void {
  /** A sessão do World e o workspace World deste workspace; sem eles, o suporte não está disponível (a tela explica). */
  const ligado = (req: FastifyRequest) => {
    const a = d.auth(req);
    const s = d.session(a.userId); const ws = d.worldWs(a);
    return { a, s, ws };
  };
  const exigir = (x: ReturnType<typeof ligado>) => {
    if (!x.s || !x.ws) throw new HttpError(409, 'suporte_sem_world', 'Conecte este workspace ao Ergon World para falar com o suporte.');
    return { s: x.s, ws: x.ws };
  };
  const diagnostico = (a: AuthContext) => ({
    versaoMotor: VERSION, build: estadoDaBuild(), modoLimpo: modoLimpo(d.db), idioma: readLang(d.db, a.userId) ?? 'pt-BR',
    pontesAtivas: d.db.get<{ n: number }>('SELECT COUNT(*) AS n FROM pontes WHERE revogada_em IS NULL')?.n ?? 0,
  });
  const idDe = (req: FastifyRequest) => { const id = String((req.params as { id: string }).id); if (!ID.test(id)) throw new HttpError(404, 'chamado', 'Chamado não encontrado.'); return id; };

  d.app.get('/api/suporte/chamados', async (req) => {
    const x = ligado(req);
    if (!x.s || !x.ws) return { disponivel: false, chamados: [] };
    const r = await d.client.call<{ chamados: unknown[] }>('GET', `/v1/suporte/chamados?workspace=${encodeURIComponent(x.ws)}`, undefined, x.s);
    return { disponivel: true, chamados: r.chamados };
  });
  d.app.post('/api/suporte/chamados', { schema: { body: { type: 'object', additionalProperties: false, required: ['assunto', 'texto'], properties: {
    assunto: { type: 'string', minLength: 5, maxLength: 120 }, texto: { type: 'string', minLength: 10, maxLength: 4000 }, dadosTecnicos: { type: 'boolean' } } } } }, async (req) => {
    const x = ligado(req); const { s, ws } = exigir(x);
    const b = req.body as { assunto: string; texto: string; dadosTecnicos?: boolean };
    return d.client.call('POST', '/v1/suporte/chamados', { workspaceId: ws, assunto: b.assunto, texto: b.texto, ...(b.dadosTecnicos ? { diagnostico: diagnostico(x.a) } : {}) }, s);
  });
  /** A prévia exata dos dados técnicos (o que vai, se a pessoa marcar). */
  d.app.get('/api/suporte/dados-tecnicos', async (req) => diagnostico(d.auth(req)));
  d.app.get('/api/suporte/chamados/:id', async (req) => { const { s } = exigir(ligado(req)); return d.client.call('GET', `/v1/suporte/chamados/${idDe(req)}`, undefined, s); });
  d.app.post('/api/suporte/chamados/:id/mensagens', { schema: { body: { type: 'object', additionalProperties: false, required: ['texto'], properties: { texto: { type: 'string', minLength: 1, maxLength: 4000 } } } } },
    async (req) => { const { s } = exigir(ligado(req)); return d.client.call('POST', `/v1/suporte/chamados/${idDe(req)}/mensagens`, { texto: (req.body as { texto: string }).texto }, s); });
  d.app.post('/api/suporte/chamados/:id/fechar', async (req) => { const { s } = exigir(ligado(req)); return d.client.call('POST', `/v1/suporte/chamados/${idDe(req)}/fechar`, {}, s); });
}
