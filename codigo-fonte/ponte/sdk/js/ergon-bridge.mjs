// @ergon/bridge — the Ergon Bridge SDK for JavaScript (one file, no dependencies). Node 20+, Deno or Bun.
// Contract: openapi.yaml (routes) and asyncapi.yaml (events). Guide: docs/BRIDGES.md. MIT license (see LICENSE).
//
//   import { Bridge } from '@ergon/bridge';
//   const { bridge, token } = await Bridge.pair('http://127.0.0.1:8788', 'ABCD-2345', { name: 'My village', type: 'game' });
//   const r = await bridge.say('Who is working right now?', { wait: true });
//   for await (const e of bridge.events()) console.log(e.type, e.data);
//
// Keep the token somewhere safe (never in code or in a chat): it acts as the person who paired the bridge.
// Portuguese works too: `Ponte`, `parear`, `falar`, `eventos`… are aliases of the English names.
import crypto from 'node:crypto';

export class BridgeError extends Error {
  /** @param {number} status @param {string} code @param {string} message */
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}

/** Proof of the typed PIN (the PIN never goes over the network): hex(HMAC-SHA256(scrypt(pin, salt), challenge)). */
export function pinProof(pin, challenge) {
  const p = challenge.scrypt ?? { N: 32768, r: 8, p: 1, length: 32 };
  const len = p.length ?? p.tamanho ?? 32;
  const key = crypto.scryptSync(String(pin), Buffer.from(challenge.salt ?? challenge.sal, 'base64'), len, { N: p.N, r: p.r, p: p.p, maxmem: 256 * p.N * p.r });
  return crypto.createHmac('sha256', key).update(challenge.challenge ?? challenge.desafio).digest('hex');
}

// ---------- the sealed channel (through the Ergon World relay: the World only forwards bytes it cannot read)
// The constants below are fixed protocol identifiers (v1); they stay as they are in every language.
const SALT = 'ergon-ponte-selado-v1';
const keyFromCode = (code) => crypto.scryptSync(String(code).toUpperCase().replace(/[^A-Z0-9]/g, ''), SALT, 32, { N: 32768, r: 8, p: 1, maxmem: 256 * 32768 * 8 });
function seal(key, aad, data) {
  const n = crypto.randomBytes(12); const c = crypto.createCipheriv('aes-256-gcm', key, n); c.setAAD(Buffer.from(aad));
  return { n: n.toString('base64'), c: Buffer.concat([c.update(Buffer.from(JSON.stringify(data))), c.final(), c.getAuthTag()]).toString('base64') };
}
function unseal(key, aad, e) {
  const n = Buffer.from(String(e?.n ?? ''), 'base64'); const all = Buffer.from(String(e?.c ?? ''), 'base64');
  const d = crypto.createDecipheriv('aes-256-gcm', key, n); d.setAAD(Buffer.from(aad)); d.setAuthTag(all.subarray(all.length - 16));
  return JSON.parse(Buffer.concat([d.update(all.subarray(0, all.length - 16)), d.final()]).toString('utf8'));
}

export class Bridge {
  /**
   * @param {string} address e.g. http://127.0.0.1:8788, or the relay address (https://bridge.ergonworld.com/bridge/rel_…)
   * @param {string} token ergp_…
   * @param {{ sealed?: { kid: string, key: string } }} [options] the sealed channel (from pairSealed): through the relay, the World cannot read
   */
  constructor(address, token, options = {}) {
    this.address = address.replace(/\/+$/, ''); this.token = token;
    const s = options.sealed ?? options.selado;
    this.sealed = s ? { kid: s.kid, key: Buffer.from(s.key ?? s.chave, 'base64') } : null;
  }

  /**
   * Pair through the relay, sealed end to end: the key comes from the code (which only shows up in the app), so the World
   * cannot read even the pairing. Keep `token` and `sealed` together and create the bridge with `new Bridge(address, token, { sealed })`.
   */
  static async pairSealed(address, code, { name, type = 'other', keyboard = true } = {}) {
    const k = keyFromCode(code);
    const { privateKey, publicKey } = crypto.generateKeyPairSync('x25519');
    const env = seal(k, 'parear', { name, type, keyboard, key: publicKey.export({ format: 'der', type: 'spki' }).toString('base64') });
    const r = await request(address, null, 'POST', '/bridge/v1/sealed', { pair: env });
    const x = unseal(k, 'parear:r', r);
    const theirs = crypto.createPublicKey({ key: Buffer.from(x.key, 'base64'), format: 'der', type: 'spki' });
    const key = Buffer.from(crypto.hkdfSync('sha256', crypto.diffieHellman({ privateKey, publicKey: theirs }), Buffer.from(x.kid), Buffer.from(SALT), 32));
    const sealed = { kid: x.kid, key: key.toString('base64') };
    return { bridge: new Bridge(address, x.token, { sealed }), token: x.token, sealed, info: x.bridge };
  }

  /** Trade the code shown in the app (Connections › Bridges, valid for 5 min) for a token. */
  static async pair(address, code, { name, type = 'other', keyboard = true } = {}) {
    const r = await request(address, null, 'POST', '/bridge/v1/pair', { code, name, type, keyboard });
    return { bridge: new Bridge(address, r.token), token: r.token, info: r.bridge };
  }
  static async compat(address) { return request(address, null, 'GET', '/bridge/v1/compat'); }

  _ = async (method, url, body) => {
    if (!this.sealed) return request(this.address, this.token, method, url, body);
    const { kid, key } = this.sealed;
    const r = await request(this.address, null, 'POST', '/bridge/v1/sealed', { k: kid, ...seal(key, kid, { t: Date.now(), method, path: url, body, headers: { authorization: `Bearer ${this.token}` } }) });
    const x = unseal(key, `${kid}:r`, r);
    if (x.status >= 400) throw new BridgeError(x.status, x.body?.error ?? 'error', x.body?.message ?? `HTTP ${x.status}`);
    return x.body;
  };
  me() { return this._('GET', '/bridge/v1/me'); }
  state() { return this._('GET', '/bridge/v1/state'); }
  /** Talk to an agent (no agent: the coordinator). wait: returns the reply too (or null if it did not arrive in time). */
  say(text, { agent, voice, origin, conversation, wait } = {}) {
    return this._('POST', '/bridge/v1/say', { text, ...(agent ? { agent } : {}), ...(voice ? { voice: true } : {}), ...(origin ? { origin } : {}), ...(conversation ? { conversation } : {}), ...(wait ? { wait: true } : {}) });
  }
  messages(conversation) { return this._('GET', `/bridge/v1/conversations/${encodeURIComponent(conversation)}/messages`); }
  createCard(title, { description, agent } = {}) { return this._('POST', '/bridge/v1/cards', { title, ...(description ? { description } : {}), ...(agent ? { agent } : {}) }); }
  comment(card, text) { return this._('POST', `/bridge/v1/cards/${encodeURIComponent(card)}/comments`, { text }); }
  /** Approve or reject a card. Critical actions: pass the PIN the person typed on a screen of yours (never the chat). */
  async decide(approval, decision, { pin } = {}) {
    const body = { decision };
    if (pin !== undefined) { const c = await this._('GET', '/bridge/v1/pin/challenge'); body.pin = { challenge: c.challenge, proof: pinProof(pin, c) }; }
    return this._('POST', `/bridge/v1/approvals/${encodeURIComponent(approval)}/decide`, body);
  }
  answer(approval, reply) { return this._('POST', `/bridge/v1/approvals/${encodeURIComponent(approval)}/answer`, { reply }); }
  runRoutine(routine) { return this._('POST', `/bridge/v1/routines/${encodeURIComponent(routine)}/run`); }
  undo() { return this._('POST', '/bridge/v1/undo'); }
  redo() { return this._('POST', '/bridge/v1/redo'); }

  // ---------- body
  declareTools(tools) { return this._('PUT', '/bridge/v1/body/tools', { tools }); }
  embody(agent) { return this._('POST', '/bridge/v1/body/embody', { agent }); }
  release() { return this._('POST', '/bridge/v1/body/release'); }
  answerCall(call, { result, error } = {}) { return this._('POST', `/bridge/v1/body/calls/${encodeURIComponent(call)}`, error ? { error } : { result: result ?? null }); }
  /** Tell what happened in the body. Only relevant=true wakes the agent (within the bridge budget). */
  bodyEvent(type, { text, relevant } = {}) { return this._('POST', '/bridge/v1/body/events', { type, ...(text ? { text } : {}), ...(relevant ? { relevant: true } : {}) }); }

  /**
   * The events, never lost or repeated (SSE; reconnects by itself from the last cursor). Stop with `signal` (AbortSignal).
   * @returns {AsyncGenerator<{id:number,type:string,data:any,at:string}>}
   */
  async *events({ since, signal } = {}) {
    let cursor = since ?? (await this._('GET', '/bridge/v1/events')).next;
    // the sealed channel has no continuous stream: fetch the list every second, from the cursor
    while (this.sealed && !signal?.aborted) {
      let r;
      try { r = await this._('GET', `/bridge/v1/events?since=${cursor}`); } catch (e) { if (e instanceof BridgeError && (e.status === 401 || e.status === 423)) throw e; await sleep(2000); continue; }
      for (const e of r.events) { cursor = e.id; yield e; }
      if (!r.events.length) await sleep(1000);
    }
    while (!signal?.aborted) {
      let res;
      try {
        res = await fetch(`${this.address}/bridge/v1/events?since=${cursor}`, { headers: { authorization: `Bearer ${this.token}`, accept: 'text/event-stream' }, signal });
      } catch { if (signal?.aborted) return; await sleep(2000); continue; }
      if (res.status === 401 || res.status === 423) throw new BridgeError(res.status, res.status === 401 ? 'token' : 'locked', 'The bridge lost access (token revoked or Ergon locked).');
      if (!res.ok || !res.body) { await sleep(2000); continue; }
      let buf = '';
      try {
        for await (const chunk of res.body) {
          buf += Buffer.from(chunk).toString('utf8');
          let i;
          while ((i = buf.indexOf('\n\n')) >= 0) {
            const block = buf.slice(0, i); buf = buf.slice(i + 2);
            const data = block.split('\n').filter((l) => l.startsWith('data: ')).map((l) => l.slice(6)).join('\n');
            if (!data) continue;
            const e = JSON.parse(data);
            cursor = e.id;
            yield e;
          }
        }
      } catch { if (signal?.aborted) return; }
      await sleep(1000);
    }
  }

  /**
   * Serve the agent's calls to the body tools: `handle(tool, args)` returns the result (or throws an error, which becomes
   * the error answer). Runs until `signal` aborts.
   */
  async serveBody(handle, { signal, onEvent } = {}) {
    const me = (await this.me()).bridge.id;
    for await (const e of this.events({ signal })) {
      onEvent?.(e);
      if (e.type !== 'body.call' || e.data.bridge !== me) continue;
      try { await this.answerCall(e.data.call, { result: await handle(e.data.tool, e.data.arguments ?? {}) }); }
      catch (x) { await this.answerCall(e.data.call, { error: x instanceof Error ? x.message : String(x) }).catch(() => undefined); }
    }
  }
}

// ---------- Portuguese works too (the first version of the SDK spoke Portuguese)
const ALIASES = {
  eu: 'me', estado: 'state', falar: 'say', mensagens: 'messages', criarCard: 'createCard', comentar: 'comment', decidir: 'decide',
  responder: 'answer', rodarRotina: 'runRoutine', desfazer: 'undo', refazer: 'redo', declararFerramentas: 'declareTools',
  encarnar: 'embody', desencarnar: 'release', responderChamada: 'answerCall', eventoDoCorpo: 'bodyEvent', eventos: 'events', atenderCorpo: 'serveBody',
};
const OPTIONS = { agente: 'agent', voz: 'voice', origem: 'origin', conversa: 'conversation', esperar: 'wait', descricao: 'description', desde: 'since',
  sinal: 'signal', texto: 'text', relevante: 'relevant', resultado: 'result', erro: 'error', aoEvento: 'onEvent' };
const inEnglish = (a) => (a && typeof a === 'object' && !Array.isArray(a) && !(a instanceof AbortSignal)
  ? Object.fromEntries(Object.entries(a).map(([k, v]) => [OPTIONS[k] ?? k, v])) : a);
for (const [pt, en] of Object.entries(ALIASES)) {
  const fn = Bridge.prototype[en];
  Object.defineProperty(Bridge.prototype, pt, { value: function (...args) { return fn.apply(this, args.map(inEnglish)); }, writable: true, configurable: true });
}
Bridge.parear = (address, code, o = {}) => Bridge.pair(address, code, { name: o.name ?? o.nome, type: o.type ?? o.tipo, keyboard: o.keyboard ?? o.teclado })
  .then((r) => ({ ...r, ponte: r.bridge }));
Bridge.parearSelado = (address, code, o = {}) => Bridge.pairSealed(address, code, { name: o.name ?? o.nome, type: o.type ?? o.tipo, keyboard: o.keyboard ?? o.teclado })
  .then((r) => ({ ...r, ponte: r.bridge, selado: r.sealed }));
export { Bridge as Ponte, BridgeError as ErroDaPonte, pinProof as provaDoPin };
export default Bridge;

const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function request(address, token, method, url, body) {
  const res = await fetch(`${address.replace(/\/+$/, '')}${url}`, {
    method,
    headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body !== undefined ? { 'content-type': 'application/json' } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = null; }
  if (!res.ok) throw new BridgeError(res.status, json?.error ?? 'error', json?.message ?? `HTTP ${res.status}`);
  return json;
}
