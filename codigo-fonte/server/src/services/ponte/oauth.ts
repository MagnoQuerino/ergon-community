/**
 * OAuth 2.1 local da Ponte (rc.51, simbiose frente G; etapa 3 do PLANO_MCP), na porta da ponte. É o que liga os
 * conectores do claude.ai e do ChatGPT (pelo túnel da pessoa ou pelo relé): metadados .well-known (RFC 8414 e 9728),
 * registro dinâmico de cliente (RFC 7591), código com PKCE S256 obrigatório, tela "Autorizar?" com usuário e senha do
 * Ergon. Autorizar é parear uma ponte (faces rest e mcp): o token aparece em Conexões › Pontes e se revoga como qualquer
 * outra; a renovação troca o token (o anterior para na hora).
 */
import crypto from 'node:crypto';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { Db } from '../../db/db.ts';
import { HttpError, now } from '../../lib/util.ts';
import { throttle } from '../../security/factors.ts';
import { estaBloqueado } from '../freio.ts';
import { ESCOPOS, type Pontes } from './nucleo.ts';

const CODIGO_MS = 10 * 60_000;
const sha = (s: string) => crypto.createHash('sha256').update(s).digest('hex');
const b64url = (b: Buffer) => b.toString('base64url');

export interface DepsOAuth {
  db: Db; pontes: Pontes;
  /** confere usuário e senha do Ergon (o mesmo do login do app) */
  conferir: (usuario: string, senha: string) => Promise<{ userId: string; workspaceId: string }>;
  hosts: readonly string[];
}

/** Endereço que o cliente pode receber de volta: https, ou http só no próprio computador. */
export function redirecionamentoValido(u: string): boolean {
  try {
    const x = new URL(u);
    if (x.hash || x.username || x.password) return false;
    if (x.protocol === 'https:') return true;
    return x.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(x.hostname);
  } catch { return false; }
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const TEXTOS = {
  pt: { titulo: 'Autorizar aplicativo', pede: '{app} quer usar a sua equipe do Ergon.', usuario: 'Usuário', senha: 'Senha', autorizar: 'Autorizar', recusar: 'Recusar', erro: 'Usuário ou senha incorretos.' },
  en: { titulo: 'Authorize app', pede: '{app} wants to use your Ergon team.', usuario: 'Username', senha: 'Password', autorizar: 'Authorize', recusar: 'Deny', erro: 'Wrong username or password.' },
} as const;

/** O endereço que a ponte vê: o público do relé do World (quando o pedido veio por ele) ou o do Host. */
export function baseDaPonte(req: FastifyRequest): string {
  const rele = req.headers['x-ergon-base'];
  if (req.headers['x-ergon-via'] === 'rele' && typeof rele === 'string' && /^https:\/\/[^\s"]+$/.test(rele)) return rele.replace(/\/+$/, '');
  return `${req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http'}://${String(req.headers.host)}`;
}

export function registrarOAuth(app: FastifyInstance, d: DepsOAuth): void {
  const base = (req: FastifyRequest) => baseDaPonte(req);
  const lingua = (req: FastifyRequest) => (/^pt/i.test(String(req.headers['accept-language'] ?? 'pt')) ? 'pt' : 'en');

  // formulários (a tela de autorizar e o /oauth/token, que a especificação manda em x-www-form-urlencoded)
  app.addContentTypeParser('application/x-www-form-urlencoded', { parseAs: 'string', bodyLimit: 16 * 1024 }, (_req, corpo, feito) => {
    try { feito(null, Object.fromEntries(new URLSearchParams(String(corpo)))); } catch (e) { feito(e as Error, undefined); }
  });

  const recurso = (req: FastifyRequest) => ({
    resource: `${base(req)}/ponte/v1/mcp`, authorization_servers: [base(req)], bearer_methods_supported: ['header'], scopes_supported: [...ESCOPOS], resource_name: 'Ergon',
  });
  app.get('/.well-known/oauth-protected-resource', async (req) => recurso(req));
  app.get('/.well-known/oauth-protected-resource/ponte/v1/mcp', async (req) => recurso(req));
  app.get('/.well-known/oauth-authorization-server', async (req) => {
    const b = base(req);
    return {
      issuer: b, authorization_endpoint: `${b}/oauth/autorizar`, token_endpoint: `${b}/oauth/token`, registration_endpoint: `${b}/oauth/registrar`,
      response_types_supported: ['code'], grant_types_supported: ['authorization_code', 'refresh_token'], code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: ['none'], scopes_supported: [...ESCOPOS],
    };
  });

  // ---------- registro dinâmico (cliente público: sem segredo; PKCE no lugar)
  app.post('/oauth/registrar', { schema: { body: { type: 'object', required: ['redirect_uris'], properties: { client_name: { type: 'string', maxLength: 100 }, redirect_uris: { type: 'array', minItems: 1, maxItems: 10, items: { type: 'string', maxLength: 500 } } } } } }, async (req, reply) => {
    const b = req.body as { client_name?: string; redirect_uris: string[] };
    if (!b.redirect_uris.every(redirecionamentoValido)) return reply.status(400).send({ error: 'invalid_redirect_uri', error_description: 'use https (ou http só em localhost)' });
    if ((d.db.get<{ n: number }>('SELECT COUNT(*) AS n FROM oauth_clientes')?.n ?? 0) >= 500) return reply.status(400).send({ error: 'invalid_client_metadata', error_description: 'clientes demais' });
    const clientId = `ergc_${b64url(crypto.randomBytes(18))}`;
    const nome = String(b.client_name ?? '').trim().slice(0, 100) || 'Aplicativo';
    d.db.run('INSERT INTO oauth_clientes (client_id, nome, redirect_uris, created_at) VALUES (?, ?, ?, ?)', clientId, nome, JSON.stringify(b.redirect_uris), now());
    return reply.status(201).send({ client_id: clientId, client_name: nome, redirect_uris: b.redirect_uris, token_endpoint_auth_method: 'none', grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'] });
  });

  // ---------- autorizar (a pessoa, no navegador)
  type Pedido = { response_type?: string; client_id?: string; redirect_uri?: string; code_challenge?: string; code_challenge_method?: string; state?: string; scope?: string };
  const conferirPedido = (q: Pedido) => {
    const c = d.db.get<{ client_id: string; nome: string; redirect_uris: string }>('SELECT * FROM oauth_clientes WHERE client_id = ?', String(q.client_id ?? ''));
    if (!c) throw new HttpError(400, 'invalid_client', 'Aplicativo desconhecido: registre-o de novo.');
    if (!(JSON.parse(c.redirect_uris) as string[]).includes(String(q.redirect_uri ?? ''))) throw new HttpError(400, 'invalid_redirect_uri', 'Endereço de retorno não registrado.');
    if (q.response_type !== 'code') throw new HttpError(400, 'unsupported_response_type', 'Só response_type=code.');
    if (q.code_challenge_method !== 'S256' || !/^[A-Za-z0-9_-]{43,128}$/.test(String(q.code_challenge ?? ''))) throw new HttpError(400, 'invalid_request', 'PKCE S256 é obrigatório.');
    return c;
  };
  const pagina = (reply: FastifyReply, req: FastifyRequest, nome: string, q: Pedido, erro = false) => {
    const t = TEXTOS[lingua(req)];
    const oculto = (['response_type', 'client_id', 'redirect_uri', 'code_challenge', 'code_challenge_method', 'state', 'scope'] as const)
      .map((k) => `<input type="hidden" name="${k}" value="${esc(String(q[k] ?? ''))}">`).join('');
    reply.header('content-security-policy', "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'")
      .header('x-frame-options', 'DENY').header('cache-control', 'no-store').type('text/html; charset=utf-8');
    return reply.send(`<!doctype html><html lang="${lingua(req)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${t.titulo}</title>
<style>body{font:16px system-ui,sans-serif;background:#16181d;color:#e8e8ea;display:grid;place-items:center;min-height:100vh;margin:0}form{background:#1f232b;padding:24px;border-radius:12px;width:min(360px,90vw);display:grid;gap:12px}
input{font:inherit;padding:8px;border-radius:8px;border:1px solid #444;background:#111;color:inherit}.row{display:flex;gap:8px}button{font:inherit;padding:8px 14px;border-radius:8px;border:0;cursor:pointer}
.ok{background:#4b3fb0;color:#fff}.no{background:#333;color:#eee}.err{color:#ff9b9b}</style></head><body>
<form method="post" action="/oauth/autorizar"><h1 style="font-size:20px;margin:0">${t.titulo}</h1><p style="margin:0">${esc(t.pede.replace('{app}', nome))}</p>
${erro ? `<p class="err" role="alert">${t.erro}</p>` : ''}${oculto}
<label>${t.usuario}<br><input name="usuario" autocomplete="username" required maxlength="32"></label>
<label>${t.senha}<br><input name="senha" type="password" autocomplete="current-password" required maxlength="200"></label>
<div class="row"><button class="ok" name="decisao" value="autorizar">${t.autorizar}</button><button class="no" name="decisao" value="recusar" formnovalidate>${t.recusar}</button></div></form></body></html>`);
  };
  const voltar = (reply: FastifyReply, redirect: string, params: Record<string, string>) => {
    const u = new URL(redirect);
    for (const [k, v] of Object.entries(params)) if (v) u.searchParams.set(k, v);
    return reply.status(302).header('location', u.toString()).send();
  };
  app.get('/oauth/autorizar', async (req, reply) => {
    const q = req.query as Pedido;
    const c = conferirPedido(q);
    return pagina(reply, req, c.nome, q);
  });
  app.post('/oauth/autorizar', async (req, reply) => {
    const b = (req.body ?? {}) as Pedido & { usuario?: string; senha?: string; decisao?: string };
    const c = conferirPedido(b);
    if (b.decisao !== 'autorizar') return voltar(reply, b.redirect_uri!, { error: 'access_denied', state: String(b.state ?? '') });
    const usuario = String(b.usuario ?? '').slice(0, 32);
    throttle.check(`oauth:${usuario}`); throttle.check(`oauth-ip:${req.ip}`);
    let quem: { userId: string; workspaceId: string };
    try { quem = await d.conferir(usuario, String(b.senha ?? '').slice(0, 200)); }
    catch { throttle.fail(`oauth:${usuario}`); throttle.fail(`oauth-ip:${req.ip}`); return pagina(reply.status(401), req, c.nome, b, true); }
    throttle.ok(`oauth:${usuario}`);
    if (estaBloqueado(d.db, quem.userId)) return voltar(reply, b.redirect_uri!, { error: 'access_denied', state: String(b.state ?? '') });
    const codigo = b64url(crypto.randomBytes(32));
    d.db.run('INSERT INTO oauth_codigos (codigo_hash, client_id, redirect_uri, desafio, workspace_id, user_id, expira_em) VALUES (?, ?, ?, ?, ?, ?, ?)',
      sha(codigo), c.client_id, b.redirect_uri!, b.code_challenge!, quem.workspaceId, quem.userId, new Date(Date.now() + CODIGO_MS).toISOString());
    return voltar(reply, b.redirect_uri!, { code: codigo, state: String(b.state ?? '') });
  });

  // ---------- o token (código + verificador PKCE, ou renovação)
  app.post('/oauth/token', async (req, reply) => {
    const b = (req.body ?? {}) as Record<string, string>;
    reply.header('cache-control', 'no-store');
    const erro = (code: string, desc: string, status = 400) => reply.status(status).send({ error: code, error_description: desc });
    const renovacao = () => { const r = b64url(crypto.randomBytes(32)); return r; };
    if (b.grant_type === 'authorization_code') {
      const c = d.db.get<{ client_id: string; redirect_uri: string; desafio: string; workspace_id: string; user_id: string; expira_em: string; usado_em: string | null }>(
        'SELECT * FROM oauth_codigos WHERE codigo_hash = ?', sha(String(b.code ?? '')));
      if (!c || c.usado_em || c.expira_em < now() || c.client_id !== b.client_id || c.redirect_uri !== b.redirect_uri) return erro('invalid_grant', 'código inválido, vencido ou já usado');
      const v = String(b.code_verifier ?? '');
      if (!/^[A-Za-z0-9._~-]{43,128}$/.test(v) || b64url(crypto.createHash('sha256').update(v).digest()) !== c.desafio) return erro('invalid_grant', 'code_verifier não confere');
      const nome = d.db.get<{ nome: string }>('SELECT nome FROM oauth_clientes WHERE client_id = ?', c.client_id)?.nome ?? 'Aplicativo';
      const r = d.db.tx(() => {
        d.db.run('UPDATE oauth_codigos SET usado_em = ? WHERE codigo_hash = ?', now(), sha(String(b.code)));
        const criado = d.pontes.criar(c.workspace_id, c.user_id, { nome, tipo: 'assistente', teclado: true, faces: ['rest', 'eventos', 'mcp'] }, 'oauth');
        const ref = renovacao();
        d.db.run('INSERT INTO oauth_renovacao (token_hash, ponte_id, client_id, created_at) VALUES (?, ?, ?, ?)', sha(ref), criado.ponte.id, c.client_id, now());
        return { access_token: criado.token, refresh_token: ref };
      });
      return { ...r, token_type: 'Bearer', scope: ESCOPOS.join(' ') };
    }
    if (b.grant_type === 'refresh_token') {
      const rt = d.db.get<{ ponte_id: string; client_id: string; revogado_em: string | null }>('SELECT * FROM oauth_renovacao WHERE token_hash = ?', sha(String(b.refresh_token ?? '')));
      const p = rt && !rt.revogado_em && rt.client_id === b.client_id ? d.pontes.ponte(rt.ponte_id) : undefined;
      if (!p || p.revogada_em) return erro('invalid_grant', 'renovação inválida ou ponte removida');
      if (estaBloqueado(d.db, p.user_id)) return erro('invalid_grant', 'Ergon bloqueado para esta pessoa');
      const r = d.db.tx(() => {
        d.db.run('UPDATE oauth_renovacao SET revogado_em = ? WHERE token_hash = ?', now(), sha(String(b.refresh_token)));
        const ref = renovacao();
        d.db.run('INSERT INTO oauth_renovacao (token_hash, ponte_id, client_id, created_at) VALUES (?, ?, ?, ?)', sha(ref), p.id, rt!.client_id, now());
        return { access_token: d.pontes.renovarToken(p.id), refresh_token: ref };
      });
      return { ...r, token_type: 'Bearer', scope: ESCOPOS.join(' ') };
    }
    return erro('unsupported_grant_type', 'use authorization_code ou refresh_token');
  });
}
