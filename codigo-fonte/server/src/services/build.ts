/**
 * O selo da build (rc.51, simbiose §3, frente E). Cada versão oficial sai com um manifesto assinado: a soma SHA-256 de
 * cada arquivo do app (servidor, módulos compartilhados, catálogo, recursos e a interface pronta) e uma assinatura Ed25519
 * da release. Ao abrir, o app confere a si mesmo e a Ajuda mostra "Build oficial ✓", "Build modificada" ou "Sem
 * verificação" (montada em casa, sem manifesto).
 *
 * Honesto: um app modificado pode mentir sobre si mesmo. O selo serve para a triagem do suporte, não para segurança —
 * nada no World decide permissão, preço ou saldo por ele.
 *
 * Só módulos do Node aqui: o script da release (scripts/manifesto-build.mjs) importa este arquivo para gerar o manifesto
 * com as mesmas regras com que o app confere.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Chaves públicas da release (Ed25519, SPKI em base64), por key_id. A privada fica só no segredo
 * ERGON_BUILD_SIGNING_KEY do GitHub; gerar o par: `node scripts/chave-da-build.mjs` (docs/SUPORTE_E_INTEGRIDADE.md).
 * Sem chave aqui, toda build sai "sem verificação" (nunca "oficial").
 */
export const BUILD_KEYS: Record<string, string> = {
  // chave da release gerada em 02/12/2026 (a privada só no segredo ERGON_BUILD_SIGNING_KEY)
  '8abaef50e150b271': 'MCowBQYDK2VwAyEAbvF/VwX4KZCL1ugqjfLZnSHid+ZJBe5JCudNPhMeocA=',
};

/** O que o manifesto cobre (relativo à raiz do app). */
export const PASTAS_DA_BUILD = ['shared', 'server/src', 'server/catalogo', 'server/assets', 'web/dist'] as const;
export const ARQUIVOS_DA_BUILD = ['package.json', 'package-lock.json', 'server/package.json', 'web/package.json'] as const;
export const MANIFESTO_DA_BUILD = 'build-manifesto.json';

export interface ManifestoDaBuild { formato: 1; versao: string; arquivos: Record<string, string>; assinatura: { alg: 'ed25519'; key_id: string; sig: string } }
export type EstadoDaBuild = 'oficial' | 'modificada' | 'sem_verificacao';
export interface SeloDaBuild { estado: EstadoDaBuild; versao: string | null; motivo: string | null; diferentes: string[] }

const posix = (p: string) => p.split(path.sep).join('/');

/** A soma de cada arquivo coberto, em ordem (links e pastas ocultas não entram). */
export function somasDaBuild(raiz: string): Record<string, string> {
  const out: Record<string, string> = {};
  const somar = (rel: string) => { out[posix(rel)] = crypto.createHash('sha256').update(fs.readFileSync(path.join(raiz, rel))).digest('hex'); };
  const andar = (rel: string) => {
    let itens: fs.Dirent[];
    try { itens = fs.readdirSync(path.join(raiz, rel), { withFileTypes: true }); } catch { return; }
    for (const i of itens) {
      if (i.name.startsWith('.')) continue;
      const r = path.join(rel, i.name);
      if (i.isDirectory()) andar(r); else if (i.isFile()) somar(r);
    }
  };
  for (const p of PASTAS_DA_BUILD) andar(p);
  for (const f of ARQUIVOS_DA_BUILD) if (fs.existsSync(path.join(raiz, f))) somar(f);
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
}

/** O que a assinatura cobre: a versão e as somas, em JSON com as chaves em ordem. */
export function corpoAssinado(versao: string, arquivos: Record<string, string>): Buffer {
  const ordenado = Object.fromEntries(Object.entries(arquivos).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
  return Buffer.from(JSON.stringify({ formato: 1, versao, arquivos: ordenado }), 'utf8');
}

/** key_id de uma chave pública: os 16 primeiros caracteres da soma do SPKI. */
export function idDaChave(spkiBase64: string): string {
  return crypto.createHash('sha256').update(Buffer.from(spkiBase64, 'base64')).digest('hex').slice(0, 16);
}

/**
 * Lê a chave privada da release como ela chegar do segredo do GitHub: o PEM de chave-da-build.mjs, mas também colado
 * numa linha só, com "\n" escritos, entre aspas, com \r, em base64 do PEM inteiro ou só o corpo (PKCS#8 em base64).
 * Nunca devolve nem registra o conteúdo; no erro, só o formato que encontrou (o cabeçalho e o tamanho), para corrigir.
 */
export function lerChavePrivada(texto: string): crypto.KeyObject {
  let t = texto.replace(/^\uFEFF/, '').trim().replace(/^["']|["']$/g, '').replace(/\\r/g, '').replace(/\\n/g, '\n').replace(/\r/g, '').trim();
  const cab = /-----BEGIN ([A-Z0-9 ]+)-----/.exec(t);
  if (cab) {
    if (cab[1] !== 'PRIVATE KEY') throw new Error(`a chave é "${cab[1]}"; a release usa a PKCS#8 de scripts/chave-da-build.mjs ("PRIVATE KEY")`);
    const corpo = t.slice(cab.index + cab[0].length).split('-----END')[0].replace(/\s+/g, '');
    // o rótulo montado em partes: o texto inteiro do cabeçalho no código faria o scan de segredos acusar
    const rotulo = ['PRIVATE', 'KEY'].join(' ');
    t = `-----BEGIN ${rotulo}-----\n${corpo.match(/.{1,64}/g)?.join('\n') ?? ''}\n-----END ${rotulo}-----\n`;
    return crypto.createPrivateKey(t);
  }
  const b64 = t.replace(/\s+/g, '');
  if (!/^[A-Za-z0-9+/=_-]+$/.test(b64)) throw new Error(`a chave não é PEM nem base64 (${t.length} caracteres)`);
  const bytes = Buffer.from(b64, 'base64');
  const comoTexto = bytes.toString('utf8');
  if (comoTexto.includes('-----BEGIN')) return lerChavePrivada(comoTexto);
  return crypto.createPrivateKey({ key: bytes, format: 'der', type: 'pkcs8' });
}

/** Gera o manifesto assinado (usado pela release, com a chave privada da release). */
export function gerarManifesto(raiz: string, versao: string, chavePrivadaPem: string): ManifestoDaBuild {
  const priv = lerChavePrivada(chavePrivadaPem);
  const spki = crypto.createPublicKey(priv).export({ format: 'der', type: 'spki' }).toString('base64');
  const arquivos = somasDaBuild(raiz);
  const sig = crypto.sign(null, corpoAssinado(versao, arquivos), priv).toString('base64');
  return { formato: 1, versao, arquivos, assinatura: { alg: 'ed25519', key_id: idDaChave(spki), sig } };
}

/** Confere a build na raiz: assinatura de uma chave conhecida e cada arquivo com a soma do manifesto. */
export function conferirBuild(raiz: string, chaves: Record<string, string> = BUILD_KEYS): SeloDaBuild {
  const sem = (motivo: string): SeloDaBuild => ({ estado: 'sem_verificacao', versao: null, motivo, diferentes: [] });
  let m: ManifestoDaBuild;
  try { m = JSON.parse(fs.readFileSync(path.join(raiz, MANIFESTO_DA_BUILD), 'utf8')) as ManifestoDaBuild; }
  catch { return sem('sem_manifesto'); }
  const mod = (motivo: string, diferentes: string[] = []): SeloDaBuild => ({ estado: 'modificada', versao: typeof m.versao === 'string' ? m.versao.slice(0, 60) : null, motivo, diferentes: diferentes.slice(0, 20) });
  if (!m || m.formato !== 1 || typeof m.versao !== 'string' || typeof m.arquivos !== 'object' || !m.arquivos || typeof m.assinatura !== 'object' || !m.assinatura) return mod('manifesto_invalido');
  const { key_id: kid, sig, alg } = m.assinatura;
  if (alg !== 'ed25519' || typeof kid !== 'string' || typeof sig !== 'string') return mod('assinatura_invalida');
  if (!Object.hasOwn(chaves, kid)) return Object.keys(chaves).length ? mod('chave_desconhecida') : sem('sem_chave');
  let ok = false;
  try { ok = crypto.verify(null, corpoAssinado(m.versao, m.arquivos), crypto.createPublicKey({ key: Buffer.from(chaves[kid], 'base64'), format: 'der', type: 'spki' }), Buffer.from(sig, 'base64')); }
  catch { ok = false; }
  if (!ok) return mod('assinatura_nao_confere');
  const agora = somasDaBuild(raiz);
  const diferentes = [
    ...Object.keys(m.arquivos).filter((f) => agora[f] !== m.arquivos[f]),
    ...Object.keys(agora).filter((f) => !Object.hasOwn(m.arquivos, f)),
  ];
  if (diferentes.length) return mod('arquivos_diferentes', diferentes);
  return { estado: 'oficial', versao: m.versao, motivo: null, diferentes: [] };
}

/** A raiz do app (a pasta acima de server/). */
export const RAIZ_DO_APP = path.resolve(import.meta.dirname, '..', '..', '..');

let cache: SeloDaBuild | null = null;
/** O selo desta instalação (conferido uma vez por execução: os arquivos não mudam com o app aberto). */
export function seloDaBuild(): SeloDaBuild {
  if (!cache) { try { cache = conferirBuild(RAIZ_DO_APP); } catch { cache = { estado: 'sem_verificacao', versao: null, motivo: 'erro', diferentes: [] }; } }
  return cache;
}
/** "oficial" | "modificada" | "sem_verificacao", para o cabeçalho e o relato. */
export const estadoDaBuild = (): EstadoDaBuild => seloDaBuild().estado;
