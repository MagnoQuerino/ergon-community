/**
 * O comando de segurança (rc.51, simbiose §2.3): "Ergon, bloquear sistema" ou "<coordenador>, bloquear sistema" (e os
 * comandos que a pessoa criou, como "Jarvis, protocolo zero"), por voz ou texto, de qualquer lugar: app, ponte ou canal.
 * Reconhecido sem IA, antes de qualquer agente ler o pedido, com a mesma tolerância à fala das salas por voz (rc.49):
 * "Aristótelis, bloqueia o sistema" vale.
 *
 * A fala precisa ser o comando e só ele (no máximo "agora" ou "por favor" a mais): "como faço para bloquear o sistema?"
 * não bloqueia ninguém. A frase não é segredo — ela só bloqueia; desbloquear é no app, com a senha.
 */
import { chaveFonetica, distancia, mencionados, semAcento, tolerancia } from './nomes-falados.ts';

/** os verbos e os objetos aceitos (pt e en) */
const VERBOS = ['bloquear', 'bloqueia', 'bloqueie', 'bloquea', 'bloqueio', 'travar', 'trava', 'trave', 'lock'];
const OBJETOS = ['sistema', 'system', 'tudo', 'everything', 'ergon'];
/** palavras que podem aparecer sem mudar o comando */
const ENCHIMENTO = new Set(['o', 'a', 'the', 'agora', 'now', 'ja', 'por', 'favor', 'please', 'ei', 'ok', 'hey', 'oi', 'eh']);

const palavras = (t: string) => semAcento(t).split(' ').filter(Boolean);
const chaves = (ws: string[]) => ws.filter((w) => !ENCHIMENTO.has(w)).map(chaveFonetica).filter(Boolean);
const parecida = (fala: string, alvo: string) => {
  const ka = chaveFonetica(alvo);
  return distancia(ka, fala, tolerancia(ka)) <= tolerancia(ka);
};

/** A fala (sem o nome) é "bloquear sistema"? */
function ehBloquear(ks: string[]): boolean {
  return ks.length === 2 && VERBOS.some((v) => parecida(ks[0], v)) && OBJETOS.some((o) => parecida(ks[1], o));
}

/** A fala é exatamente a frase (palavra por palavra, com a tolerância de fala)? */
function ehFrase(ks: string[], frase: string): boolean {
  const alvo = chaves(palavras(frase));
  if (!alvo.length || alvo.length !== ks.length) return false;
  return alvo.every((a, i) => distancia(a, ks[i], tolerancia(a)) <= tolerancia(a));
}

/**
 * `texto` é um comando de segurança? `nomes`: quem pode ser chamado ("Ergon" e o coordenador); `frases`: os comandos
 * que a pessoa criou (frases inteiras, com o nome que ela escolheu dentro).
 */
export function ehComandoDeSeguranca(texto: string, nomes: readonly string[], frases: readonly string[] = []): boolean {
  const t = String(texto ?? '').slice(0, 200);
  const ws = palavras(t);
  if (!ws.length || ws.length > 10) return false;
  for (const f of frases) if (ehFrase(chaves(ws), f)) return true;
  // o nome no começo (depois de um "ei" ou "ok"), e o resto é "bloquear sistema"
  const inicio = ws.findIndex((w) => !ENCHIMENTO.has(w));
  for (const achado of mencionados(t, nomes)) {
    if (achado.posicao > inicio) continue;
    for (let k = 1; k <= 3 && achado.posicao + k <= ws.length; k++) if (ehBloquear(chaves(ws.slice(achado.posicao + k)))) return true;
  }
  return false;
}

/** Uma frase própria serve? Pelo menos duas palavras de verdade e até 8 (precisa ser fácil de dizer e difícil de dizer sem querer). */
export function fraseValida(frase: string): boolean {
  const n = chaves(palavras(frase)).length;
  return n >= 2 && n <= 8 && String(frase).trim().length <= 80;
}
