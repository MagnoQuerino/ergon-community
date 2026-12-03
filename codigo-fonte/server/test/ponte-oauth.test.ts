/**
 * rc.51 (simbiose, onda 3, frente G): OAuth 2.1 local na porta da ponte, como um conector do claude.ai ou do ChatGPT
 * faria: descobrir pelos metadados, registrar o cliente, autorizar com usuário e senha (PKCE S256), trocar o código pelo
 * token, usar o MCP, renovar; autorizar é parear uma ponte (revogável no app).
 */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { after, before, describe, test } from 'node:test';
import { throttle, totpAt } from '../src/security/factors.ts';
import { harness, req, setupOwner, type Harness, type Session } from './helpers.ts';

let h: Harness; let s: Session; let host: string;
const na = (metodo: 'GET' | 'POST', url: string, corpo?: string | Record<string, unknown>, extra: Record<string, string> = {}) => h.ponte.app.inject({
  method: metodo, url, headers: { host, ...(typeof corpo === 'string' ? { 'content-type': 'application/x-www-form-urlencoded' } : corpo ? { 'content-type': 'application/json' } : {}), ...extra },
  payload: typeof corpo === 'string' ? corpo : corpo ? JSON.stringify(corpo) : undefined,
});
const form = (o: Record<string, string>) => new URLSearchParams(o).toString();
const verificador = crypto.randomBytes(32).toString('base64url');
const desafio = crypto.createHash('sha256').update(verificador).digest('base64url');
const RETORNO = 'https://claude.ai/api/mcp/auth_callback';

describe('OAuth da ponte', () => {
  before(async () => { throttle.reset(); h = await harness(); s = await setupOwner(h); host = `127.0.0.1:${h.cfg.pontePort}`; });
  after(async () => { await h.ponte.app.close(); await h.close(); });

  test('do zero ao MCP: metadados, registro, autorizar, token, uso, renovar e revogar', async () => {
    const semToken = await na('POST', '/ponte/v1/mcp', { jsonrpc: '2.0', id: 1, method: 'ping' });
    assert.equal(semToken.statusCode, 401);
    assert.match(String(semToken.headers['www-authenticate']), /resource_metadata="http:\/\/127\.0\.0\.1:\d+\/\.well-known\/oauth-protected-resource\/ponte\/v1\/mcp"/);
    const recurso = (await na('GET', '/.well-known/oauth-protected-resource')).json();
    assert.match(recurso.resource, /\/bridge\/v1\/mcp$/, 'o padrão é o inglês');
    assert.match((await na('GET', '/.well-known/oauth-protected-resource/ponte/v1/mcp')).json().resource, /\/ponte\/v1\/mcp$/, 'quem pergunta pelo português recebe o português');
    assert.match((await na('POST', '/bridge/v1/mcp', { jsonrpc: '2.0', id: 1, method: 'ping' })).headers['www-authenticate'] as string, /oauth-protected-resource\/bridge\/v1\/mcp"/);
    const meta = (await na('GET', '/.well-known/oauth-authorization-server')).json();
    assert.match(meta.authorization_endpoint, /\/oauth\/authorize$/); assert.match(meta.registration_endpoint, /\/oauth\/register$/);
    assert.ok(meta.scopes_supported.includes('state:read'));
    assert.deepEqual(recurso.authorization_servers, [meta.issuer]);
    assert.deepEqual(meta.code_challenge_methods_supported, ['S256']);

    assert.equal((await na('POST', '/oauth/registrar', { client_name: 'Claude', redirect_uris: ['http://mal.example/cb'] })).statusCode, 400, 'http só em localhost');
    const cli = (await na('POST', '/oauth/register', { client_name: 'Claude', redirect_uris: [RETORNO] })).json();
    assert.match(cli.client_id, /^ergc_/);

    const pedido = { response_type: 'code', client_id: cli.client_id, redirect_uri: RETORNO, code_challenge: desafio, code_challenge_method: 'S256', state: 'xyz' };
    const tela = await na('GET', `/oauth/authorize?${form(pedido)}`, undefined, { 'accept-language': 'pt-BR' });
    assert.equal(tela.statusCode, 200);
    assert.match(tela.body, /Claude quer usar a sua equipe do Ergon/);
    assert.match(String(tela.headers['content-security-policy']), /frame-ancestors 'none'/);
    assert.equal((await na('GET', `/oauth/autorizar?${form({ ...pedido, redirect_uri: 'https://outro.example/cb' })}`)).statusCode, 400, 'retorno não registrado');
    assert.equal((await na('GET', `/oauth/autorizar?${form({ ...pedido, code_challenge_method: 'plain' })}`)).statusCode, 400, 'PKCE S256 obrigatório');

    // o formulário vem da própria página; de outro site, recusado
    assert.equal((await na('POST', '/oauth/autorizar', form({ ...pedido, usuario: 'alexandre', senha: 'senha-local-123', decisao: 'autorizar' }), { origin: 'https://mal.example' })).statusCode, 403);
    assert.equal((await na('POST', '/oauth/autorizar', form({ ...pedido, usuario: 'alexandre', senha: 'errada', decisao: 'autorizar' }), { origin: `http://${host}` })).statusCode, 401);
    const recusa = await na('POST', '/oauth/autorizar', form({ ...pedido, decisao: 'recusar' }), { origin: `http://${host}` });
    assert.match(String(recusa.headers.location), /error=access_denied&state=xyz$/);
    const ok = await na('POST', '/oauth/authorize', form({ ...pedido, usuario: 'alexandre', senha: 'senha-local-123', decisao: 'autorizar' }), { origin: `http://${host}` });
    assert.equal(ok.statusCode, 302);
    const volta = new URL(String(ok.headers.location));
    assert.equal(volta.origin + volta.pathname, RETORNO); assert.equal(volta.searchParams.get('state'), 'xyz');
    const code = volta.searchParams.get('code')!;

    assert.equal((await na('POST', '/oauth/token', form({ grant_type: 'authorization_code', code, client_id: cli.client_id, redirect_uri: RETORNO, code_verifier: 'x'.repeat(43) }))).json().error, 'invalid_grant');
    const tk = (await na('POST', '/oauth/token', form({ grant_type: 'authorization_code', code, client_id: cli.client_id, redirect_uri: RETORNO, code_verifier: verificador }))).json();
    assert.match(tk.access_token, /^ergp_/); assert.ok(tk.refresh_token);
    assert.equal((await na('POST', '/oauth/token', form({ grant_type: 'authorization_code', code, client_id: cli.client_id, redirect_uri: RETORNO, code_verifier: verificador }))).json().error, 'invalid_grant', 'código de uso único');

    const mcp = (token: string) => na('POST', '/ponte/v1/mcp', { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } }, { authorization: `Bearer ${token}` });
    assert.equal((await mcp(tk.access_token)).json().result.serverInfo.name, 'ergon-bridge');
    const lista = (await req(h, 'GET', '/api/pontes', s)).json.pontes;
    const p = lista.find((x: { nome: string }) => x.nome === 'Claude');
    assert.ok(p, 'autorizar é parear: a ponte aparece no app');
    assert.ok(p.faces.includes('mcp'));

    const nov = (await na('POST', '/oauth/token', form({ grant_type: 'refresh_token', refresh_token: tk.refresh_token, client_id: cli.client_id }))).json();
    assert.notEqual(nov.access_token, tk.access_token);
    assert.equal((await mcp(tk.access_token)).statusCode, 401, 'o token anterior para');
    assert.equal((await mcp(nov.access_token)).statusCode, 200);
    assert.equal((await na('POST', '/oauth/token', form({ grant_type: 'refresh_token', refresh_token: tk.refresh_token, client_id: cli.client_id }))).json().error, 'invalid_grant', 'renovação de uso único');

    await req(h, 'DELETE', `/api/pontes/${p.id}`, s);
    assert.equal((await mcp(nov.access_token)).statusCode, 401);
    assert.equal((await na('POST', '/oauth/token', form({ grant_type: 'refresh_token', refresh_token: nov.refresh_token, client_id: cli.client_id }))).json().error, 'invalid_grant', 'revogada no app, acabou');
  });

  test('revisão de segurança: com autenticador, a tela pede o código; só passkey não autoriza aqui', async () => {
    const cli = (await na('POST', '/oauth/register', { client_name: 'Claude', redirect_uris: [RETORNO] })).json();
    const pedido = { response_type: 'code', client_id: cli.client_id, redirect_uri: RETORNO, code_challenge: desafio, code_challenge_method: 'S256', state: 'xyz' };
    const o = { origin: `http://${host}` };
    await req(h, 'POST', '/api/session/unlock', s, { password: 'senha-local-123' });
    const st = (await req(h, 'POST', '/api/security/totp/start', s)).json;
    const t = Math.floor(Date.now() / 30_000);
    assert.equal((await req(h, 'POST', '/api/security/totp/confirm', s, { code: totpAt(st.secret, t) })).status, 200);

    const senha = await na('POST', '/oauth/autorizar', form({ ...pedido, usuario: 'alexandre', senha: 'senha-local-123', decisao: 'autorizar' }), o);
    assert.equal(senha.statusCode, 200, 'senha sozinha não basta');
    assert.equal(senha.headers.location, undefined);
    const etapa = /name="etapa" value="([^"]+)"/.exec(senha.body)![1]!;
    const errado = await na('POST', '/oauth/autorizar', form({ ...pedido, etapa, codigo: '000000', decisao: 'autorizar' }), o);
    assert.equal(errado.statusCode, 401);
    const certo = await na('POST', '/oauth/autorizar', form({ ...pedido, etapa, codigo: totpAt(st.secret, t + 1), decisao: 'autorizar' }), o);
    assert.match(String(certo.headers.location), /code=/);
    assert.equal((await na('POST', '/oauth/autorizar', form({ ...pedido, etapa, codigo: totpAt(st.secret, t + 1), decisao: 'autorizar' }), o)).statusCode, 401, 'a etapa vale uma vez');

    h.db.run('UPDATE users SET totp_enabled = 0');
    h.db.run("INSERT INTO passkeys (id, user_id, credential_id, public_key, counter, transports, name, created_at) SELECT 'pk_teste', id, 'cred', 'x', 0, '[]', 'teste', datetime('now') FROM users LIMIT 1");
    const pk = await na('POST', '/oauth/autorizar', form({ ...pedido, usuario: 'alexandre', senha: 'senha-local-123', decisao: 'autorizar' }), o);
    assert.equal(pk.statusCode, 403);
    h.db.run("DELETE FROM passkeys WHERE id = 'pk_teste'");
  });
});
