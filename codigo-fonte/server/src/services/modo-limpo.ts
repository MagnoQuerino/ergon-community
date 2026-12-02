/**
 * Modo limpo (rc.51, simbiose §3, frente E): "Testar sem pontes e mods", como o modo de solução de problemas do Firefox.
 * Liga por um botão em Ajuda ou na partida (ERGON_MODO_LIMPO=1). Enquanto ligado, sem apagar nada:
 *   - as pontes param (o servidor da Ponte responde 503 e não abre a porta);
 *   - pacotes não verificados (tema, efeitos, bichinhos, aparência) deixam de ser aplicados;
 *   - competências enviadas ou da Loja saem dos agentes (ficam as de fábrica e as do Treinar);
 *   - os aplicativos conectados pela pessoa (MCP próprio) ficam bloqueados no motor;
 *   - liberdade total (acesso total da equipe e o computador em "total") volta a pedir a cada ação.
 * Desligar devolve tudo como estava. O suporte pergunta: "reproduz no modo limpo?". Se reproduz, é nosso.
 */
import type { Db } from '../db/db.ts';
import { instanceSetting, setInstanceSetting } from './security.ts';

const CHAVE = 'modo_limpo';

/** Ligado pela partida (ERGON_MODO_LIMPO=1) ou pelo botão da Ajuda. */
export function modoLimpo(db: Db, env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.ERGON_MODO_LIMPO === '1') return true;
  try { return instanceSetting(db, CHAVE) === '1'; } catch { return false; }
}
/** Ligado só pela partida: o botão não desliga (a pessoa tira a opção e reabre). */
export const modoLimpoPelaPartida = (env: NodeJS.ProcessEnv = process.env) => env.ERGON_MODO_LIMPO === '1';

export function definirModoLimpo(db: Db, ligado: boolean): void { setInstanceSetting(db, CHAVE, ligado ? '1' : '0'); }

/** O que o modo limpo desliga (a tela da Ajuda lista; o relato leva). */
export const DESLIGA_NO_MODO_LIMPO = ['pontes', 'pacotes_nao_verificados', 'competencias_enviadas', 'mcp_proprio', 'liberdade_total'] as const;
