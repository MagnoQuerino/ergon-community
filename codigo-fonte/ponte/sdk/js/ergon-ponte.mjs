// SDK da Ponte do Ergon (JavaScript, um arquivo, sem dependências). Node 20+, Deno ou Bun.
// Contrato: ../../openapi.yaml (rotas) e ../../asyncapi.yaml (eventos). Guia: docs/PONTES.md.
//
//   import { Ponte } from './ergon-ponte.mjs';
//   const { ponte, token } = await Ponte.parear('http://127.0.0.1:8788', 'ABCD-2345', { nome: 'Minha vila', tipo: 'jogo' });
//   const r = await ponte.falar('Quem está trabalhando agora?', { esperar: true });
//   for await (const e of ponte.eventos()) console.log(e.tipo, e.dados);
//
// Guarde o token num lugar seu (nunca no código nem num chat): ele age como a pessoa que pareou.
import crypto from 'node:crypto';

export class ErroDaPonte extends Error {
  /** @param {number} status @param {string} codigo @param {string} mensagem */
  constructor(status, codigo, mensagem) { super(mensagem); this.status = status; this.codigo = codigo; }
}

/** A prova do PIN digitado (o PIN nunca vai pela rede): hex(HMAC-SHA256(scrypt(pin, sal), desafio)). */
export function provaDoPin(pin, desafio) {
  const p = desafio.scrypt ?? { N: 32768, r: 8, p: 1, tamanho: 32 };
  const chave = crypto.scryptSync(String(pin), Buffer.from(desafio.sal, 'base64'), p.tamanho, { N: p.N, r: p.r, p: p.p, maxmem: 256 * p.N * p.r });
  return crypto.createHmac('sha256', chave).update(desafio.desafio).digest('hex');
}

export class Ponte {
  /** @param {string} endereco ex.: http://127.0.0.1:8788 @param {string} token ergp_… */
  constructor(endereco, token) { this.endereco = endereco.replace(/\/+$/, ''); this.token = token; }

  /** Troca o código mostrado no app (Conexões › Pontes, vale 5 min) por um token. */
  static async parear(endereco, codigo, { nome, tipo = 'outro', teclado = true }) {
    const r = await pedir(endereco, null, 'POST', '/ponte/v1/parear', { codigo, nome, tipo, teclado });
    return { ponte: new Ponte(endereco, r.token), token: r.token, info: r.ponte };
  }
  static async compat(endereco) { return pedir(endereco, null, 'GET', '/ponte/v1/compat'); }

  _ = (metodo, url, corpo) => pedir(this.endereco, this.token, metodo, url, corpo);
  eu() { return this._('GET', '/ponte/v1/eu'); }
  estado() { return this._('GET', '/ponte/v1/estado'); }
  /** Falar com um agente (sem agente: a coordenação). esperar: devolve a resposta junto (ou null se não chegou a tempo). */
  falar(texto, { agente, voz, origem, conversa, esperar } = {}) {
    return this._('POST', '/ponte/v1/falar', { texto, ...(agente ? { agente } : {}), ...(voz ? { voz: true } : {}), ...(origem ? { origem } : {}), ...(conversa ? { conversa } : {}), ...(esperar ? { esperar: true } : {}) });
  }
  mensagens(conversa) { return this._('GET', `/ponte/v1/conversas/${encodeURIComponent(conversa)}/mensagens`); }
  criarCard(titulo, { descricao, agente } = {}) { return this._('POST', '/ponte/v1/cards', { titulo, ...(descricao ? { descricao } : {}), ...(agente ? { agente } : {}) }); }
  comentar(card, texto) { return this._('POST', `/ponte/v1/cards/${encodeURIComponent(card)}/comentarios`, { texto }); }
  /** Aprovar ou recusar um cartão. Grau máximo: passe o PIN digitado pela pessoa numa tela sua (nunca o chat). */
  async decidir(cartao, decisao, { pin } = {}) {
    const corpo = { decisao };
    if (pin !== undefined) { const d = await this._('GET', '/ponte/v1/pin/desafio'); corpo.pin = { desafio: d.desafio, prova: provaDoPin(pin, d) }; }
    return this._('POST', `/ponte/v1/cartoes/${encodeURIComponent(cartao)}/decidir`, corpo);
  }
  responder(cartao, resposta) { return this._('POST', `/ponte/v1/cartoes/${encodeURIComponent(cartao)}/responder`, { resposta }); }
  rodarRotina(rotina) { return this._('POST', `/ponte/v1/rotinas/${encodeURIComponent(rotina)}/rodar`); }
  desfazer() { return this._('POST', '/ponte/v1/desfazer'); }
  refazer() { return this._('POST', '/ponte/v1/refazer'); }

  // ---------- corpo
  declararFerramentas(ferramentas) { return this._('PUT', '/ponte/v1/corpo/ferramentas', { ferramentas }); }
  encarnar(agente) { return this._('POST', '/ponte/v1/corpo/encarnar', { agente }); }
  desencarnar() { return this._('POST', '/ponte/v1/corpo/desencarnar'); }
  responderChamada(chamada, { resultado, erro } = {}) { return this._('POST', `/ponte/v1/corpo/chamadas/${encodeURIComponent(chamada)}`, erro ? { erro } : { resultado: resultado ?? null }); }
  /** Conta o que aconteceu no corpo. Só relevante=true acorda o agente (dentro do orçamento da ponte). */
  eventoDoCorpo(tipo, { texto, relevante } = {}) { return this._('POST', '/ponte/v1/corpo/eventos', { tipo, ...(texto ? { texto } : {}), ...(relevante ? { relevante: true } : {}) }); }

  /**
   * Os eventos, sem perder nem repetir (SSE; reconecta sozinho a partir do último cursor). Pare com `sinal` (AbortSignal).
   * @returns {AsyncGenerator<{id:number,tipo:string,dados:any,em:string}>}
   */
  async *eventos({ desde, sinal } = {}) {
    let cursor = desde ?? (await this._('GET', '/ponte/v1/eventos')).proximo;
    while (!sinal?.aborted) {
      let res;
      try {
        res = await fetch(`${this.endereco}/ponte/v1/eventos?desde=${cursor}`, { headers: { authorization: `Bearer ${this.token}`, accept: 'text/event-stream' }, signal: sinal });
      } catch (e) { if (sinal?.aborted) return; await espera(2000); continue; }
      if (res.status === 401 || res.status === 423) throw new ErroDaPonte(res.status, res.status === 401 ? 'token' : 'bloqueado', 'A ponte perdeu o acesso (token revogado ou Ergon bloqueado).');
      if (!res.ok || !res.body) { await espera(2000); continue; }
      let buf = '';
      try {
        for await (const pedaco of res.body) {
          buf += Buffer.from(pedaco).toString('utf8');
          let i;
          while ((i = buf.indexOf('\n\n')) >= 0) {
            const bloco = buf.slice(0, i); buf = buf.slice(i + 2);
            const dados = bloco.split('\n').filter((l) => l.startsWith('data: ')).map((l) => l.slice(6)).join('\n');
            if (!dados) continue;
            const e = JSON.parse(dados);
            cursor = e.id;
            yield e;
          }
        }
      } catch { if (sinal?.aborted) return; }
      await espera(1000);
    }
  }

  /**
   * Atende as chamadas do agente às ferramentas do corpo: `fazer(ferramenta, argumentos)` devolve o resultado (ou lança
   * um erro, que vira a resposta de erro). Roda até `sinal` abortar.
   */
  async atenderCorpo(fazer, { sinal, aoEvento } = {}) {
    const eu = (await this.eu()).ponte.id;
    for await (const e of this.eventos({ sinal })) {
      aoEvento?.(e);
      if (e.tipo !== 'corpo.chamada' || e.dados.ponte !== eu) continue;
      try { await this.responderChamada(e.dados.chamada, { resultado: await fazer(e.dados.ferramenta, e.dados.argumentos ?? {}) }); }
      catch (x) { await this.responderChamada(e.dados.chamada, { erro: x instanceof Error ? x.message : String(x) }).catch(() => undefined); }
    }
  }
}

const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function pedir(endereco, token, metodo, url, corpo) {
  const res = await fetch(`${endereco.replace(/\/+$/, '')}${url}`, {
    method: metodo,
    headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(corpo !== undefined ? { 'content-type': 'application/json' } : {}) },
    body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
  });
  const texto = await res.text();
  let json = null;
  try { json = texto ? JSON.parse(texto) : null; } catch { json = null; }
  if (!res.ok) throw new ErroDaPonte(res.status, json?.error ?? 'erro', json?.message ?? `HTTP ${res.status}`);
  return json;
}
